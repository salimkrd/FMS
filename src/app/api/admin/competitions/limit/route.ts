import { NextRequest, NextResponse } from 'next/server';
import { syncWorkloadIdentityToken } from '@/lib/firebase/admin';
import { resolveApiFestivalScope } from '@/lib/firebase/festivalApiScope';
import { handleApiError } from '@/lib/apiErrorHelper';
import { AuthService } from '@/services/authService';
import { CompetitionLimitService } from '@/services/competitionLimitService';

export async function PATCH(req: NextRequest) {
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

    const adminUser = await AuthService.assertAdmin(adminIdToken);
    const scope = resolveApiFestivalScope(req, adminUser);

    let body: { maxEntriesPerTeam?: unknown; targetType?: unknown };
    try {
      body = (await req.json()) as { maxEntriesPerTeam?: unknown; targetType?: unknown };
    } catch {
      return NextResponse.json(
        { error: 'Validation Error: Invalid JSON payload.' },
        { status: 400 }
      );
    }

    const result = await CompetitionLimitService.applyBulkPerTeamLimit(
      adminIdToken,
      {
        maxEntriesPerTeam: body?.maxEntriesPerTeam,
        targetType: body?.targetType,
      },
      scope
    );

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
