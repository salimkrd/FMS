import { NextRequest, NextResponse } from 'next/server';
import { FestivalService } from '@/services/festivalService';

function extractBearerToken(req: NextRequest): string {
  const authHeader = req.headers.get('authorization') || '';
  return authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const idToken = extractBearerToken(req);
    if (!idToken) {
      return NextResponse.json({ error: 'Unauthorized: Missing authentication token.' }, { status: 401 });
    }
    const { id } = await params;
    const body = await req.json();
    if (!['DRAFT', 'ACTIVE', 'ARCHIVED'].includes(body?.status)) {
      return NextResponse.json({ error: 'Invalid festival status.' }, { status: 400 });
    }
    const festival = await FestivalService.updateFestivalStatus(idToken, id, body.status);
    return NextResponse.json({ success: true, festival });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Could not update festival.';
    const lower = message.toLowerCase();
    const status = lower.includes('unauthorized') || lower.includes('security violation')
      ? 403
      : lower.includes('not found')
        ? 404
        : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
