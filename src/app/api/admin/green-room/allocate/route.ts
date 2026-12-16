import { NextRequest, NextResponse } from 'next/server';
import { GreenRoomService } from '@/services/greenRoomService';
import { authenticateGreenRoomRequest, handleGreenRoomApiError } from '@/lib/greenRoomApiHelper';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const authCtx = await authenticateGreenRoomRequest(req, body);
    if (authCtx.errorResponse) return authCtx.errorResponse;

    const { competitionId, mode, registrationId } = body as {
      competitionId?: string;
      mode?: 'BATCH' | 'SPIN_WHEEL';
      registrationId?: string;
    };

    if (!competitionId) {
      return NextResponse.json(
        { error: 'Validation Error: competitionId is required.' },
        { status: 400 }
      );
    }

    if (mode === 'SPIN_WHEEL') {
      if (!registrationId) {
        return NextResponse.json(
          { error: 'Validation Error: registrationId is required for SPIN_WHEEL mode.' },
          { status: 400 }
        );
      }
      const result = await GreenRoomService.allocateSingleReportedCodeLetter({
        competitionId,
        registrationId,
        operatorIdToken: authCtx.idToken,
        scope: authCtx.scope,
      });
      return NextResponse.json(result, { status: 200 });
    }

    const result = await GreenRoomService.allocateAllReportedCodeLetters({
      competitionId,
      operatorIdToken: authCtx.idToken,
      scope: authCtx.scope,
    });
    return NextResponse.json(result, { status: 200 });
  } catch (error: unknown) {
    return handleGreenRoomApiError(error);
  }
}
