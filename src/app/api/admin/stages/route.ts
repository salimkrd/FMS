import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb, syncWorkloadIdentityToken } from '@/lib/firebase/admin';
import { getAdminFestivalCollection, getAdminFestivalDoc, resolveApiFestivalScope } from '@/lib/firebase/festivalApiScope';
import { AuthService } from '@/services/authService';
import { handleApiError } from '@/lib/apiErrorHelper';
import { mapStoredStage } from '@/domain/festMappers';
import type { StageMode } from '@/types/fest';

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

function parseStageMode(raw: unknown): StageMode {
  if (raw === undefined || raw === null || raw === '') return 'BOTH';
  const normalized = String(raw).trim().toUpperCase();
  if (normalized === 'STAGE' || normalized === 'OFF_STAGE' || normalized === 'BOTH') {
    return normalized;
  }
  throw new Error('Validation Error: stageMode must be STAGE, OFF_STAGE, or BOTH.');
}

export async function GET(req: NextRequest) {
  try {
    await syncWorkloadIdentityToken();
    const token = extractToken(req);
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized: Missing administrator authentication token.' }, { status: 401 });
    }
    const adminUser = await AuthService.assertAdmin(token);
    const scope = resolveApiFestivalScope(req, adminUser);

    const db = getAdminDb();
    if (!db) {
      return NextResponse.json({ error: 'Database service unavailable.' }, { status: 503 });
    }

    const snap = await getAdminFestivalCollection(db, scope, 'stages').get();
    const stages = snap.docs.map(doc => mapStoredStage(doc.id, doc.data()));
    return NextResponse.json({ success: true, stages }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    await syncWorkloadIdentityToken();
    let body: Record<string, unknown> = {};
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Validation Error: Invalid JSON request body.' }, { status: 400 });
    }

    const token = extractToken(req, body);
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized: Missing administrator authentication token.' }, { status: 401 });
    }
    const adminUser = await AuthService.assertAdmin(token);
    const scope = resolveApiFestivalScope(req, adminUser);

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
    const venue = typeof body.venue === 'string' ? body.venue.trim() : '';
    const capacity = Number(body.capacity ?? 0);
    const stageMode = parseStageMode(body.stageMode);

    if (!name || !code || !venue) {
      return NextResponse.json({ error: 'Validation Error: Stage name, code, and venue are required.' }, { status: 400 });
    }
    if (!/^[A-Z0-9-]{2,16}$/.test(code)) {
      return NextResponse.json({ error: 'Validation Error: Stage code must be 2–16 letters, numbers, or hyphens.' }, { status: 400 });
    }
    if (!Number.isSafeInteger(capacity) || capacity < 1) {
      return NextResponse.json({ error: 'Validation Error: Capacity must be a positive whole number.' }, { status: 400 });
    }

    const db = getAdminDb();
    if (!db) {
      return NextResponse.json({ error: 'Database service unavailable.' }, { status: 503 });
    }

    const existingSnap = await getAdminFestivalCollection(db, scope, 'stages').get();
    if (existingSnap.docs.some(d => String(d.data().code || '').trim().toUpperCase() === code)) {
      return NextResponse.json({ error: `Validation Error: Stage code "${code}" is already in use.` }, { status: 400 });
    }

    const id = typeof body.id === 'string' && body.id.trim()
      ? body.id.trim()
      : 'stg-' + Date.now().toString(36) + '-' + Math.random().toString(36).substring(2, 6);
    const now = new Date().toISOString();
    const audioVisualStatus =
      body.audioVisualStatus === 'STANDBY' || body.audioVisualStatus === 'MAINTENANCE'
        ? body.audioVisualStatus
        : 'OPERATIONAL';

    const stageDoc = {
      id,
      name,
      code,
      venue,
      capacity,
      stageMode,
      managerName: typeof body.managerName === 'string' ? body.managerName.trim() : '',
      managerPhone: typeof body.managerPhone === 'string' ? body.managerPhone.trim() : '',
      audioVisualStatus,
      currentEvent: typeof body.currentEvent === 'string' ? body.currentEvent.trim() : '',
      nextEvent: typeof body.nextEvent === 'string' ? body.nextEvent.trim() : '',
      createdAt: now,
      updatedAt: now,
    };

    await getAdminFestivalDoc(db, scope, 'stages', id).set(stageDoc);
    return NextResponse.json({ success: true, stage: stageDoc }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
