import { NextRequest, NextResponse } from 'next/server';
import { FestivalService } from '@/services/festivalService';

function extractBearerToken(req: NextRequest): string {
  const authHeader = req.headers.get('authorization') || '';
  return authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
}

function mapErrorStatus(message: string): number {
  const lower = message.toLowerCase();
  if (lower.includes('unauthorized') || lower.includes('security violation')) return 403;
  if (lower.includes('not found')) return 404;
  if (lower.includes('conflict')) return 409;
  if (lower.includes('unavailable')) return 503;
  return 400;
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const idToken = extractBearerToken(req);
    if (!idToken) {
      return NextResponse.json({ error: 'Unauthorized: Missing authentication token.' }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const action = body?.action;

    if (action === 'CREATE_OR_REPLACE') {
      const result = await FestivalService.manageFestivalAdmin(idToken, id, {
        action: 'CREATE_OR_REPLACE',
        email: String(body?.email || ''),
        password: String(body?.password || ''),
        displayName: typeof body?.displayName === 'string' ? body.displayName : undefined,
      });
      return NextResponse.json(result);
    }

    if (action === 'TOGGLE_STATUS') {
      const result = await FestivalService.manageFestivalAdmin(idToken, id, {
        action: 'TOGGLE_STATUS',
        disabled: Boolean(body?.disabled),
      });
      return NextResponse.json(result);
    }

    if (action === 'RESET_PASSWORD') {
      const result = await FestivalService.manageFestivalAdmin(idToken, id, {
        action: 'RESET_PASSWORD',
        password: String(body?.password || ''),
      });
      return NextResponse.json(result);
    }

    return NextResponse.json({ error: 'Invalid admin management action.' }, { status: 400 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Admin management request failed.';
    return NextResponse.json({ error: message }, { status: mapErrorStatus(message) });
  }
}
