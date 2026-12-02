import { NextRequest, NextResponse } from 'next/server';
import { FestivalService } from '@/services/festivalService';

function extractBearerToken(req: NextRequest): string {
  const authHeader = req.headers.get('authorization') || '';
  return authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
}

function mapErrorStatus(message: string): number {
  const lower = message.toLowerCase();
  if (lower.includes('unauthorized') || lower.includes('security violation')) return 403;
  if (lower.includes('conflict')) return 409;
  if (lower.includes('unavailable')) return 503;
  return 400;
}

export async function GET(req: NextRequest) {
  try {
    const idToken = extractBearerToken(req);
    if (!idToken) {
      return NextResponse.json({ error: 'Unauthorized: Missing authentication token.' }, { status: 401 });
    }
    const [festivals, primaryFestival] = await Promise.all([
      FestivalService.listFestivals(idToken),
      FestivalService.getPrimaryRootFestival(),
    ]);
    return NextResponse.json({ festivals, primaryFestival });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Could not list festivals.';
    return NextResponse.json({ error: message }, { status: mapErrorStatus(message) });
  }
}

export async function POST(req: NextRequest) {
  try {
    const idToken = extractBearerToken(req);
    if (!idToken) {
      return NextResponse.json({ error: 'Unauthorized: Missing authentication token.' }, { status: 401 });
    }
    const body = await req.json();
    const result = await FestivalService.createFestival(idToken, body);
    return NextResponse.json({ success: true, ...result }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Could not create festival.';
    return NextResponse.json({ error: message }, { status: mapErrorStatus(message) });
  }
}
