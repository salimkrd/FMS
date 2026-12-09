import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { deleteApp as deleteClientApp, initializeApp as initClientApp, type FirebaseApp } from 'firebase/app';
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
  updateDoc,
  type Firestore as ClientFirestore,
} from 'firebase/firestore';

describe('Root and Scoped Stage Firestore Rules', () => {
  const adminApp =
    getApps().find(app => app.name === 'stage-perms-admin') ||
    initializeApp({ projectId: 'demo-sahithyolsav-2025' }, 'stage-perms-admin');
  const db = getFirestore(adminApp);
  const adminAuth = getAdminAuth(adminApp);

  let clientApp: FirebaseApp;
  let clientAuth: ClientAuth;
  let clientDb: ClientFirestore;

  const ts = Date.now().toString(36);
  const pass = 'StagePermsTest123!';
  const superUid = `super-stg-${ts}`;
  const superEmail = `super.stg.${ts}@test.local`;
  const rootAdminUid = `admin-stg-${ts}`;
  const rootAdminEmail = `admin.stg.${ts}@test.local`;
  const scopedAdminUid = `scoped-stg-${ts}`;
  const scopedAdminEmail = `scoped.stg.${ts}@test.local`;
  const scopedFestId = `fest-stg-${ts}`;

  const createdRootStageIds: string[] = [];

  beforeAll(async () => {
    await adminAuth.createUser({ uid: superUid, email: superEmail, password: pass, displayName: 'Super Stage Admin' });
    await adminAuth.setCustomUserClaims(superUid, { role: 'SUPER_ADMIN' });
    await db.collection('users').doc(superUid).set({
      id: superUid,
      email: superEmail,
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
      disabled: false,
    });

    await adminAuth.createUser({ uid: rootAdminUid, email: rootAdminEmail, password: pass, displayName: 'Root Stage Admin' });
    await adminAuth.setCustomUserClaims(rootAdminUid, { role: 'ADMIN' });
    await db.collection('users').doc(rootAdminUid).set({
      id: rootAdminUid,
      email: rootAdminEmail,
      role: 'ADMIN',
      status: 'ACTIVE',
      disabled: false,
    });

    await adminAuth.createUser({ uid: scopedAdminUid, email: scopedAdminEmail, password: pass, displayName: 'Scoped Stage Admin' });
    await adminAuth.setCustomUserClaims(scopedAdminUid, { role: 'ADMIN', festivalId: scopedFestId });
    await db.collection('users').doc(scopedAdminUid).set({
      id: scopedAdminUid,
      email: scopedAdminEmail,
      role: 'ADMIN',
      festivalId: scopedFestId,
      status: 'ACTIVE',
      disabled: false,
    });

    clientApp = initClientApp(
      {
        apiKey: 'demo-api-key',
        projectId: 'demo-sahithyolsav-2025',
        authDomain: 'demo-sahithyolsav-2025.firebaseapp.com',
      },
      `stage-perms-client-${ts}`
    );
    clientAuth = getClientAuth(clientApp);
    clientDb = getClientFirestore(clientApp);
    connectAuthEmulator(clientAuth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(clientDb, '127.0.0.1', 8080);
  });

  afterAll(async () => {
    await signOut(clientAuth).catch(() => {});
    await deleteClientApp(clientApp).catch(() => {});
    for (const id of createdRootStageIds) {
      await db.collection('stages').doc(id).delete().catch(() => {});
    }
    await db.collection(`festivals/${scopedFestId}/stages`).doc('stg-scoped-1').delete().catch(() => {});
    await db.collection(`festivals/${scopedFestId}/stages`).doc('stg-scoped-super').delete().catch(() => {});
    for (const uid of [superUid, rootAdminUid, scopedAdminUid]) {
      await db.collection('users').doc(uid).delete().catch(() => {});
      await adminAuth.deleteUser(uid).catch(() => {});
    }
  });

  it('allows SUPER_ADMIN and root ADMIN to create/update stages on root festival while isolating scoped admins', async () => {
    // 1. SUPER_ADMIN can create & update root stages
    await signInWithEmailAndPassword(clientAuth, superEmail, pass);
    const superStageId = `stg-super-${ts}`;
    createdRootStageIds.push(superStageId);
    await expect(
      setDoc(doc(clientDb, 'stages', superStageId), {
        id: superStageId,
        name: 'Main Stage',
        code: 'STG-01',
        venue: 'In Ground',
        capacity: 500,
        audioVisualStatus: 'OPERATIONAL',
      })
    ).resolves.toBeUndefined();
    await expect(
      updateDoc(doc(clientDb, 'stages', superStageId), { venue: 'Main Lawn' })
    ).resolves.toBeUndefined();
    await expect(
      setDoc(doc(clientDb, `festivals/${scopedFestId}/stages/stg-scoped-super`), {
        id: 'stg-scoped-super',
        name: 'Scoped Super Stage',
        code: 'STG-99',
        venue: 'Hall',
        capacity: 300,
      })
    ).resolves.toBeUndefined();
    await signOut(clientAuth);

    // 2. Root ADMIN can create & delete root stages
    await signInWithEmailAndPassword(clientAuth, rootAdminEmail, pass);
    const rootStageId = `stg-root-${ts}`;
    createdRootStageIds.push(rootStageId);
    await expect(
      setDoc(doc(clientDb, 'stages', rootStageId), {
        id: rootStageId,
        name: 'Root Stage',
        code: 'STG-02',
        venue: 'Auditorium',
        capacity: 400,
      })
    ).resolves.toBeUndefined();
    await expect(deleteDoc(doc(clientDb, 'stages', rootStageId))).resolves.toBeUndefined();
    await signOut(clientAuth);

    // 3. Scoped festival ADMIN can manage their own festival stages, NOT root stages
    await signInWithEmailAndPassword(clientAuth, scopedAdminEmail, pass);
    await expect(
      setDoc(doc(clientDb, `festivals/${scopedFestId}/stages/stg-scoped-1`), {
        id: 'stg-scoped-1',
        name: 'Scoped Stage',
        code: 'STG-03',
        venue: 'Pavilion',
        capacity: 250,
      })
    ).resolves.toBeUndefined();
    await expect(
      setDoc(doc(clientDb, 'stages', `stg-evil-${ts}`), {
        id: `stg-evil-${ts}`,
        name: 'Unauthorized Root Stage',
        code: 'STG-98',
        venue: 'Root',
        capacity: 100,
      })
    ).rejects.toThrow(/PERMISSION_DENIED|insufficient permissions/i);
    await signOut(clientAuth);
  });
});
