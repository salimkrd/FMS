import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import {
  connectAuthEmulator,
  getAuth as getClientAuth,
  signInWithEmailAndPassword,
  signOut,
  type Auth as ClientAuth,
} from 'firebase/auth';
import {
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  getFirestore as getClientFirestore,
  setDoc,
  type Firestore as ClientFirestore,
} from 'firebase/firestore';
import { deleteApp as deleteClientApp, initializeApp as initClientApp, type FirebaseApp } from 'firebase/app';
import { NextRequest } from 'next/server';
import { validatePublicThemePatch } from '@/domain/platformConfig';
import { POST as postAdminThemeRoute } from '@/app/api/admin/theme/route';
import { POST as postTeamRegistrationsRoute } from '@/app/api/team/[id]/registrations/route';
import { DELETE as deleteRegistrationRoute, PATCH as patchRegistrationRoute } from '@/app/api/registrations/[id]/route';

describe('Festival Registration Lock (Admin + Team Manager + Rules + Isolation)', () => {
  const adminApp =
    getApps().find(app => app.name === 'fest-reg-lock-admin') ||
    initializeApp({ projectId: 'demo-sahithyolsav-2025' }, 'fest-reg-lock-admin');
  const db = getFirestore(adminApp);
  const adminAuth = getAdminAuth(adminApp);

  let clientApp: FirebaseApp;
  let clientAuth: ClientAuth;
  let clientDb: ClientFirestore;
  let adminToken = '';
  let team1Token = '';

  const suffix = Date.now().toString(36);
  const adminUid = `admin-lock-${suffix}`;
  const adminEmail = `admin.lock.${suffix}@test.local`;
  const adminPassword = 'AdminTestPassword123!';
  const tmUid = `tm-lock-${suffix}`;
  const tmEmail = `tm.lock.${suffix}@test.local`;
  const tmPassword = 'TeamTestPassword123!';

  const compId = `cmp-fest-reg-lock-${suffix}`;
  const catId = `cat-fest-reg-lock-${suffix}`;
  const team1Id = `team-fest-reg-lock-${suffix}`;
  const part1Id = `part-fest-reg-lock-1-${suffix}`;
  const part2Id = `part-fest-reg-lock-2-${suffix}`;
  const directRegId = `reg-fest-lock-direct-${suffix}`;

  const scopedFestId = `fest-reg-lock-iso-${suffix}`;
  const scopedCompId = `cmp-scoped-lock-${suffix}`;
  const scopedCatId = `cat-scoped-lock-${suffix}`;
  const scopedPartId = `part-scoped-lock-${suffix}`;

  let prevRootTheme: Record<string, unknown> | null = null;
  const createdRegistrationIds: string[] = [];

  beforeAll(async () => {
    await adminAuth.createUser({
      uid: adminUid,
      email: adminEmail,
      password: adminPassword,
      displayName: 'Test Lock Admin',
    });
    await adminAuth.setCustomUserClaims(adminUid, { role: 'ADMIN' });
    await db.collection('users').doc(adminUid).set({
      id: adminUid,
      email: adminEmail,
      name: 'Test Lock Admin',
      role: 'ADMIN',
      status: 'ACTIVE',
      disabled: false,
    });

    await adminAuth.createUser({
      uid: tmUid,
      email: tmEmail,
      password: tmPassword,
      displayName: 'Test Lock Team Manager',
    });
    await adminAuth.setCustomUserClaims(tmUid, { role: 'TEAM_MANAGER', teamId: team1Id });
    await db.collection('users').doc(tmUid).set({
      id: tmUid,
      email: tmEmail,
      name: 'Test Lock Team Manager',
      role: 'TEAM_MANAGER',
      teamId: team1Id,
      status: 'ACTIVE',
      disabled: false,
    });

    clientApp = initClientApp(
      {
        apiKey: 'demo-api-key',
        projectId: 'demo-sahithyolsav-2025',
        authDomain: 'demo-sahithyolsav-2025.firebaseapp.com',
      },
      `fest-reg-lock-client-${suffix}`
    );
    clientAuth = getClientAuth(clientApp);
    clientDb = getClientFirestore(clientApp);
    connectAuthEmulator(clientAuth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(clientDb, '127.0.0.1', 8080);

    const adminCred = await signInWithEmailAndPassword(clientAuth, adminEmail, adminPassword);
    adminToken = await adminCred.user.getIdToken();
    await signOut(clientAuth);

    const tm1Cred = await signInWithEmailAndPassword(clientAuth, tmEmail, tmPassword);
    team1Token = await tm1Cred.user.getIdToken();
    await signOut(clientAuth);

    const rootThemeSnap = await db.collection('settings').doc('publicTheme').get();
    prevRootTheme = rootThemeSnap.exists ? (rootThemeSnap.data() as Record<string, unknown>) : null;
    await db.collection('settings').doc('publicTheme').set({ registrationLocked: false }, { merge: true });

    await db.collection('teams').doc(team1Id).set({
      id: team1Id,
      code: 'TLK',
      name: 'Test Lock Team',
      status: 'ACTIVE',
    });

    await db.collection('categories').doc(catId).set({
      id: catId,
      name: 'Senior',
      code: 'SNR',
      status: 'ACTIVE',
    });

    await db.collection('competitions').doc(compId).set({
      id: compId,
      code: 'FLCK-01',
      name: 'Festival Lock Test Event',
      categoryId: catId,
      categoryName: 'Senior',
      type: 'SOLO',
      stageId: 'stg-1',
      stageName: 'Main Stage',
      maxEntriesPerTeam: 5,
      entriesCount: 0,
      status: 'SCHEDULED',
    });

    await db.collection('participants').doc(part1Id).set({
      id: part1Id,
      bib: '#951',
      name: 'Lock Test Contestant 1',
      teamId: team1Id,
      teamCode: 'TLK',
      teamName: 'Test Lock Team',
      categoryId: catId,
      categoryName: 'Senior',
      registeredEventIds: [],
    });

    await db.collection('participants').doc(part2Id).set({
      id: part2Id,
      bib: '#952',
      name: 'Lock Test Contestant 2',
      teamId: team1Id,
      teamCode: 'TLK',
      teamName: 'Test Lock Team',
      categoryId: catId,
      categoryName: 'Senior',
      registeredEventIds: [],
    });

    // Seed an isolated secondary festival to verify per-fest lock isolation.
    await db.collection('festivals').doc(scopedFestId).set({
      id: scopedFestId,
      slug: scopedFestId,
      name: 'Scoped Lock Fest',
      status: 'ACTIVE',
    });
    await db.collection(`festivals/${scopedFestId}/settings`).doc('publicTheme').set({
      festivalName: 'Scoped Lock Fest',
      institutionName: 'Test Inst',
      registrationLocked: true,
    });
    await db.collection(`festivals/${scopedFestId}/teams`).doc(team1Id).set({
      id: team1Id,
      code: 'TLK',
      name: 'Test Lock Team',
      status: 'ACTIVE',
    });
    await db.collection(`festivals/${scopedFestId}/categories`).doc(scopedCatId).set({
      id: scopedCatId,
      name: 'Senior',
      code: 'SNR',
      status: 'ACTIVE',
    });
    await db.collection(`festivals/${scopedFestId}/competitions`).doc(scopedCompId).set({
      id: scopedCompId,
      code: 'SLCK-01',
      name: 'Scoped Lock Event',
      categoryId: scopedCatId,
      categoryName: 'Senior',
      type: 'SOLO',
      maxEntriesPerTeam: 3,
      entriesCount: 0,
      status: 'SCHEDULED',
    });
    await db.collection(`festivals/${scopedFestId}/participants`).doc(scopedPartId).set({
      id: scopedPartId,
      bib: '#701',
      name: 'Scoped Contestant',
      teamId: team1Id,
      teamCode: 'TLK',
      teamName: 'Test Lock Team',
      categoryId: scopedCatId,
      categoryName: 'Senior',
      registeredEventIds: [],
    });
  });

  afterAll(async () => {
    if (prevRootTheme) {
      await db.collection('settings').doc('publicTheme').set(prevRootTheme);
    } else {
      await db.collection('settings').doc('publicTheme').set({ registrationLocked: false }, { merge: true });
    }
    await Promise.all([
      ...createdRegistrationIds.map(id => db.collection('registrations').doc(id).delete().catch(() => {})),
      db.collection('registrations').doc(directRegId).delete().catch(() => {}),
      db.collection('competitions').doc(compId).delete().catch(() => {}),
      db.collection('categories').doc(catId).delete().catch(() => {}),
      db.collection('teams').doc(team1Id).delete().catch(() => {}),
      db.collection('participants').doc(part1Id).delete().catch(() => {}),
      db.collection('participants').doc(part2Id).delete().catch(() => {}),
      db.collection('users').doc(adminUid).delete().catch(() => {}),
      db.collection('users').doc(tmUid).delete().catch(() => {}),
      adminAuth.deleteUser(adminUid).catch(() => {}),
      adminAuth.deleteUser(tmUid).catch(() => {}),
      db.collection(`festivals/${scopedFestId}/settings`).doc('publicTheme').delete().catch(() => {}),
      db.collection(`festivals/${scopedFestId}/teams`).doc(team1Id).delete().catch(() => {}),
      db.collection(`festivals/${scopedFestId}/categories`).doc(scopedCatId).delete().catch(() => {}),
      db.collection(`festivals/${scopedFestId}/competitions`).doc(scopedCompId).delete().catch(() => {}),
      db.collection(`festivals/${scopedFestId}/participants`).doc(scopedPartId).delete().catch(() => {}),
      db.collection('festivals').doc(scopedFestId).delete().catch(() => {}),
    ]);
    await signOut(clientAuth).catch(() => {});
    if (clientApp) await deleteClientApp(clientApp).catch(() => {});
  });

  it('validates registrationLocked in public theme patches', () => {
    expect(validatePublicThemePatch({ registrationLocked: true }).registrationLocked).toBe(true);
    expect(validatePublicThemePatch({ registrationLocked: false }).registrationLocked).toBe(false);
  });

  it('allows only Admins to toggle registrationLocked and blocks Team Managers from toggling it', async () => {
    const teamAttempt = new NextRequest('http://localhost:3000/api/admin/theme', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${team1Token}`,
      },
      body: JSON.stringify({ registrationLocked: true }),
    });
    const teamRes = await postAdminThemeRoute(teamAttempt);
    expect(teamRes.status).toBe(403);

    const adminToggleOn = new NextRequest('http://localhost:3000/api/admin/theme', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ registrationLocked: true }),
    });
    const adminRes = await postAdminThemeRoute(adminToggleOn);
    expect(adminRes.status).toBe(200);
    const json = (await adminRes.json()) as { success: boolean; patch: { registrationLocked?: boolean } };
    expect(json.success).toBe(true);
    expect(json.patch.registrationLocked).toBe(true);
  });

  it('blocks BOTH Team Managers and Admins from creating, modifying, or deleting registrations when locked (API + Firestore Rules)', async () => {
    await db.collection('settings').doc('publicTheme').set({ registrationLocked: true }, { merge: true });

    await db.collection('registrations').doc(directRegId).set({
      id: directRegId,
      code: 'REG-9991',
      participantId: part2Id,
      participantName: 'Lock Test Contestant 2',
      teamId: team1Id,
      teamCode: 'TLK',
      teamName: 'Test Lock Team',
      categoryId: catId,
      categoryName: 'Senior',
      competitionId: compId,
      competitionName: 'Festival Lock Test Event',
      type: 'SOLO',
      chestNumber: '#952',
      status: 'APPROVED',
    });

    // 1. API: Team Manager cannot add registration
    const tmCreateReq = new NextRequest(`http://localhost:3000/api/team/${team1Id}/registrations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${team1Token}`,
      },
      body: JSON.stringify({ competitionId: compId, participantIds: [part1Id] }),
    });
    const tmCreateRes = await postTeamRegistrationsRoute(tmCreateReq, { params: Promise.resolve({ id: team1Id }) });
    expect(tmCreateRes.status).toBe(403);
    const tmCreateJson = (await tmCreateRes.json()) as { error: string };
    expect(tmCreateJson.error).toMatch(/registration.*locked/i);

    // 2. API: Admin also cannot add registration while locked
    const adminCreateReq = new NextRequest(`http://localhost:3000/api/team/${team1Id}/registrations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ competitionId: compId, participantIds: [part1Id] }),
    });
    const adminCreateRes = await postTeamRegistrationsRoute(adminCreateReq, { params: Promise.resolve({ id: team1Id }) });
    expect(adminCreateRes.status).toBe(403);
    const adminCreateJson = (await adminCreateRes.json()) as { error: string };
    expect(adminCreateJson.error).toMatch(/registration.*locked/i);

    // 3. API: Neither Team Manager nor Admin can delete or patch status while locked
    const tmDeleteReq = new NextRequest(`http://localhost:3000/api/registrations/${directRegId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${team1Token}` },
    });
    expect((await deleteRegistrationRoute(tmDeleteReq, { params: Promise.resolve({ id: directRegId }) })).status).toBe(403);

    const adminDeleteReq = new NextRequest(`http://localhost:3000/api/registrations/${directRegId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect((await deleteRegistrationRoute(adminDeleteReq, { params: Promise.resolve({ id: directRegId }) })).status).toBe(403);

    const adminPatchReq = new NextRequest(`http://localhost:3000/api/registrations/${directRegId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status: 'PENDING' }),
    });
    expect((await patchRegistrationRoute(adminPatchReq, { params: Promise.resolve({ id: directRegId }) })).status).toBe(403);

    // 4. Firestore Client SDK Rules: direct create & delete rejected for both Team Manager and Admin
    await signInWithEmailAndPassword(clientAuth, tmEmail, tmPassword);
    await expect(
      setDoc(doc(clientDb, 'registrations', 'reg-rules-tm-locked'), {
        id: 'reg-rules-tm-locked',
        teamId: team1Id,
        competitionId: compId,
        status: 'APPROVED',
      })
    ).rejects.toThrow();
    await expect(deleteDoc(doc(clientDb, 'registrations', directRegId))).rejects.toThrow();
    await signOut(clientAuth);

    await signInWithEmailAndPassword(clientAuth, adminEmail, adminPassword);
    await expect(
      setDoc(doc(clientDb, 'registrations', 'reg-rules-admin-locked'), {
        id: 'reg-rules-admin-locked',
        teamId: team1Id,
        competitionId: compId,
        status: 'APPROVED',
      })
    ).rejects.toThrow();
    await expect(deleteDoc(doc(clientDb, 'registrations', directRegId))).rejects.toThrow();
    await signOut(clientAuth);
  });

  it('allows BOTH Team Managers and Admins to add and delete registrations again once unlocked, while keeping other locked festivals isolated', async () => {
    const unlockReq = new NextRequest('http://localhost:3000/api/admin/theme', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ registrationLocked: false }),
    });
    expect((await postAdminThemeRoute(unlockReq)).status).toBe(200);

    // Deleting the previously seeded registration succeeds once unlocked
    const deleteDirectReq = new NextRequest(`http://localhost:3000/api/registrations/${directRegId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect((await deleteRegistrationRoute(deleteDirectReq, { params: Promise.resolve({ id: directRegId }) })).status).toBe(200);

    const tmCreateReq = new NextRequest(`http://localhost:3000/api/team/${team1Id}/registrations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${team1Token}`,
      },
      body: JSON.stringify({ competitionId: compId, participantIds: [part1Id] }),
    });
    const tmCreateRes = await postTeamRegistrationsRoute(tmCreateReq, { params: Promise.resolve({ id: team1Id }) });
    expect(tmCreateRes.status).toBe(201);
    const tmPayload = (await tmCreateRes.json()) as { registration: { id: string } };
    createdRegistrationIds.push(tmPayload.registration.id);

    const adminCreateReq = new NextRequest(`http://localhost:3000/api/team/${team1Id}/registrations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ competitionId: compId, participantIds: [part2Id] }),
    });
    const adminCreateRes = await postTeamRegistrationsRoute(adminCreateReq, { params: Promise.resolve({ id: team1Id }) });
    expect(adminCreateRes.status).toBe(201);
    const adminPayload = (await adminCreateRes.json()) as { registration: { id: string } };
    createdRegistrationIds.push(adminPayload.registration.id);

    const deleteTmRegReq = new NextRequest(`http://localhost:3000/api/registrations/${tmPayload.registration.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${team1Token}` },
    });
    expect((await deleteRegistrationRoute(deleteTmRegReq, { params: Promise.resolve({ id: tmPayload.registration.id }) })).status).toBe(200);

    const scopedLockedReq = new NextRequest(`http://localhost:3000/api/team/${team1Id}/registrations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-festival-id': scopedFestId,
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ competitionId: scopedCompId, participantIds: [scopedPartId] }),
    });
    const scopedLockedRes = await postTeamRegistrationsRoute(scopedLockedReq, { params: Promise.resolve({ id: team1Id }) });
    expect(scopedLockedRes.status).toBe(403);
  });
});
