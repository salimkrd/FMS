/**
 * Unified Login Portal, Multi-Festival Role Routing & Role Label Verification Suite (Emulator)
 */

import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { NextRequest } from 'next/server';
import { initializeApp, deleteApp, type FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { getAdminAuth, getAdminDb } from '@/lib/firebase/admin';
import { FestivalService } from '@/services/festivalService';
import { POST as staffLoginRoute } from '@/app/api/auth/staff-login/route';
import { GET as getSuperAdminFestivals } from '@/app/api/super-admin/festivals/route';
import { GET as getSuperAdminFestivalTheme } from '@/app/api/super-admin/festivals/[id]/theme/route';

describe('Unified Portal & Role Label Boundaries (Static)', () => {
  const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');

  it('renders festival public-themed login at /[festSlug]/login and routes scoped admin/team login there without festival lock', () => {
    expect(read('src/app/[festSlug]/login/page.tsx')).toContain('FestivalThemedLoginPage');
    expect(read('src/app/[festSlug]/admin/login/page.tsx')).toContain('buildFestivalLoginUrl');
    expect(read('src/app/[festSlug]/team/login/page.tsx')).toContain('buildFestivalLoginUrl');
    expect(read('src/components/auth/PlatformLoginForm.tsx')).not.toContain('expectedFestivalSlug');
    expect(read('src/components/auth/FestivalThemedLoginPage.tsx')).not.toContain('expectedFestivalSlug');
    expect(read('src/components/auth/FestivalThemedLoginPage.tsx')).toContain('PublicLayout');
  });

  it('removes Demo Admin and labels Chief Administrator in Super Admin vs Festival Admin in AdminLayout', () => {
    const superAdminSrc = read('src/app/super-admin/page.tsx');
    expect(superAdminSrc).not.toContain('Demo Admin');
    expect(superAdminSrc).toContain('Chief Administrator');

    const adminLayoutSrc = read('src/components/layout/AdminLayout.tsx');
    expect(adminLayoutSrc).toContain("'Festival Admin'");
    expect(adminLayoutSrc).toContain("userRole === 'SUPER_ADMIN'");
    expect(adminLayoutSrc).toContain("'Chief Administrator'");
  });

  it('fixes TeamLayout SSR hydration checking and scoped refresh hydration', () => {
    const teamLayoutSrc = read('src/components/layout/TeamLayout.tsx');
    expect(teamLayoutSrc).toContain('useState(true)');
    expect(teamLayoutSrc).toContain('/api/auth/staff-login');
    expect(teamLayoutSrc).not.toContain('useState(!currentTeamUser)');
  });
});

describe('Unified Login Portal End-to-End Routing (Emulator)', () => {
  const ts = Date.now();
  const slugA = `wf-alpha-${ts}`;
  const pass = 'WorkflowPass123!';
  const superEmail = `super.wf.${ts}@platform.test`;
  const festAdminEmail = `fadmin.wf.${ts}@platform.test`;
  const legacyAdminEmail = `legacy.admin.wf.${ts}@platform.test`;
  const festTmEmail = `fest.tm.wf.${ts}@platform.test`;
  const legacyTmEmail = `legacy.tm.wf.${ts}@platform.test`;

  let app: FirebaseApp;
  let clientAuth: ReturnType<typeof getAuth>;
  let superUid = '';
  let festAdminUid = '';
  let legacyAdminUid = '';
  let festTmUid = '';
  let legacyTmUid = '';
  let festAId = '';
  let superToken = '';

  const signInAndCallStaffLogin = async (email: string) => {
    const cred = await signInWithEmailAndPassword(clientAuth, email, pass);
    let token = await cred.user.getIdToken();
    const callApi = async (t: string) => {
      const req = new NextRequest('http://localhost:3000/api/auth/staff-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` },
        body: JSON.stringify({}),
      });
      return staffLoginRoute(req);
    };
    let res = await callApi(token);
    let data = await res.json();
    if (res.ok && data.needsTokenRefresh) {
      token = await cred.user.getIdToken(true);
      res = await callApi(token);
      data = await res.json();
    }
    await signOut(clientAuth);
    return { status: res.status, data };
  };

  beforeAll(async () => {
    const auth = getAdminAuth()!;
    const db = getAdminDb()!;

    // 1. Super Admin
    const su = await auth.createUser({ email: superEmail, password: pass, displayName: 'WF Super' });
    superUid = su.uid;
    await db.collection('users').doc(superUid).set({
      id: superUid,
      email: superEmail,
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
      disabled: false,
      createdAt: new Date().toISOString(),
    });
    await auth.setCustomUserClaims(superUid, { role: 'SUPER_ADMIN' });

    app = initializeApp({ apiKey: 'demo-api-key', projectId: 'demo-sahithyolsav-2025' }, `wf-e2e-${ts}`);
    clientAuth = getAuth(app);
    connectAuthEmulator(clientAuth, 'http://127.0.0.1:9099', { disableWarnings: true });

    const suCred = await signInWithEmailAndPassword(clientAuth, superEmail, pass);
    superToken = await suCred.user.getIdToken();
    await signOut(clientAuth);

    // 2. Client Festival A + Festival Admin + Festival Team Manager
    const createdA = await FestivalService.createFestival(superToken, {
      name: 'Workflow Alpha Fest',
      slug: slugA,
      year: '2026',
      scoringPreset: 'sahithyolsav-v1',
      adminAccount: { email: festAdminEmail, password: pass, displayName: 'Fest A Admin' },
    });
    festAId = createdA.festival.id;
    festAdminUid = createdA.admin!.uid;

    const festTeamId = `wf-team-a-${ts}`;
    await db.doc(`festivals/${festAId}/teams/${festTeamId}`).set({
      id: festTeamId,
      name: 'Alpha Contingent',
      code: 'ALC',
      color: '#2563EB',
      status: 'ACTIVE',
      createdAt: new Date().toISOString(),
    });
    const ftm = await auth.createUser({ email: festTmEmail, password: pass, displayName: 'Fest A TM' });
    festTmUid = ftm.uid;
    await auth.setCustomUserClaims(festTmUid, {
      role: 'TEAM_MANAGER',
      festivalId: festAId,
      festivalSlug: slugA,
      teamId: festTeamId,
    });
    await db.collection('users').doc(festTmUid).set({
      id: festTmUid,
      email: festTmEmail,
      role: 'TEAM_MANAGER',
      festivalId: festAId,
      festivalSlug: slugA,
      teamId: festTeamId,
      status: 'ACTIVE',
      disabled: false,
      createdAt: new Date().toISOString(),
    });
    await db.doc(`festivals/${festAId}/teams/${festTeamId}/private/managerInfo`).set({
      teamId: festTeamId,
      managerUid: festTmUid,
      managerEmail: festTmEmail,
      managerName: 'Fest A TM',
      portalAccess: true,
    });

    // 3. Legacy Sahithyolsav Admin (festivalId: 'default') + Team Manager
    const la = await auth.createUser({ email: legacyAdminEmail, password: pass, displayName: 'Sahithyolsav Admin' });
    legacyAdminUid = la.uid;
    await auth.setCustomUserClaims(legacyAdminUid, { role: 'ADMIN' });
    await db.collection('users').doc(legacyAdminUid).set({
      id: legacyAdminUid,
      email: legacyAdminEmail,
      role: 'ADMIN',
      festivalId: 'default',
      festivalSlug: 'default',
      status: 'ACTIVE',
      disabled: false,
      createdAt: new Date().toISOString(),
    });

    const legacyTeamId = `wf-legacy-team-${ts}`;
    await db.collection('teams').doc(legacyTeamId).set({
      id: legacyTeamId,
      name: 'Sahithyolsav Wing',
      code: 'SHW',
      color: '#BA1912',
      status: 'ACTIVE',
      createdAt: new Date().toISOString(),
    });
    const ltm = await auth.createUser({ email: legacyTmEmail, password: pass, displayName: 'Legacy TM' });
    legacyTmUid = ltm.uid;
    await auth.setCustomUserClaims(legacyTmUid, { role: 'TEAM_MANAGER', teamId: legacyTeamId });
    await db.collection('users').doc(legacyTmUid).set({
      id: legacyTmUid,
      email: legacyTmEmail,
      role: 'TEAM_MANAGER',
      festivalId: 'default',
      festivalSlug: 'default',
      teamId: legacyTeamId,
      status: 'ACTIVE',
      disabled: false,
      createdAt: new Date().toISOString(),
    });
    await db.doc(`teams/${legacyTeamId}/private/managerInfo`).set({
      teamId: legacyTeamId,
      managerUid: legacyTmUid,
      managerEmail: legacyTmEmail,
      managerName: 'Legacy TM',
      portalAccess: true,
    });
  });

  afterAll(async () => {
    const auth = getAdminAuth();
    const db = getAdminDb();
    if (db) {
      if (festAId) {
        for (const sub of ['settings', 'scoringProfiles', 'teams', 'auditLogs']) {
          const snap = await db.collection(`festivals/${festAId}/${sub}`).get().catch(() => null);
          if (snap) await Promise.all(snap.docs.map(d => d.ref.delete().catch(() => {})));
        }
        await db.collection('festivals').doc(festAId).delete().catch(() => {});
      }
      await db.collection('festivalSlugs').doc(slugA).delete().catch(() => {});
      const legacyTeamId = `wf-legacy-team-${ts}`;
      await db.doc(`teams/${legacyTeamId}/private/managerInfo`).delete().catch(() => {});
      await db.collection('teams').doc(legacyTeamId).delete().catch(() => {});
      for (const uid of [superUid, festAdminUid, legacyAdminUid, festTmUid, legacyTmUid]) {
        if (uid) await db.collection('users').doc(uid).delete().catch(() => {});
      }
    }
    if (auth) {
      for (const uid of [superUid, festAdminUid, legacyAdminUid, festTmUid, legacyTmUid]) {
        if (uid) await auth.deleteUser(uid).catch(() => {});
      }
    }
    if (app) await deleteApp(app).catch(() => {});
  });

  it('routes Super Admin, Client Festival Admin, Sahithyolsav Admin, and both Team Managers cleanly from one portal', async () => {
    const superRes = await signInAndCallStaffLogin(superEmail);
    expect(superRes.status).toBe(200);
    expect(superRes.data.role).toBe('SUPER_ADMIN');
    expect(superRes.data.redirectUrl).toBe('/super-admin');

    const festAdminRes = await signInAndCallStaffLogin(festAdminEmail);
    expect(festAdminRes.status).toBe(200);
    expect(festAdminRes.data.role).toBe('ADMIN');
    expect(festAdminRes.data.redirectUrl).toBe(`/${slugA}/admin`);

    const legacyAdminRes = await signInAndCallStaffLogin(legacyAdminEmail);
    expect(legacyAdminRes.status).toBe(200);
    expect(legacyAdminRes.data.role).toBe('ADMIN');
    expect(legacyAdminRes.data.redirectUrl).toBe('/admin');

    const festTmRes = await signInAndCallStaffLogin(festTmEmail);
    expect(festTmRes.status).toBe(200);
    expect(festTmRes.data.role).toBe('TEAM_MANAGER');
    expect(festTmRes.data.redirectUrl).toBe(`/${slugA}/team`);
    expect(festTmRes.data.team?.name).toBe('Alpha Contingent');

    const legacyTmRes = await signInAndCallStaffLogin(legacyTmEmail);
    expect(legacyTmRes.status).toBe(200);
    expect(legacyTmRes.data.role).toBe('TEAM_MANAGER');
    expect(legacyTmRes.data.redirectUrl).toBe('/team');
    expect(legacyTmRes.data.team?.name).toBe('Sahithyolsav Wing');
  });

  it('exposes primary Sahithyolsav festival in Super Admin registry and Theme Builder API', async () => {
    const listRes = await getSuperAdminFestivals(
      new NextRequest('http://localhost:3000/api/super-admin/festivals', {
        headers: { Authorization: `Bearer ${superToken}` },
      })
    );
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    expect(listJson.primaryFestival).toBeTruthy();
    expect(listJson.primaryFestival.id).toBe('default');
    expect(listJson.primaryFestival.isLegacyRoot).toBe(true);
    expect(listJson.primaryFestival.adminEmail).toBe(legacyAdminEmail);

    const rootThemeRes = await getSuperAdminFestivalTheme(
      new NextRequest('http://localhost:3000/api/super-admin/festivals/default/theme', {
        headers: { Authorization: `Bearer ${superToken}` },
      }),
      { params: Promise.resolve({ id: 'default' }) }
    );
    expect(rootThemeRes.status).toBe(200);
    const rootThemeJson = await rootThemeRes.json();
    expect(rootThemeJson.festival.id).toBe('default');
  });
});
