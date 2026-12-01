import { NextRequest, NextResponse } from 'next/server';
import { AuthService } from '@/services/authService';
import { CompetitionScheduleService } from '@/services/competitionScheduleService';
import { resolveApiFestivalScope } from '@/lib/firebase/festivalApiScope';
import { handleApiError } from '@/lib/apiErrorHelper';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const authorization = req.headers.get('authorization') || '';
    const idToken = authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
    if (!idToken) {
      return NextResponse.json({ error: 'Unauthorized: Missing authentication token.' }, { status: 401 });
    }

    const user = await AuthService.assertAdminOrGreenRoom(idToken);
    const scope = resolveApiFestivalScope(req, user);
    const result = await CompetitionScheduleService.activateDueSlots(new Date(), scope);
    return NextResponse.json({ success: true, ...result }, { status: 200 });
  } catch (error: unknown) {
    return handleApiError(error);
  }
}
