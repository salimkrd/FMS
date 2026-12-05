/**
 * Super Admin Console Visibility & Per-Festival Control Verification Suite
 */

import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { NextRequest } from 'next/server';
import { initializeApp, deleteApp, type FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { getAdminAuth, getAdminDb } from '@/lib/firebase/admin';
import { FestivalService } from '@/services/festivalService';
import { GET as getFestivalsRoute, POST as postFestivalsRoute } from '@/app/api/super-admin/festivals/route';
import {
  GET as getFestivalDetailRoute,
  PATCH as patchFestivalRoute,
  DELETE as deleteFestivalRoute,
} from '@/app/api/super-admin/festivals/[id]/route';
import { POST as manageFestivalAdminRoute } from '@/app/api/super-admin/festivals/[id]/admin/route';
import { POST as restoreBackupRoute } from '@/app/api/super-admin/restore/route';
import { GET as getAuditLogsRoute } from '@/app/api/super-admin/audit-logs/route';
import { GET as getBackupRoute } from '@/app/api/super-admin/backup/route';
import { POST as staffLoginRoute } from '@/app/api/auth/staff-login/route';

describe('Super Admin Console Static Contracts', () => {
  const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');

  it('includes Manage Fest drawer, 2-step delete confirmation, restore UI, and audit log viewer', () => {
    const superPage = read('src/app/super-admin/page.tsx');
    expect(superPage).toContain('Chief Administrator');
    expect(superPage).not.toContain('Demo Admin');
    expect(superPage).toContain('ManageFestDrawer');
    expect(superPage).toContain('AuditLogsDrawer');

    const drawerSrc = read('src/components/super-admin/ManageFestDrawer.tsx');
    expect(drawerSrc).toContain('Confirmation Step 1 of 2');
    expect(drawerSrc).toContain('Confirmation Step 2 of 2');
    expect(drawerSrc).toContain('/api/super-admin/restore');
    expect(drawerSrc).toContain('/admin');
  });

  it('enforces DRAFT Coming Soon and ARCHIVED read-only banner in PublicLayout', () => {
    const layoutSrc = read('src/components/layout/PublicLayout.tsx');
    expect(layoutSrc).toContain("festival?.status === 'DRAFT'");
    expect(layoutSrc).toContain("festival?.status === 'ARCHIVED'");
    expect(layoutSrc).toContain('Coming Soon');
    expect(layoutSrc).toContain('Archived Edition');
  });
});

describe('Super Admin Per-Festival Control & Telemetry (Emulator)', () => {
  const ts = Date.now();
  const superEmail = `super.ctrl.${ts}@platform.test`;
  const festSlug = `ctrl-fest-${ts}`;
  const adminEmail = `ctrl.admin.${ts}@platform.test`;
  const replacementAdminEmail = `ctrl.admin2.${ts}@platform.test`;
  const pass = 'ControlPass123!';

  let app: FirebaseApp;
  let clientAuth: ReturnType<typeof getAuth>;
  let superUid = '';
  let superToken = '';
  let createdFestId = '';

  const getFreshToken = async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(clientAuth, email, password);
    const token = await cred.user.getIdToken(true);
    await signOut(clientAuth);
    return token;
  };

  beforeAll(async () => {
    const auth = getAdminAuth()!;
    const db = getAdminDb()!;

    const su = await auth.createUser({ email: superEmail, password: pass, displayName: 'Control Super Admin' });
    superUid = su.uid;
    await auth.setCustomUserClaims(superUid, { role: 'SUPER_ADMIN' });
    await db.collection('users').doc(superUid).set({
      id: superUid,
      email: superEmail,
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
      disabled: false,
      createdAt: new Date().toISOString(),
    });

    app = initializeApp(
      {
        apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'demo-api-key',
        authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || 'demo-sahithyolsav-2025.firebaseapp.com',
        projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'demo-sahithyolsav-2025',
      },
      `super-ctrl-test-${ts}`
    );
    clientAuth = getAuth(app);
    connectAuthEmulator(clientAuth, 'http://127.0.0.1:9099', { disableWarnings: true });

    superToken = await getFreshToken(superEmail, pass);
  });

  afterAll(async () => {
    const auth = getAdminAuth();
    const db = getAdminDb();
    if (auth && superUid) {
      await auth.deleteUser(superUid).catch(() => {});
    }
    if (db && superUid) {
      await db.collection('users').doc(superUid).delete().catch(() => {});
    }
    if (createdFestId) {
      // Ensure cleanup even if a test failed before delete
      const festSnap = await db?.collection('festivals').doc(createdFestId).get().catch(() => null);
      if (festSnap?.exists) {
        await db?.collection('festivals').doc(createdFestId).update({ status: 'DRAFT' }).catch(() => {});
        await FestivalService.deleteFestival(superToken, createdFestId, festSlug).catch(() => {});
      }
    }
    if (app) await deleteApp(app).catch(() => {});
  });

  it('creates festival, loads enriched summary & detail, edits metadata, and controls admin lifecycle', async () => {
    const createReq = new NextRequest('http://localhost:3000/api/super-admin/festivals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superToken}` },
      body: JSON.stringify({
        name: 'Control Fest Alpha',
        slug: festSlug,
        year: '2026',
        institutionName: 'Alpha Institute',
        defaultLocale: 'en',
        enabledLocales: ['en', 'ml'],
        adminAccount: {
          email: adminEmail,
          password: pass,
          displayName: 'Alpha Admin',
        },
      }),
    });
    const createRes = await postFestivalsRoute(createReq);
    expect(createRes.status).toBe(201);
    const createJson = await createRes.json();
    createdFestId = createJson.festival.id;

    // 1. Summary list includes stats, adminInfo, profile
    const listRes = await getFestivalsRoute(
      new NextRequest('http://localhost:3000/api/super-admin/festivals', {
        headers: { Authorization: `Bearer ${superToken}` },
      })
    );
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    const target = listJson.festivals.find((f: { id: string }) => f.id === createdFestId);
    expect(target).toBeTruthy();
    expect(target.stats).toBeTruthy();
    expect(target.adminInfo?.email).toBe(adminEmail);
    expect(target.profile?.institutionName).toBe('Alpha Institute');

    // 2. Detail route returns staff list
    const detailRes = await getFestivalDetailRoute(
      new NextRequest(`http://localhost:3000/api/super-admin/festivals/${createdFestId}`, {
        headers: { Authorization: `Bearer ${superToken}` },
      }),
      { params: Promise.resolve({ id: createdFestId }) }
    );
    expect(detailRes.status).toBe(200);
    const detailJson = await detailRes.json();
    expect(detailJson.staff.some((s: { email: string }) => s.email === adminEmail)).toBe(true);

    // 3. Edit festival profile metadata
    const patchRes = await patchFestivalRoute(
      new NextRequest(`http://localhost:3000/api/super-admin/festivals/${createdFestId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superToken}` },
        body: JSON.stringify({
          name: 'Control Fest Alpha Updated',
          year: '2027',
          institutionName: 'Alpha Campus II',
          defaultLocale: 'ml',
        }),
      }),
      { params: Promise.resolve({ id: createdFestId }) }
    );
    expect(patchRes.status).toBe(200);
    const patchJson = await patchRes.json();
    expect(patchJson.festival.name).toBe('Control Fest Alpha Updated');

    // 4. Suspend and re-enable Festival Admin
    const suspendRes = await manageFestivalAdminRoute(
      new NextRequest(`http://localhost:3000/api/super-admin/festivals/${createdFestId}/admin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superToken}` },
        body: JSON.stringify({ action: 'TOGGLE_STATUS', disabled: true }),
      }),
      { params: Promise.resolve({ id: createdFestId }) }
    );
    expect(suspendRes.status).toBe(200);
    const suspendJson = await suspendRes.json();
    expect(suspendJson.disabled).toBe(true);

    const enableRes = await manageFestivalAdminRoute(
      new NextRequest(`http://localhost:3000/api/super-admin/festivals/${createdFestId}/admin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superToken}` },
        body: JSON.stringify({ action: 'TOGGLE_STATUS', disabled: false }),
      }),
      { params: Promise.resolve({ id: createdFestId }) }
    );
    expect(enableRes.status).toBe(200);

    // 5. Replace Festival Admin
    const replaceRes = await manageFestivalAdminRoute(
      new NextRequest(`http://localhost:3000/api/super-admin/festivals/${createdFestId}/admin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superToken}` },
        body: JSON.stringify({
          action: 'CREATE_OR_REPLACE',
          email: replacementAdminEmail,
          password: pass,
          displayName: 'Replacement Admin',
        }),
      }),
      { params: Promise.resolve({ id: createdFestId }) }
    );
    expect(replaceRes.status).toBe(200);
    const replaceJson = await replaceRes.json();
    expect(replaceJson.adminEmail).toBe(replacementAdminEmail);

    // 6. Archiving festival blocks non-super-admin staff login
    const archiveRes = await patchFestivalRoute(
      new NextRequest(`http://localhost:3000/api/super-admin/festivals/${createdFestId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superToken}` },
        body: JSON.stringify({ status: 'ARCHIVED' }),
      }),
      { params: Promise.resolve({ id: createdFestId }) }
    );
    expect(archiveRes.status).toBe(200);

    const archivedAdminToken = await getFreshToken(replacementAdminEmail, pass);
    const loginBlockedRes = await staffLoginRoute(
      new NextRequest('http://localhost:3000/api/auth/staff-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${archivedAdminToken}` },
        body: JSON.stringify({}),
      })
    );
    expect(loginBlockedRes.status).toBe(403);

    // 7. Backup & Restore roundtrip
    const backupRes = await getBackupRoute(
      new NextRequest(`http://localhost:3000/api/super-admin/backup?festivalId=${createdFestId}`, {
        headers: { Authorization: `Bearer ${superToken}` },
      })
    );
    expect(backupRes.status).toBe(200);
    const backupPkg = await backupRes.json();

    const restoreRes = await restoreBackupRoute(
      new NextRequest('http://localhost:3000/api/super-admin/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superToken}` },
        body: JSON.stringify({
          festivalId: createdFestId,
          confirmFestivalId: createdFestId,
          backup: backupPkg,
        }),
      })
    );
    expect(restoreRes.status).toBe(200);

    // 8. Audit logs record actions
    const auditRes = await getAuditLogsRoute(
      new NextRequest('http://localhost:3000/api/super-admin/audit-logs?limit=20', {
        headers: { Authorization: `Bearer ${superToken}` },
      })
    );
    expect(auditRes.status).toBe(200);
    const auditJson = await auditRes.json();
    expect(auditJson.logs.length).toBeGreaterThan(0);

    // 9. Primary festival delete is strictly blocked
    const deletePrimaryRes = await deleteFestivalRoute(
      new NextRequest('http://localhost:3000/api/super-admin/festivals/default', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superToken}` },
        body: JSON.stringify({ confirmSlug: 'default' }),
      }),
      { params: Promise.resolve({ id: 'default' }) }
    );
    expect(deletePrimaryRes.status).toBe(403);

    // 10. Delete archived festival requires exact slug match
    const wrongSlugDel = await deleteFestivalRoute(
      new NextRequest(`http://localhost:3000/api/super-admin/festivals/${createdFestId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superToken}` },
        body: JSON.stringify({ confirmSlug: 'wrong-slug' }),
      }),
      { params: Promise.resolve({ id: createdFestId }) }
    );
    expect(wrongSlugDel.status).toBe(400);

    const validDel = await deleteFestivalRoute(
      new NextRequest(`http://localhost:3000/api/super-admin/festivals/${createdFestId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superToken}` },
        body: JSON.stringify({ confirmSlug: festSlug }),
      }),
      { params: Promise.resolve({ id: createdFestId }) }
    );
    expect(validDel.status).toBe(200);
    createdFestId = '';
  });
});
