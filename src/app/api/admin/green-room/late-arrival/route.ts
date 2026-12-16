import { NextRequest, NextResponse } from 'next/server';
import { GreenRoomService } from '@/services/greenRoomService';
import { authenticateGreenRoomRequest, handleGreenRoomApiError } from '@/lib/greenRoomApiHelper';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const authCtx = await authenticateGreenRoomRequest(req, body);
    if (authCtx.errorResponse) return authCtx.errorResponse;

    const { competitionId, participantIdentifier } = body as {
      competitionId?: string;
      participantIdentifier?: string;
    };

    if (!competitionId || !participantIdentifier) {
      return NextResponse.json(
        { error: 'Validation Error: competitionId and participantIdentifier are required.' },
        { status: 400 }
      );
    }

    const result = await GreenRoomService.admitLateArrivalAndAssignNextCode({
      competitionId,
      participantIdentifier,
      operatorIdToken: authCtx.idToken,
      scope: authCtx.scope,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error: unknown) {
    return handleGreenRoomApiError(error);
  }
}
