import { NextRequest, NextResponse } from 'next/server';
import { AuthService } from '@/services/authService';
import { RegistrationService } from '@/services/registrationService';
import { resolveApiFestivalScope } from '@/lib/firebase/festivalApiScope';
import { handleApiError } from '@/lib/apiErrorHelper';
import { syncWorkloadIdentityToken } from '@/lib/firebase/admin';

export async function GET(req: NextRequest) {
  try {
    await syncWorkloadIdentityToken();
    const authorization = req.headers.get('authorization') || '';
    const idToken = authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
    if (!idToken) {
      return NextResponse.json({ error: 'Unauthorized: Missing authentication token.' }, { status: 401 });
    }

    const caller = await AuthService.verifySession(idToken);
    const scope = resolveApiFestivalScope(req, caller);
    const lockedRegistrationIds = await RegistrationService.getLockedRegistrationIds(idToken, scope);

    return NextResponse.json(
      { success: true, lockedRegistrationIds },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
