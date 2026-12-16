import { NextRequest, NextResponse } from 'next/server';
import { AuthService } from '@/services/authService';
import { QrSignerService } from '@/services/qrSignerService';
import { getAdminDb, syncWorkloadIdentityToken } from '@/lib/firebase/admin';
import { getAdminFestivalCollection, resolveApiFestivalScope } from '@/lib/firebase/festivalApiScope';
import { handleApiError } from '@/lib/apiErrorHelper';

export const runtime = 'nodejs';

function extractToken(req: NextRequest, body?: unknown): string {
  const authorization = req.headers.get('authorization') || '';
  if (authorization.startsWith('Bearer ')) {
    return authorization.slice(7).trim();
  }
  if (body && typeof body === 'object' && 'adminIdToken' in body) {
    const token = (body as { adminIdToken?: unknown }).adminIdToken;
    if (typeof token === 'string') return token.trim();
  }
  return '';
}

function addParticipantCount(
  counts: Map<string, Set<string>>,
  participantId: unknown,
  competitionId: string
): void {
  if (typeof participantId !== 'string') return;
  const pid = participantId.trim();
  if (!pid || !competitionId) return;
  let set = counts.get(pid);
  if (!set) {
    set = new Set<string>();
    counts.set(pid, set);
  }
  set.add(competitionId);
}

export async function POST(req: NextRequest) {
  try {
    await syncWorkloadIdentityToken();
    let body: Record<string, unknown> = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }

    const idToken = extractToken(req, body);
    if (!idToken) {
      return NextResponse.json(
        { error: 'Unauthorized: Administrator authentication token is required.' },
        { status: 401 }
      );
    }

    const adminUser = await AuthService.assertAdmin(idToken);
    const scope = resolveApiFestivalScope(req, adminUser);

    const db = getAdminDb();
    if (!db) {
      return NextResponse.json({ error: 'Database Unavailable.' }, { status: 503 });
    }

    const categoryIds = Array.isArray(body.categoryIds)
      ? body.categoryIds.map(v => String(v || '').trim()).filter(Boolean)
      : [];
    const participantIds = Array.isArray(body.participantIds)
      ? body.participantIds.map(v => String(v || '').trim()).filter(Boolean)
      : [];

    const includeAllCategories = categoryIds.length === 0 || categoryIds.includes('ALL');
    const categorySet = new Set(categoryIds);
    const participantSet = new Set(participantIds);

    const [partsSnap, regsSnap] = await Promise.all([
      getAdminFestivalCollection(db, scope, 'participants').get(),
      getAdminFestivalCollection(db, scope, 'registrations').get(),
    ]);

    const competitionIdsByParticipant = new Map<string, Set<string>>();
    for (const regDoc of regsSnap.docs) {
      const reg = regDoc.data();
      const status = String(reg.status || '').trim().toUpperCase();
      if (status === 'REJECTED' || status === 'CANCELLED') continue;
      const compId = String(reg.competitionId || regDoc.id).trim();
      if (!compId) continue;

      addParticipantCount(competitionIdsByParticipant, reg.participantId, compId);
      addParticipantCount(competitionIdsByParticipant, reg.groupLeaderId, compId);
      if (Array.isArray(reg.groupMemberIds)) {
        reg.groupMemberIds.forEach(id => addParticipantCount(competitionIdsByParticipant, id, compId));
      }
      if (Array.isArray(reg.groupMembers)) {
        reg.groupMembers.forEach(id => addParticipantCount(competitionIdsByParticipant, id, compId));
      }
    }

    const credentials: Array<{
      participantId: string;
      bib: string;
      token: string;
      payload: string;
      compactPayload: string;
      registeredCompetitionsCount: number;
    }> = [];
    const skippedParticipants: Array<{ participantId: string; name: string; reason: string }> = [];

    for (const partDoc of partsSnap.docs) {
      const data = partDoc.data();
      const catId = String(data.categoryId || '').trim();
      if (!includeAllCategories && !categorySet.has(catId)) continue;
      if (participantSet.size > 0 && !participantSet.has(partDoc.id)) continue;

      const bib = String(data.bib || '').trim();
      if (!bib) {
        skippedParticipants.push({
          participantId: partDoc.id,
          name: String(data.name || partDoc.id),
          reason: 'Missing chest number (bib)',
        });
        continue;
      }

      const signed = QrSignerService.signParticipantQr(partDoc.id, bib);
      credentials.push({
        participantId: partDoc.id,
        bib,
        token: signed.token,
        payload: signed.payload,
        compactPayload: signed.compactPayload,
        registeredCompetitionsCount: competitionIdsByParticipant.get(partDoc.id)?.size || 0,
      });
    }

    return NextResponse.json(
      {
        success: true,
        festivalId: scope.festivalId,
        count: credentials.length,
        credentials,
        skippedParticipants,
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
