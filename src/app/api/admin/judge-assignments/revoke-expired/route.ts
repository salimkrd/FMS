import { NextRequest, NextResponse } from 'next/server';
import { JudgeService } from '@/services/judgeService';
import { AuthService } from '@/services/authService';
import { syncWorkloadIdentityToken } from '@/lib/firebase/admin';
import { resolveApiFestivalScope } from '@/lib/firebase/festivalApiScope';
import { handleApiError } from '@/lib/apiErrorHelper';

/**
 * Admin-only endpoint to bulk-revoke expired unsubmitted judge assignments
 * while preserving the at-least-one-active/submitted-judge invariant per competition.
 */
export async function POST(req: NextRequest) {
  try {
    await syncWorkloadIdentityToken();

    const authorization = req.headers.get('authorization') || '';
    const adminIdToken = authorization.startsWith('Bearer ')
      ? authorization.slice(7).trim()
      : '';

    if (!adminIdToken) {
      return NextResponse.json(
        { error: 'Unauthorized: Missing administrator authentication token.' },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const competitionId = typeof body.competitionId === 'string' ? body.competitionId.trim() : '';

    const adminUser = await AuthService.assertAdmin(adminIdToken);
    const scope = resolveApiFestivalScope(req, adminUser);
    const result = await JudgeService.revokeAllExpiredAssignments(
      adminIdToken,
      scope,
      competitionId ? { competitionId } : undefined
    );

    return NextResponse.json({
      success: true,
      ...result
    }, { status: 200 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal Server Error';
    if (message.includes('Validation Error')) {
      return NextResponse.json({ error: message }, { status: 400 });
    }
    return handleApiError(error);
  }
}
