import { NextRequest, NextResponse } from 'next/server';
import { GreenRoomService } from '@/services/greenRoomService';
import { authenticateGreenRoomRequest, handleGreenRoomApiError } from '@/lib/greenRoomApiHelper';

export async function GET(req: NextRequest) {
  try {
    const authCtx = await authenticateGreenRoomRequest(req);
    if (authCtx.errorResponse) return authCtx.errorResponse;

    const competitionId = req.nextUrl.searchParams.get('competitionId')?.trim() || '';
    if (!competitionId) {
      return NextResponse.json(
        { error: 'Validation Error: competitionId query parameter is required.' },
        { status: 400 }
      );
    }

    const state = await GreenRoomService.getTwoStageDeskState({
      competitionId,
      operatorIdToken: authCtx.idToken,
      scope: authCtx.scope,
    });

    return NextResponse.json({ success: true, ...state }, { status: 200 });
  } catch (error: unknown) {
    return handleGreenRoomApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const authCtx = await authenticateGreenRoomRequest(req, body);
    if (authCtx.errorResponse) return authCtx.errorResponse;

    const { competitionId, participantIdentifier, action, method } = body as {
      competitionId?: string;
      participantIdentifier?: string;
      action?: 'REPORT' | 'UNDO' | 'TOGGLE';
      method?: 'QR_SCAN' | 'CHECKLIST';
    };

    if (!competitionId || !participantIdentifier) {
      return NextResponse.json(
        { error: 'Validation Error: competitionId and participantIdentifier are required.' },
        { status: 400 }
      );
    }

    const result = await GreenRoomService.toggleParticipantReport({
      competitionId,
      participantIdentifier,
      action,
      method,
      operatorIdToken: authCtx.idToken,
      scope: authCtx.scope,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error: unknown) {
    return handleGreenRoomApiError(error);
  }
}
