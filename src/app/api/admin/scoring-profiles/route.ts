import { NextRequest, NextResponse } from 'next/server';
import { AuthService } from '@/services/authService';
import { ScoringProfileService } from '@/services/scoringProfileService';
import { resolveApiFestivalScope } from '@/lib/firebase/festivalApiScope';
import { SAHITHYOLSAV_LEGACY_SCORING_PROFILE } from '@/domain/scoring';
import type { ScoringProfileSettings } from '@/domain/platformConfig';

export async function GET(req: NextRequest) {
  try {
    const authorization = req.headers.get('authorization') || '';
    const adminIdToken = authorization.startsWith('Bearer ')
      ? authorization.slice(7).trim()
      : '';
    if (!adminIdToken) {
      return NextResponse.json({ error: 'Unauthorized: Missing administrator token.' }, { status: 401 });
    }

    const adminUser = await AuthService.assertAdmin(adminIdToken);
    const scope = resolveApiFestivalScope(req, adminUser);
    const data = await ScoringProfileService.listProfiles(scope);
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load scoring profiles.';
    const status = message.toLowerCase().includes('unauthorized') ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(req: NextRequest) {
  try {
    const authorization = req.headers.get('authorization') || '';
    const adminIdToken = authorization.startsWith('Bearer ')
      ? authorization.slice(7).trim()
      : '';
    if (!adminIdToken) {
      return NextResponse.json({ error: 'Unauthorized: Missing administrator token.' }, { status: 401 });
    }

    const adminUser = await AuthService.assertAdmin(adminIdToken);
    const scope = resolveApiFestivalScope(req, adminUser);

    const body = (await req.json().catch(() => null)) as
      | {
          action?: 'ACTIVATE_SAHITHYOLSAV' | 'ACTIVATE' | 'SAVE';
          profileId?: string;
          profile?: ScoringProfileSettings;
          activate?: boolean;
        }
      | null;

    if (!body || !body.action) {
      return NextResponse.json({ error: 'Validation Error: action is required.' }, { status: 400 });
    }

    if (body.action === 'ACTIVATE_SAHITHYOLSAV') {
      const activeProfile = await ScoringProfileService.activateProfile(
        adminIdToken,
        SAHITHYOLSAV_LEGACY_SCORING_PROFILE.id,
        scope
      );
      return NextResponse.json({ success: true, activeProfile }, { status: 200 });
    }

    if (body.action === 'ACTIVATE') {
      if (!body.profileId || typeof body.profileId !== 'string') {
        return NextResponse.json({ error: 'Validation Error: profileId is required.' }, { status: 400 });
      }
      const activeProfile = await ScoringProfileService.activateProfile(
        adminIdToken,
        body.profileId,
        scope
      );
      return NextResponse.json({ success: true, activeProfile }, { status: 200 });
    }

    if (body.action === 'SAVE') {
      if (!body.profile || typeof body.profile !== 'object') {
        return NextResponse.json({ error: 'Validation Error: profile payload is required.' }, { status: 400 });
      }
      const savedProfile = await ScoringProfileService.saveProfile(
        adminIdToken,
        body.profile,
        body.activate !== false,
        scope
      );
      return NextResponse.json({ success: true, profile: savedProfile }, { status: 200 });
    }

    return NextResponse.json({ error: 'Validation Error: Unsupported action.' }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update scoring profile.';
    const status = message.toLowerCase().includes('unauthorized') ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
