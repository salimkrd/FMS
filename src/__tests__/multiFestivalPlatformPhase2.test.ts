/**
 * Phase 2 Verification Suite: Multi-Festival Provisioning, Scoped Auth & Cross-Client Isolation.
 *
 * Runs strictly against Local Firebase Emulator Suite (demo-sahithyolsav-2025).
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { initializeApp, deleteApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  connectAuthEmulator,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
} from 'firebase/auth';
import {
  getFirestore,
  connectFirestoreEmulator,
  doc,
  getDoc,
  setDoc,
  type Firestore,
} from 'firebase/firestore';
import {
  getStorage,
  connectStorageEmulator,
  ref,
  uploadBytes,
  type FirebaseStorage,
} from 'firebase/storage';
import { getAdminAuth, getAdminDb } from '@/lib/firebase/admin';
import { FestivalService } from '@/services/festivalService';
import { UnifiedAuthService } from '@/services/unifiedAuthService';
import { AuthService } from '@/services/authService';

describe('Phase 2: Multi-Festival Platform Provisioning & Cross-Client Isolation', () => {
  let clientApp: FirebaseApp;
  let clientAuth: Auth;
  let clientDb: Firestore;
  let clientStorage: FirebaseStorage;

  const ts = Date.now();
  const superEmail = `super.phase2.${ts}@platform.test`;
  const superPassword = 'SuperPassword123!';
  const slug2018 = `p2-2018-${ts}`;
  const slug2019 = `p2-2019-${ts}`;
  const admin2018Email = `admin2018.${ts}@platform.test`;
  const admin2019Email = `admin2019.${ts}@platform.test`;
  const tm2018Email = `tm2018.${ts}@platform.test`;
  const password = 'FestPassword123!';

  let superUid = '';
  let superIdToken = '';
  let fest2018Id = '';
  let fest2019Id = '';
  let admin2018Uid = '';
  let admin2019Uid = '';
  let tm2018Uid = '';

  const dummyJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);

  beforeAll(async () => {
    clientApp = initializeApp(
      {
        apiKey: 'demo-api-key',
        projectId: 'demo-sahithyolsav-2025',
        authDomain: 'demo-sahithyolsav-2025.firebaseapp.com',
        storageBucket: 'demo-sahithyolsav-2025.appspot.com',
      },
      `phase2-multi-fest-${ts}`
    );

    clientAuth = getAuth(clientApp);
    clientDb = getFirestore(clientApp);
    clientStorage = getStorage(clientApp);

    connectAuthEmulator(clientAuth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(clientDb, '127.0.0.1', 8080);
    connectStorageEmulator(clientStorage, '127.0.0.1', 9199);

    const adminAuth = getAdminAuth()!;
    const adminDb = getAdminDb()!;

    const superUser = await adminAuth.createUser({
      email: superEmail,
      password: superPassword,
      displayName: 'Platform Super Admin',
    });
    superUid = superUser.uid;
    await adminAuth.setCustomUserClaims(superUid, { role: 'SUPER_ADMIN' });
    await adminDb.collection('users').doc(superUid).set({
      id: superUid,
      email: superEmail,
      displayName: 'Platform Super Admin',
      role: 'SUPER_ADMIN',
      isChiefAdmin: true,
      status: 'ACTIVE',
      disabled: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const cred = await signInWithEmailAndPassword(clientAuth, superEmail, superPassword);
    superIdToken = await cred.user.getIdToken(true);
    await signOut(clientAuth);
  });

  afterAll(async () => {
    const adminAuth = getAdminAuth();
    const adminDb = getAdminDb();

    if (adminAuth) {
      for (const uid of [superUid, admin2018Uid, admin2019Uid, tm2018Uid].filter(Boolean)) {
        await adminAuth.deleteUser(uid).catch(() => {});
      }
    }
    if (adminDb) {
      for (const uid of [superUid, admin2018Uid, admin2019Uid, tm2018Uid].filter(Boolean)) {
        await adminDb.collection('users').doc(uid).delete().catch(() => {});
      }
      for (const s of [slug2018, slug2019]) {
        await adminDb.collection('festivalSlugs').doc(s).delete().catch(() => {});
      }
      for (const fId of [fest2018Id, fest2019Id].filter(Boolean)) {
        const subcollections = [
          'users',
          'categories',
          'teams',
          'settings',
          'scoringProfiles',
        ];
        for (const sub of subcollections) {
          const snap = await adminDb.collection(`festivals/${fId}/${sub}`).get().catch(() => null);
          if (snap) {
            for (const d of snap.docs) {
              if (sub === 'teams') {
                await adminDb.doc(`festivals/${fId}/teams/${d.id}/private/managerInfo`).delete().catch(() => {});
              }
              await d.ref.delete().catch(() => {});
            }
          }
        }
        await adminDb.collection('festivals').doc(fId).delete().catch(() => {});
      }
    }
    await signOut(clientAuth).catch(() => {});
    await deleteApp(clientApp).catch(() => {});
  });

  it('1. Super Admin provisions two isolated festivals (2018 & 2019) with dedicated Festival Admins', async () => {
    const res2018 = await FestivalService.createFestival(superIdToken, {
      slug: slug2018,
      name: 'Fest 2018',
      year: '2018',
      institutionName: 'Client Alpha',
      defaultLocale: 'ml',
      scoringPreset: 'sahithyolsav-v1',
      adminAccount: {
        email: admin2018Email,
        password,
        displayName: 'Admin 2018',
      },
    });
    fest2018Id = res2018.festival.id;
    admin2018Uid = res2018.admin!.uid;

    const res2019 = await FestivalService.createFestival(superIdToken, {
      slug: slug2019,
      name: 'Fest 2019',
      year: '2019',
      institutionName: 'Client Beta',
      defaultLocale: 'ar',
      scoringPreset: 'custom-blank',
      adminAccount: {
        email: admin2019Email,
        password,
        displayName: 'Admin 2019',
      },
    });
    fest2019Id = res2019.festival.id;
    admin2019Uid = res2019.admin!.uid;

    expect(res2018.festival.slug).toBe(slug2018);
    expect(res2019.festival.slug).toBe(slug2019);

    // Duplicate and reserved slugs must be rejected
    await expect(
      FestivalService.createFestival(superIdToken, {
        slug: slug2019,
        name: 'Duplicate',
        year: '2019',
      })
    ).rejects.toThrow(/already taken/i);

    await expect(
      FestivalService.createFestival(superIdToken, {
        slug: 'super-admin',
        name: 'Reserved',
        year: '2026',
      })
    ).rejects.toThrow(/reserved route/i);
  });

  it('2. UnifiedAuthService routes Super Admin, Festival Admins, and Team Managers to exact /{slug} portals', async () => {
    // Super Admin -> /super-admin (or /{slug}/admin when scoped login)
    const superAuth = await UnifiedAuthService.verifyStaffLogin(superIdToken);
    expect(superAuth.status).toBe('SUCCESS');
    if (superAuth.status === 'SUCCESS') {
      expect(superAuth.role).toBe('SUPER_ADMIN');
      expect(superAuth.redirectUrl).toBe('/super-admin');
    }
    const superTo2019 = await UnifiedAuthService.verifyStaffLogin(superIdToken, {
      expectedFestivalSlug: slug2019,
    });
    expect(superTo2019.status).toBe('SUCCESS');
    if (superTo2019.status === 'SUCCESS') {
      expect(superTo2019.redirectUrl).toBe(`/${slug2019}/admin`);
    }

    // 2018 Admin -> /{slug2018}/admin, blocked from super-admin & 2019 login
    const cred2018 = await signInWithEmailAndPassword(clientAuth, admin2018Email, password);
    const token2018 = await cred2018.user.getIdToken(true);
    await signOut(clientAuth);

    const login2018 = await UnifiedAuthService.verifyStaffLogin(token2018);
    expect(login2018.status).toBe('SUCCESS');
    if (login2018.status === 'SUCCESS') {
      expect(login2018.role).toBe('ADMIN');
      expect(login2018.redirectUrl).toBe(`/${slug2018}/admin`);
      expect(login2018.festivalId).toBe(fest2018Id);
    }

    await expect(AuthService.assertSuperAdmin(token2018)).rejects.toThrow(/SUPER_ADMIN/i);
    await expect(AuthService.assertFestivalAdmin(token2018, fest2019Id)).rejects.toThrow(/Cross-festival/i);
    await expect(
      UnifiedAuthService.verifyStaffLogin(token2018, { expectedFestivalSlug: slug2019 })
    ).rejects.toThrow(/not authorized for festival/i);

    // Seed Team & Team Manager in 2018 and verify /{slug2018}/team routing
    const adminAuth = getAdminAuth()!;
    const adminDb = getAdminDb()!;
    const teamId = 'team-alpha-2018';
    await adminDb.doc(`festivals/${fest2018Id}/teams/${teamId}`).set({
      id: teamId,
      name: 'Alpha 2018',
      code: 'ALP',
      color: '#2563EB',
      zone: 'North',
      status: 'ACTIVE',
      createdAt: new Date().toISOString(),
    });
    const tmUser = await adminAuth.createUser({
      email: tm2018Email,
      password,
      displayName: 'TM 2018',
    });
    tm2018Uid = tmUser.uid;
    await adminAuth.setCustomUserClaims(tm2018Uid, {
      role: 'TEAM_MANAGER',
      festivalId: fest2018Id,
      festivalSlug: slug2018,
      teamId,
    });
    await adminDb.collection('users').doc(tm2018Uid).set({
      id: tm2018Uid,
      email: tm2018Email,
      displayName: 'TM 2018',
      role: 'TEAM_MANAGER',
      festivalId: fest2018Id,
      festivalSlug: slug2018,
      teamId,
      status: 'ACTIVE',
      disabled: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    await adminDb.doc(`festivals/${fest2018Id}/teams/${teamId}/private/managerInfo`).set({
      teamId,
      managerUid: tm2018Uid,
      managerEmail: tm2018Email,
      managerName: 'TM 2018',
      portalAccess: true,
      provisioningStatus: 'PROVISIONED',
      invitationStatus: 'ACTIVATED',
    });

    const tmCred = await signInWithEmailAndPassword(clientAuth, tm2018Email, password);
    const tmToken = await tmCred.user.getIdToken(true);
    await signOut(clientAuth);

    const tmLogin = await UnifiedAuthService.verifyStaffLogin(tmToken);
    expect(tmLogin.status).toBe('SUCCESS');
    if (tmLogin.status === 'SUCCESS') {
      expect(tmLogin.role).toBe('TEAM_MANAGER');
      expect(tmLogin.redirectUrl).toBe(`/${slug2018}/team`);
      expect(tmLogin.team?.id).toBe(teamId);
    }
  });

  it('3. Firestore & Storage rules isolate 2018 Admin from 2019 while allowing Super Admin control of both', async () => {
    // Sign in as 2018 Admin: allowed in 2018, denied in 2019
    await signInWithEmailAndPassword(clientAuth, admin2018Email, password);

    await setDoc(doc(clientDb, `festivals/${fest2018Id}/categories/cat-1`), {
      id: 'cat-1',
      name: 'Senior',
      code: 'SR',
      status: 'ACTIVE',
    });
    const catSnap2018 = await getDoc(doc(clientDb, `festivals/${fest2018Id}/categories/cat-1`));
    expect(catSnap2018.exists()).toBe(true);

    await expect(
      setDoc(doc(clientDb, `festivals/${fest2019Id}/categories/cat-evil`), {
        id: 'cat-evil',
        name: 'Tamper',
        code: 'BAD',
        status: 'ACTIVE',
      })
    ).rejects.toThrow(/PERMISSION_DENIED|insufficient permissions/i);

    await expect(
      getDoc(doc(clientDb, `festivals/${fest2019Id}/settings/festivalProfile`))
    ).rejects.toThrow(/permission-denied|false for 'get'|insufficient permissions/i);

    await expect(
      uploadBytes(ref(clientStorage, `festivals/${fest2018Id}/branding/logo.jpg`), dummyJpeg, {
        contentType: 'image/jpeg',
      })
    ).resolves.toBeDefined();

    await expect(
      uploadBytes(ref(clientStorage, `festivals/${fest2019Id}/branding/evil.jpg`), dummyJpeg, {
        contentType: 'image/jpeg',
      })
    ).rejects.toThrow();

    await signOut(clientAuth);

    // Sign in as Super Admin: allowed to control BOTH 2018 and 2019
    await signInWithEmailAndPassword(clientAuth, superEmail, superPassword);
    await expect(
      setDoc(doc(clientDb, `festivals/${fest2019Id}/categories/cat-super`), {
        id: 'cat-super',
        name: 'General',
        code: 'GEN',
        status: 'ACTIVE',
      })
    ).resolves.toBeUndefined();

    const profile2019 = await getDoc(doc(clientDb, `festivals/${fest2019Id}/settings/festivalProfile`));
    expect(profile2019.exists()).toBe(true);

    await expect(
      uploadBytes(ref(clientStorage, `festivals/${fest2019Id}/branding/super-logo.jpg`), dummyJpeg, {
        contentType: 'image/jpeg',
      })
    ).resolves.toBeDefined();

    await signOut(clientAuth);
  });
});
