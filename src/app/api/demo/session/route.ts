import { NextRequest, NextResponse } from 'next/server';
import { getAdminAuth, getAdminDb, syncWorkloadIdentityToken } from '@/lib/firebase/admin';
import { getAdminFestivalCollection, getAdminFestivalDoc } from '@/lib/firebase/festivalApiScope';
import { buildGreenRoomRosterSnapshot } from '@/domain/greenRoomRoster';
import type { JudgeAssignmentRecord } from '@/domain/judgeAuth';
import { isAllowedSameOrigin, resolveRequestOrigin } from '@/lib/requestOrigin';
import {
  buildDemoShowcaseLinks,
  DEMO_FESTIVAL_ID,
  DEMO_FESTIVAL_SLUG,
  DEMO_JUDGE_ACCESS_CODE,
  DEMO_JUDGE_ASSIGNMENT_ID,
  DEMO_JUDGE_COMPETITION_ID,
  DEMO_JUDGE_PIN,
  DEMO_PARTICIPANT_CHEST,
  DEMO_PARTICIPANT_DOB,
  DEMO_PARTICIPANT_ID,
  DEMO_TEAM_ID,
  type DemoRoleKey,
} from '@/lib/demoConfig';
import { DemoFestivalService } from '@/services/demoFestivalService';
import {
  createDemoParticipantSessionToken,
  PARTICIPANT_COOKIE_NAME,
  PARTICIPANT_COOKIE_OPTIONS,
} from '@/services/participantPortalAuth';

export const dynamic = 'force-dynamic';
const noStore = { 'Cache-Control': 'no-store, max-age=0' };

export async function GET(req: NextRequest) {
  const status = await DemoFestivalService.getDemoStatus();
  const origin = resolveRequestOrigin(req);
  return NextResponse.json(
    {
      ...status,
      demoLinks: buildDemoShowcaseLinks(origin),
      credentialsHint: {
        participant: { chestNumber: DEMO_PARTICIPANT_CHEST, dob: DEMO_PARTICIPANT_DOB },
        judge: { accessCode: DEMO_JUDGE_ACCESS_CODE, pin: DEMO_JUDGE_PIN },
      },
    },
    { headers: noStore }
  );
}

export async function POST(req: NextRequest) {
  try {
    if (!isAllowedSameOrigin(req)) {
      return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403, headers: noStore });
    }

    const body = await req.json().catch(() => ({}));
    const role = String(body?.role || '').trim().toLowerCase() as DemoRoleKey;
    if (!['admin', 'team', 'judge', 'participant'].includes(role)) {
      return NextResponse.json({ error: 'Choose a valid demo role.' }, { status: 400, headers: noStore });
    }

    await syncWorkloadIdentityToken().catch(() => {});
    const status = await DemoFestivalService.getDemoStatus();
    if (!status.initialized) {
      await DemoFestivalService.provisionOrResetDemoFestival({
        uid: 'demo-auto-init',
        email: 'demo@festio.site',
      });
    }

    const scope = DemoFestivalService.getDemoScope();

    if (role === 'participant') {
      const db = getAdminDb();
      if (!db) {
        return NextResponse.json({ error: 'Demo database unavailable.' }, { status: 503, headers: noStore });
      }
      const partSnap = await getAdminFestivalDoc(db, scope, 'participants', DEMO_PARTICIPANT_ID).get();
      if (!partSnap.exists) {
        await DemoFestivalService.provisionOrResetDemoFestival({
          uid: 'demo-auto-repair',
          email: 'demo@festio.site',
        });
      }
      const token = createDemoParticipantSessionToken(DEMO_PARTICIPANT_ID, DEMO_FESTIVAL_ID);
      const res = NextResponse.json(
        { success: true, role, redirectUrl: `/${DEMO_FESTIVAL_SLUG}/participant` },
        { status: 200, headers: noStore }
      );
      res.cookies.set(PARTICIPANT_COOKIE_NAME, token, PARTICIPANT_COOKIE_OPTIONS);
      return res;
    }

    if (role === 'judge') {
      const db = getAdminDb();
      if (!db) {
        return NextResponse.json({ error: 'Demo database unavailable.' }, { status: 503, headers: noStore });
      }
      let assignmentDoc = await getAdminFestivalDoc(db, scope, 'judgeAssignments', DEMO_JUDGE_ASSIGNMENT_ID).get();
      if (!assignmentDoc.exists) {
        await DemoFestivalService.provisionOrResetDemoFestival({
          uid: 'demo-auto-repair',
          email: 'demo@festio.site',
        });
        assignmentDoc = await getAdminFestivalDoc(db, scope, 'judgeAssignments', DEMO_JUDGE_ASSIGNMENT_ID).get();
      }
      const rawAssignment = { ...assignmentDoc.data(), id: assignmentDoc.id } as JudgeAssignmentRecord;
      const effectiveCompId = rawAssignment.competitionId || DEMO_JUDGE_COMPETITION_ID;
      const [compDoc, grSnap] = await Promise.all([
        getAdminFestivalDoc(db, scope, 'competitions', effectiveCompId).get(),
        getAdminFestivalCollection(db, scope, 'greenRoomAssignments')
          .where('competitionId', '==', effectiveCompId)
          .get(),
      ]);

      const competition = compDoc.exists ? { id: compDoc.id, ...compDoc.data() } : null;
      const roster = buildGreenRoomRosterSnapshot(
        effectiveCompId,
        grSnap.docs.map((doc) => ({ id: doc.id, data: doc.data() as Record<string, unknown> }))
      );

      const sanitizedAssignment = {
        id: rawAssignment.id,
        judgeName: rawAssignment.judgeName || 'Prof. Basheer K.',
        judgePhone: rawAssignment.judgePhone || '',
        competitionId: effectiveCompId,
        competitionCode: rawAssignment.competitionCode || 'SR-04',
        competitionName: rawAssignment.competitionName || 'Short Story Writing',
        categoryName: rawAssignment.categoryName || 'Senior',
        type: rawAssignment.type || 'SOLO',
        stageName: rawAssignment.stageName || 'Literary Pavilion',
        accessCode: rawAssignment.accessCode || DEMO_JUDGE_ACCESS_CODE,
        issuedAt: rawAssignment.issuedAt || '',
        expiresAt: rawAssignment.expiresAt || '',
        status: rawAssignment.status || 'ACTIVE',
      };

      const registrations = roster.entries.map((entry) => ({
        id: entry.codeLetter,
        codeLetter: entry.codeLetter,
        codeIndex: entry.codeIndex,
        status: entry.status,
      }));

      return NextResponse.json(
        {
          success: true,
          role,
          redirectUrl: `/${DEMO_FESTIVAL_SLUG}/judge/marking?assignmentId=${encodeURIComponent(sanitizedAssignment.id)}&competitionId=${encodeURIComponent(effectiveCompId)}`,
          judgeSession: {
            assignment: sanitizedAssignment,
            competition,
            registrations,
            secret: DEMO_JUDGE_PIN,
          },
        },
        { status: 200, headers: noStore }
      );
    }

    // Admin or Team Manager demo session
    let creds = await DemoFestivalService.getDemoCredentials();
    if (!creds) {
      await DemoFestivalService.provisionOrResetDemoFestival({
        uid: 'demo-auto-repair',
        email: 'demo@festio.site',
      });
      creds = await DemoFestivalService.getDemoCredentials();
    }
    if (!creds) {
      return NextResponse.json({ error: 'Demo credentials could not be initialized.' }, { status: 503, headers: noStore });
    }

    const isTeam = role === 'team';
    const uid = isTeam ? creds.teamUid : creds.adminUid;
    const email = isTeam ? creds.teamEmail : creds.adminEmail;
    const password = isTeam ? creds.teamPassword : creds.adminPassword;
    const redirectUrl = isTeam ? `/${DEMO_FESTIVAL_SLUG}/team` : `/${DEMO_FESTIVAL_SLUG}/admin`;

    const adminAuth = getAdminAuth();
    if (adminAuth) {
      try {
        const claims = isTeam
          ? { role: 'TEAM_MANAGER', festivalId: DEMO_FESTIVAL_ID, festivalSlug: DEMO_FESTIVAL_SLUG, teamId: DEMO_TEAM_ID }
          : { role: 'ADMIN', festivalId: DEMO_FESTIVAL_ID, festivalSlug: DEMO_FESTIVAL_SLUG };
        const customToken = await adminAuth.createCustomToken(uid, claims);
        return NextResponse.json(
          {
            success: true,
            role,
            authMode: 'customToken',
            customToken,
            redirectUrl,
          },
          { status: 200, headers: noStore }
        );
      } catch {
        // Fallback when running under Workload Identity Federation without iam.serviceAccounts.signBlob
      }
    }

    return NextResponse.json(
      {
        success: true,
        role,
        authMode: 'credentials',
        email,
        password,
        redirectUrl,
      },
      { status: 200, headers: noStore }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unable to start demo session.';
    return NextResponse.json({ error: message }, { status: 500, headers: noStore });
  }
}
