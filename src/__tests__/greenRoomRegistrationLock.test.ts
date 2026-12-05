import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import {
  connectAuthEmulator,
  getAuth as getClientAuth,
  signInWithEmailAndPassword,
  signOut,
  type Auth as ClientAuth
} from 'firebase/auth';
import { deleteApp as deleteClientApp, initializeApp as initClientApp, type FirebaseApp } from 'firebase/app';
import { NextRequest } from 'next/server';
import { RegistrationService } from '@/services/registrationService';
import { GreenRoomService } from '@/services/greenRoomService';
import { DELETE as deleteRegistrationRoute, PATCH as patchRegistrationRoute } from '@/app/api/registrations/[id]/route';
import { GET as getLockedRegistrationsRoute } from '@/app/api/registrations/locked/route';

describe('Green Room <-> Registration Deletion Lock & Orphan Isolation', () => {
  const adminApp = getApps().find(app => app.name === 'gr-reg-lock-admin') ||
    initializeApp({ projectId: 'demo-sahithyolsav-2025' }, 'gr-reg-lock-admin');
  const db = getFirestore(adminApp);

  let clientApp: FirebaseApp;
  let clientAuth: ClientAuth;
  let adminToken = '';
  let team1Token = '';

  const compId = 'cmp-reg-lock-test';
  const catId = 'cat-senior';
  const team1Id = 'team-1';
  const part1Id = 'part-reg-lock-1';
  const part2Id = 'part-reg-lock-2';
  const regActiveId = 'reg-reg-lock-active';
  const regUncheckedId = 'reg-reg-lock-unchecked';
  const regOrphanId = 'reg-reg-lock-orphan';
  const createdIds = [
    ['competitions', compId],
    ['participants', part1Id],
    ['participants', part2Id],
    ['registrations', regActiveId],
    ['registrations', regUncheckedId],
    ['greenRoomAssignments', `${compId}_${regActiveId}`],
    ['greenRoomAssignments', `${compId}_${regOrphanId}`],
    ['greenRoomCounters', compId],
    ['competitionMarkingLocks', compId]
  ] as const;

  beforeAll(async () => {
    clientApp = initClientApp(
      {
        apiKey: 'demo-api-key',
        projectId: 'demo-sahithyolsav-2025',
        authDomain: 'demo-sahithyolsav-2025.firebaseapp.com'
      },
      `gr-reg-lock-client-${Date.now()}`
    );
    clientAuth = getClientAuth(clientApp);
    connectAuthEmulator(clientAuth, 'http://127.0.0.1:9099', { disableWarnings: true });

    const adminCred = await signInWithEmailAndPassword(clientAuth, 'admin@sahithyolsav.com', 'AdminPassword123!');
    adminToken = await adminCred.user.getIdToken();
    await signOut(clientAuth);

    const tm1Cred = await signInWithEmailAndPassword(clientAuth, 'manager.shamama@sahithyolsav.com', 'TeamPassword123!');
    team1Token = await tm1Cred.user.getIdToken();
    await signOut(clientAuth);

    await Promise.all(createdIds.map(([col, id]) => db.collection(col).doc(id).delete().catch(() => {})));

    await db.collection('competitions').doc(compId).set({
      id: compId,
      code: 'LOCK-01',
      name: 'Lock Verification Event',
      categoryId: catId,
      categoryName: 'Senior',
      type: 'SOLO',
      stageId: 'stg-1',
      stageName: 'Main Stage',
      maxEntriesPerTeam: 3,
      entriesCount: 2,
      status: 'SCHEDULED'
    });

    await db.collection('participants').doc(part1Id).set({
      id: part1Id,
      bib: '#901',
      name: 'Checked In Contestant',
      teamId: team1Id,
      teamCode: 'SHA',
      teamName: 'Al-Shamama',
      categoryId: catId,
      categoryName: 'Senior',
      registeredEventIds: [compId]
    });

    await db.collection('participants').doc(part2Id).set({
      id: part2Id,
      bib: '#902',
      name: 'Unchecked Contestant',
      teamId: team1Id,
      teamCode: 'SHA',
      teamName: 'Al-Shamama',
      categoryId: catId,
      categoryName: 'Senior',
      registeredEventIds: [compId]
    });

    await db.collection('registrations').doc(regActiveId).set({
      id: regActiveId,
      code: 'REG-9901',
      participantId: part1Id,
      participantName: 'Checked In Contestant',
      teamId: team1Id,
      teamCode: 'SHA',
      teamName: 'Al-Shamama',
      categoryId: catId,
      categoryName: 'Senior',
      competitionId: compId,
      competitionName: 'Lock Verification Event',
      type: 'SOLO',
      chestNumber: '#901',
      status: 'APPROVED'
    });

    await db.collection('registrations').doc(regUncheckedId).set({
      id: regUncheckedId,
      code: 'REG-9902',
      participantId: part2Id,
      participantName: 'Unchecked Contestant',
      teamId: team1Id,
      teamCode: 'SHA',
      teamName: 'Al-Shamama',
      categoryId: catId,
      categoryName: 'Senior',
      competitionId: compId,
      competitionName: 'Lock Verification Event',
      type: 'SOLO',
      chestNumber: '#902',
      status: 'APPROVED'
    });

    // Legacy orphaned assignment whose registration was deleted prior to lock enforcement
    await db.collection('greenRoomAssignments').doc(`${compId}_${regOrphanId}`).set({
      id: `${compId}_${regOrphanId}`,
      competitionId: compId,
      competitionCode: 'LOCK-01',
      competitionName: 'Lock Verification Event',
      categoryId: catId,
      categoryName: 'Senior',
      stageId: 'stg-1',
      stageName: 'Main Stage',
      registrationId: regOrphanId,
      registrationCode: 'REG-9900',
      participantId: 'part-deleted-900',
      participantName: 'Previously Deleted Contestant',
      participantNameSnapshot: 'Previously Deleted Contestant',
      teamId: team1Id,
      teamCode: 'SHA',
      teamName: 'Al-Shamama',
      chestNumber: '#900',
      type: 'SOLO',
      codeLetter: 'B',
      codeIndex: 1,
      status: 'CHECKED_IN',
      checkedInAt: new Date().toISOString(),
      checkedInBy: 'admin',
      checkedInByRole: 'ADMIN',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
  });

  afterAll(async () => {
    await Promise.all(createdIds.map(([col, id]) => db.collection(col).doc(id).delete().catch(() => {})));
    if (clientApp) await deleteClientApp(clientApp).catch(() => {});
  });

  it('hides previously deleted registrations from Green Room roster and prunes unreferenced orphans during check-in', async () => {
    const initialRoster = await GreenRoomService.getCompetitionRoster(compId, adminToken);
    expect(initialRoster.some(item => item.registrationId === regOrphanId)).toBe(false);

    const checkIn = await GreenRoomService.checkInContestant({
      competitionId: compId,
      participantIdentifier: regActiveId,
      checkInMethod: 'MANUAL_LOOKUP',
      operatorIdToken: adminToken
    });

    expect(checkIn.success).toBe(true);
    expect(checkIn.assignment.registrationId).toBe(regActiveId);

    const orphanDoc = await db.collection('greenRoomAssignments').doc(`${compId}_${regOrphanId}`).get();
    expect(orphanDoc.exists).toBe(false);

    const updatedRoster = await GreenRoomService.getCompetitionRoster(compId, adminToken);
    expect(updatedRoster.map(item => item.registrationId)).toEqual([regActiveId]);
  });

  it('blocks deleting or downgrading a registration already assigned in Green Room while exposing locked IDs safely', async () => {
    const lockedReq = new NextRequest('http://localhost:3000/api/registrations/locked', {
      headers: { Authorization: `Bearer ${team1Token}` }
    });
    const lockedRes = await getLockedRegistrationsRoute(lockedReq);
    expect(lockedRes.status).toBe(200);
    const lockedJson = (await lockedRes.json()) as { lockedRegistrationIds: string[] };
    expect(lockedJson.lockedRegistrationIds).toContain(regActiveId);

    const deleteAdminReq = new NextRequest(`http://localhost:3000/api/registrations/${regActiveId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const deleteAdminRes = await deleteRegistrationRoute(deleteAdminReq, { params: Promise.resolve({ id: regActiveId }) });
    expect(deleteAdminRes.status).toBe(400);
    const deleteAdminJson = (await deleteAdminRes.json()) as { error: string };
    expect(deleteAdminJson.error).toMatch(/already assigned in the Green Room/i);

    await expect(RegistrationService.deleteRegistration(team1Token, regActiveId)).rejects.toThrow(
      /already assigned in the Green Room/i
    );

    const patchReq = new NextRequest(`http://localhost:3000/api/registrations/${regActiveId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ status: 'REJECTED' })
    });
    const patchRes = await patchRegistrationRoute(patchReq, { params: Promise.resolve({ id: regActiveId }) });
    expect(patchRes.status).toBe(400);

    const preservedReg = await db.collection('registrations').doc(regActiveId).get();
    expect(preservedReg.exists).toBe(true);
    expect(preservedReg.data()?.status).toBe('APPROVED');
  });

  it('still allows deleting a registration that has NOT been checked into the Green Room', async () => {
    const deleteReq = new NextRequest(`http://localhost:3000/api/registrations/${regUncheckedId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${team1Token}` }
    });
    const deleteRes = await deleteRegistrationRoute(deleteReq, { params: Promise.resolve({ id: regUncheckedId }) });
    expect(deleteRes.status).toBe(200);

    const deletedSnap = await db.collection('registrations').doc(regUncheckedId).get();
    expect(deletedSnap.exists).toBe(false);

    const compSnap = await db.collection('competitions').doc(compId).get();
    expect(compSnap.data()?.entriesCount).toBe(1);
  });
});
