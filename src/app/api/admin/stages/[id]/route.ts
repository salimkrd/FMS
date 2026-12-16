import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb, syncWorkloadIdentityToken } from '@/lib/firebase/admin';
import { getAdminFestivalCollection, getAdminFestivalDoc, resolveApiFestivalScope } from '@/lib/firebase/festivalApiScope';
import { AuthService } from '@/services/authService';
import { handleApiError } from '@/lib/apiErrorHelper';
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
  const normalized = String(raw || '').trim().toUpperCase();
  if (normalized === 'STAGE' || normalized === 'OFF_STAGE' || normalized === 'BOTH') {
    return normalized;
  }
  throw new Error('Validation Error: stageMode must be STAGE, OFF_STAGE, or BOTH.');
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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
    const { id } = await params;

    const db = getAdminDb();
    if (!db) {
      return NextResponse.json({ error: 'Database service unavailable.' }, { status: 503 });
    }

    const stageRef = getAdminFestivalDoc(db, scope, 'stages', id);
    const stageDoc = await stageRef.get();
    if (!stageDoc.exists) {
      return NextResponse.json({ error: `Stage with ID "${id}" was not found.` }, { status: 404 });
    }

    const updates: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    if (body.name !== undefined) {
      const cleanName = String(body.name).trim();
      if (!cleanName) return NextResponse.json({ error: 'Validation Error: Stage name cannot be empty.' }, { status: 400 });
      updates.name = cleanName;
    }
    if (body.code !== undefined) {
      const cleanCode = String(body.code).trim().toUpperCase();
      if (!/^[A-Z0-9-]{2,16}$/.test(cleanCode)) {
        return NextResponse.json({ error: 'Validation Error: Stage code must be 2–16 letters, numbers, or hyphens.' }, { status: 400 });
      }
      const existingSnap = await getAdminFestivalCollection(db, scope, 'stages').get();
      if (existingSnap.docs.some(d => d.id !== id && String(d.data().code || '').trim().toUpperCase() === cleanCode)) {
        return NextResponse.json({ error: `Validation Error: Stage code "${cleanCode}" is already in use.` }, { status: 400 });
      }
      updates.code = cleanCode;
    }
    if (body.venue !== undefined) {
      const cleanVenue = String(body.venue).trim();
      if (!cleanVenue) return NextResponse.json({ error: 'Validation Error: Venue cannot be empty.' }, { status: 400 });
      updates.venue = cleanVenue;
    }
    if (body.capacity !== undefined) {
      const cap = Number(body.capacity);
      if (!Number.isSafeInteger(cap) || cap < 1) {
        return NextResponse.json({ error: 'Validation Error: Capacity must be a positive whole number.' }, { status: 400 });
      }
      updates.capacity = cap;
    }
    if (body.stageMode !== undefined) {
      updates.stageMode = parseStageMode(body.stageMode);
    }
    if (body.audioVisualStatus !== undefined) {
      if (!['OPERATIONAL', 'STANDBY', 'MAINTENANCE'].includes(String(body.audioVisualStatus))) {
        return NextResponse.json({ error: 'Validation Error: Invalid audioVisualStatus.' }, { status: 400 });
      }
      updates.audioVisualStatus = body.audioVisualStatus;
    }
    if (body.managerName !== undefined) updates.managerName = String(body.managerName).trim();
    if (body.managerPhone !== undefined) updates.managerPhone = String(body.managerPhone).trim();
    if (body.currentEvent !== undefined) updates.currentEvent = String(body.currentEvent).trim();
    if (body.nextEvent !== undefined) updates.nextEvent = String(body.nextEvent).trim();

    await stageRef.update(updates);
    return NextResponse.json({ success: true, stage: { id, ...stageDoc.data(), ...updates } }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  return PATCH(req, context);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await syncWorkloadIdentityToken();
    const token = extractToken(req);
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized: Missing administrator authentication token.' }, { status: 401 });
    }
    const adminUser = await AuthService.assertAdmin(token);
    const scope = resolveApiFestivalScope(req, adminUser);
    const { id } = await params;

    const db = getAdminDb();
    if (!db) {
      return NextResponse.json({ error: 'Database service unavailable.' }, { status: 503 });
    }

    const stageRef = getAdminFestivalDoc(db, scope, 'stages', id);
    const stageDoc = await stageRef.get();
    if (!stageDoc.exists) {
      return NextResponse.json({ error: `Stage with ID "${id}" was not found.` }, { status: 404 });
    }

    const activeSchedules = await getAdminFestivalCollection(db, scope, 'schedules').where('stageId', '==', id).get();
    const nonCompleted = activeSchedules.docs.filter(d => d.data().status !== 'COMPLETED');
    if (nonCompleted.length > 0) {
      return NextResponse.json(
        { error: `Cannot delete stage: ${nonCompleted.length} active schedule slot(s) use this stage.` },
        { status: 400 }
      );
    }

    await stageRef.delete();
    return NextResponse.json({ success: true, deletedStageId: id }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
