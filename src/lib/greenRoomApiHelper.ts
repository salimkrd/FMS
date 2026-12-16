import { NextRequest, NextResponse } from 'next/server';
import { AuthService } from '@/services/authService';
import { resolveApiFestivalScope } from '@/lib/firebase/festivalApiScope';
import { handleApiError } from '@/lib/apiErrorHelper';

export function extractGreenRoomToken(req: NextRequest, body?: unknown): string {
  const authorization = req.headers.get('authorization') || '';
  if (authorization.startsWith('Bearer ')) {
    return authorization.slice(7).trim();
  }
  if (body && typeof body === 'object' && 'idToken' in body) {
    const idToken = (body as { idToken?: unknown }).idToken;
    if (typeof idToken === 'string') {
      return idToken.trim();
    }
  }
  return '';
}

export async function authenticateGreenRoomRequest(req: NextRequest, body?: unknown) {
  const idToken = extractGreenRoomToken(req, body);
  if (!idToken) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Unauthorized: Missing authentication token.' },
        { status: 401 }
      )
    };
  }

  const operator = await AuthService.assertAdminOrGreenRoom(idToken);
  const scope = resolveApiFestivalScope(req, operator);
  return { idToken, operator, scope, errorResponse: null };
}

export function handleGreenRoomApiError(error: unknown) {
  const msg = error instanceof Error ? error.message : '';
  if (msg.includes('Lock Error')) {
    return NextResponse.json({ error: msg }, { status: 423 });
  }
  if (
    msg.includes('Roster Integrity Error') ||
    msg.includes('Conflict Error') ||
    msg.includes('Confirmation Required')
  ) {
    return NextResponse.json({ error: msg }, { status: 409 });
  }
  if (msg.includes('Eligibility Error') || msg.includes('Validation Error')) {
    return NextResponse.json({ error: msg }, { status: 400 });
  }
  return handleApiError(error);
}
