/**
 * Phase 3 Verification Suite: Multi-Festival Routing, Scope Hardening & Portal Isolation.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { NextRequest } from 'next/server';
import { buildFestivalPortalUrls, LEGACY_ROOT_FESTIVAL_ID } from '@/lib/firebase/festivalScope';
import {
  getAdminFestivalCollection,
  getAdminFestivalDoc,
  resolveApiFestivalScope,
} from '@/lib/firebase/festivalApiScope';
import { getAdminAuth, getAdminDb } from '@/lib/firebase/admin';
import { FestivalService } from '@/services/festivalService';
import { getParticipantSession, loginParticipant, PARTICIPANT_COOKIE_NAME } from '@/services/participantPortalAuth';

describe('Phase 3: Scope Hardening & Portal URL Helpers (Unit)', () => {
  it('enforces fail-closed cross-festival scope on resolveApiFestivalScope', () => {
    const reqForFestA = new NextRequest('http://localhost:3000/api/admin/teams', {
      headers: { 'x-festival-id': 'fest-a' },
    });
    const reqForFestB = new NextRequest('http://localhost:3000/api/admin/teams', {
      headers: { 'x-festival-id': 'fest-b' },
    });
    const reqNoHeader = new NextRequest('http://localhost:3000/api/admin/teams');

    const scopedAdmin = { role: 'ADMIN' as const, festivalId: 'fest-a', festivalSlug: 'alpha' };
    expect(resolveApiFestivalScope(reqNoHeader, scopedAdmin)).toEqual({
      festivalId: 'fest-a',
      slug: 'alpha',
      isLegacyRoot: false,
    });
    expect(resolveApiFestivalScope(reqForFestA, scopedAdmin)).toEqual({
      festivalId: 'fest-a',
      slug: 'alpha',
      isLegacyRoot: false,
    });
    expect(() => resolveApiFestivalScope(reqForFestB, scopedAdmin)).toThrow(
      /Cross-festival access denied/i
    );

    const legacyAdmin = { role: 'ADMIN' as const, festivalId: undefined, festivalSlug: undefined };
    expect(resolveApiFestivalScope(reqNoHeader, legacyAdmin)).toEqual({
      festivalId: LEGACY_ROOT_FESTIVAL_ID,
      slug: undefined,
      isLegacyRoot: true,
    });
    expect(() => resolveApiFestivalScope(reqForFestA, legacyAdmin)).toThrow(
      /Cross-festival access denied/i
    );

    const superAdmin = { role: 'SUPER_ADMIN' as const, festivalId: undefined, festivalSlug: undefined };
    expect(resolveApiFestivalScope(reqForFestB, superAdmin)).toEqual({
      festivalId: 'fest-b',
      slug: undefined,
      isLegacyRoot: false,
    });
  });

  it('builds URL-encoded scoped portal URLs for client festivals and legacy fallback', () => {
    const scoped = buildFestivalPortalUrls({
      festivalId: 'fest-2026',
      slug: 'art fest 2026',
      isLegacyRoot: false,
    });

    expect(scoped.publicHome).toBe('/art%20fest%202026');
    expect(scoped.publicCompetition).toBe('/art%20fest%202026/competition');
    expect(scoped.publicChampionship).toBe('/art%20fest%202026/championship');
    expect(scoped.publicDirectory).toBe('/art%20fest%202026/directory');
    expect(scoped.publicPosters).toBe('/art%20fest%202026/posters');
    expect(scoped.publicGallery).toBe('/art%20fest%202026/gallery');
    expect(scoped.login).toBe('/art%20fest%202026/login');
    expect(scoped.adminDashboard).toBe('/art%20fest%202026/admin');
    expect(scoped.teamPortal).toBe('/art%20fest%202026/team');
    expect(scoped.teamActivate).toBe('/art%20fest%202026/team/activate');
    expect(scoped.greenRoomPortal).toBe('/art%20fest%202026/admin/green-room');
    expect(scoped.judgeLogin).toBe('/art%20fest%202026/judge/login');
    expect(scoped.judgeMarking).toBe('/art%20fest%202026/judge/marking');
    expect(scoped.judgeConfirmation).toBe('/art%20fest%202026/judge/confirmation');
    expect(scoped.participantLogin).toBe('/art%20fest%202026/participant/login');
    expect(scoped.participantPortal).toBe('/art%20fest%202026/participant');

    const legacy = buildFestivalPortalUrls({
      festivalId: LEGACY_ROOT_FESTIVAL_ID,
      isLegacyRoot: true,
    });
    expect(legacy.publicHome).toBe('/');
    expect(legacy.adminDashboard).toBe('/admin');
    expect(legacy.teamPortal).toBe('/team');
    expect(legacy.judgeLogin).toBe('/judge/login');
    expect(legacy.participantLogin).toBe('/participant/login');
  });
});

describe('Phase 3: Scoped Firestore Collections & Participant Session Isolation (Emulator)', () => {
  const ts = Date.now();
  const slugA = `p3-alpha-${ts}`;
  const slugB = `p3-beta-${ts}`;
  const superEmail = `super.phase3.${ts}@platform.test`;
  let superUid = '';
  let festAId = '';
  let festBId = '';

  beforeAll(async () => {
    process.env.PARTICIPANT_SESSION_SECRET =
      process.env.PARTICIPANT_SESSION_SECRET || 'phase3-test-participant-session-secret-0123456789';

    const auth = getAdminAuth()!;
    const db = getAdminDb()!;

    const superUser = await auth.createUser({
      email: superEmail,
      password: 'SuperPassword123!',
      displayName: 'Phase 3 Super Admin',
    });
    superUid = superUser.uid;
    await db.collection('users').doc(superUid).set({
      uid: superUid,
      email: superEmail,
      role: 'SUPER_ADMIN',
      createdAt: Date.now(),
    });
    await auth.setCustomUserClaims(superUid, { role: 'SUPER_ADMIN' });

    const createFest = async (slug: string, name: string) => {
      const ref = db.collection('festivals').doc();
      await ref.set({
        id: ref.id,
        slug,
        name,
        status: 'ACTIVE',
        isLegacyRoot: false,
        createdAt: Date.now(),
        createdBy: superUid,
      });
      await db.collection('festivalSlugs').doc(slug).set({
        slug,
        festivalId: ref.id,
        updatedAt: Date.now(),
      });
      return ref.id;
    };

    festAId = await createFest(slugA, 'Phase 3 Alpha Fest');
    festBId = await createFest(slugB, 'Phase 3 Beta Fest');

    const scopeA = { festivalId: festAId, slug: slugA, isLegacyRoot: false };
    await getAdminFestivalDoc(db, scopeA, 'participants', `part-a-${ts}`).set({
      id: `part-a-${ts}`,
      name: 'Amina Alpha',
      bib: '#101',
      dob: '2006-05-15',
      teamId: 'team-a',
      categoryId: 'cat-a',
      createdAt: Date.now(),
    });
  });

  afterAll(async () => {
    const auth = getAdminAuth();
    const db = getAdminDb();
    if (db) {
      if (festAId) {
        await getAdminFestivalDoc(db, { festivalId: festAId, isLegacyRoot: false }, 'participants', `part-a-${ts}`)
          .delete()
          .catch(() => {});
        await db.collection('festivals').doc(festAId).delete().catch(() => {});
      }
      if (festBId) {
        await db.collection('festivals').doc(festBId).delete().catch(() => {});
      }
      await db.collection('festivalSlugs').doc(slugA).delete().catch(() => {});
      await db.collection('festivalSlugs').doc(slugB).delete().catch(() => {});
      if (superUid) await db.collection('users').doc(superUid).delete().catch(() => {});
    }
    if (auth && superUid) {
      await auth.deleteUser(superUid).catch(() => {});
    }
  });

  it('resolves festival by slug and isolates participants across festivals', async () => {
    const festA = await FestivalService.getFestivalBySlug(slugA);
    expect(festA?.id).toBe(festAId);
    expect(festA?.name).toBe('Phase 3 Alpha Fest');

    const db = getAdminDb()!;
    const aParts = await getAdminFestivalCollection(db, { festivalId: festAId, isLegacyRoot: false }, 'participants').get();
    const bParts = await getAdminFestivalCollection(db, { festivalId: festBId, isLegacyRoot: false }, 'participants').get();

    expect(aParts.docs.map((d) => d.id)).toContain(`part-a-${ts}`);
    expect(bParts.empty).toBe(true);
  });

  it('scopes participant login and session verification strictly to the target festival', async () => {
    const loginReqA = new NextRequest('http://localhost:3000/api/participant/login', {
      headers: { 'x-festival-id': festAId },
    });
    const loginReqB = new NextRequest('http://localhost:3000/api/participant/login', {
      headers: { 'x-festival-id': festBId },
    });

    const wrongFestLogin = await loginParticipant(loginReqB, '#101', '2006-05-15');
    expect(wrongFestLogin.ok).toBe(false);

    const validLogin = await loginParticipant(loginReqA, '#101', '2006-05-15');
    expect(validLogin.ok).toBe(true);
    if (!validLogin.ok) return;

    const sessionReqA = new NextRequest('http://localhost:3000/api/participant/me', {
      headers: {
        'x-festival-id': festAId,
        cookie: `${PARTICIPANT_COOKIE_NAME}=${validLogin.token}`,
      },
    });
    const sessionA = await getParticipantSession(sessionReqA);
    expect(sessionA?.id).toBe(`part-a-${ts}`);
    expect(sessionA?.scope.festivalId).toBe(festAId);

    const sessionReqB = new NextRequest('http://localhost:3000/api/participant/me', {
      headers: {
        'x-festival-id': festBId,
        cookie: `${PARTICIPANT_COOKIE_NAME}=${validLogin.token}`,
      },
    });
    const sessionB = await getParticipantSession(sessionReqB);
    expect(sessionB).toBeNull();
  });
});
