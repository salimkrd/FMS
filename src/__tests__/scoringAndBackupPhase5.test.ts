/**
 * Phase 5 E2E Verification Suite:
 * - Mark & Point System Library (Sahithyolsav preset + Custom Mark Systems)
 * - Profile Stamping & Non-Retroactive Result Isolation
 * - Scoped Backup / Restore & Platform Backup across 2 simultaneous festivals (Emulator)
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { NextRequest } from 'next/server';
import { initializeApp, deleteApp, type FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { getAdminAuth, getAdminDb } from '@/lib/firebase/admin';
import { FestivalService } from '@/services/festivalService';
import { buildNeutralBlankScoringProfile } from '@/domain/scoring';
import { GET as getScoringProfilesRoute, POST as postScoringProfilesRoute } from '@/app/api/admin/scoring-profiles/route';
import { POST as resultActionRoute } from '@/app/api/admin/results/[id]/route';
import { GET as exportAdminBackupRoute, POST as restoreAdminBackupRoute } from '@/app/api/admin/backup/route';
import { GET as exportSuperAdminBackupRoute } from '@/app/api/super-admin/backup/route';

describe('Phase 5 E2E: Scoring Profile Library, Stamped Results & Scoped Backups (Emulator)', () => {
  const ts = Date.now();
  const slugA = `p5-alpha-${ts}`;
  const slugB = `p5-beta-${ts}`;
  const superEmail = `super.p5.${ts}@platform.test`;
  const adminAEmail = `admina.p5.${ts}@platform.test`;
  const adminBEmail = `adminb.p5.${ts}@platform.test`;
  const pass = 'Phase5Password123!';

  let app: FirebaseApp;
  let superUid = '';
  let adminAUid = '';
  let adminBUid = '';
  let festAId = '';
  let festBId = '';
  let superToken = '';
  let adminAToken = '';
  let adminBToken = '';

  beforeAll(async () => {
    const auth = getAdminAuth()!;
    const db = getAdminDb()!;

    const superUser = await auth.createUser({ email: superEmail, password: pass, displayName: 'Phase 5 Super' });
    superUid = superUser.uid;
    await db.collection('users').doc(superUid).set({
      id: superUid,
      email: superEmail,
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
      disabled: false,
      createdAt: new Date().toISOString(),
    });
    await auth.setCustomUserClaims(superUid, { role: 'SUPER_ADMIN' });

    app = initializeApp({ apiKey: 'demo-api-key', projectId: 'demo-sahithyolsav-2025' }, `phase5-e2e-${ts}`);
    const clientAuth = getAuth(app);
    connectAuthEmulator(clientAuth, 'http://127.0.0.1:9099', { disableWarnings: true });

    const superCred = await signInWithEmailAndPassword(clientAuth, superEmail, pass);
    superToken = await superCred.user.getIdToken();
    await signOut(clientAuth);

    const festA = await FestivalService.createFestival(superToken, {
      name: 'Phase 5 Alpha Arts',
      slug: slugA,
      year: '2026',
      scoringPreset: 'sahithyolsav-v1',
      adminAccount: { email: adminAEmail, password: pass, displayName: 'Admin A' },
    });
    festAId = festA.festival.id;
    adminAUid = festA.admin?.uid || '';

    const festB = await FestivalService.createFestival(superToken, {
      name: 'Phase 5 Beta Fest',
      slug: slugB,
      year: '2026',
      scoringPreset: 'custom-blank',
      adminAccount: { email: adminBEmail, password: pass, displayName: 'Admin B' },
    });
    festBId = festB.festival.id;
    adminBUid = festB.admin?.uid || '';

    const aCred = await signInWithEmailAndPassword(clientAuth, adminAEmail, pass);
    adminAToken = await aCred.user.getIdToken();
    await signOut(clientAuth);

    const bCred = await signInWithEmailAndPassword(clientAuth, adminBEmail, pass);
    adminBToken = await bCred.user.getIdToken();
    await signOut(clientAuth);

    // Seed operational data in Festival A and Festival B for E2E confirmation/publication & backup
    const seedOperationalData = async (festId: string, teamId: string, teamName: string) => {
      await db.collection(`festivals/${festId}/teams`).doc(teamId).set({
        id: teamId,
        name: teamName,
        code: teamId.toUpperCase(),
        color: '#2563EB',
        totalPoints: 0,
      });
      await db.collection(`festivals/${festId}/competitions`).doc('comp-1').set({
        id: 'comp-1',
        code: 'C01',
        name: 'Speech',
        categoryId: 'cat-1',
        categoryName: 'Senior',
        type: 'SOLO',
      });
      await db.collection(`festivals/${festId}/registrations`).doc('reg-1').set({
        id: 'reg-1',
        competitionId: 'comp-1',
        participantId: 'part-1',
        participantName: `${teamName} Speaker`,
        bib: '#101',
        teamId,
        teamCode: teamId.toUpperCase(),
        teamName,
        status: 'APPROVED',
      });
      await db.collection(`festivals/${festId}/results`).doc('res-1').set({
        id: 'res-1',
        competitionId: 'comp-1',
        competitionCode: 'C01',
        competitionName: 'Speech',
        categoryName: 'Senior',
        type: 'SOLO',
        stageName: 'Main Stage',
        marksStatus: 'COMPLETE',
        resultStatus: 'READY_FOR_REVIEW',
        ranks: [],
        posterReleased: false,
      });
    };

    await seedOperationalData(festAId, 'team-alpha', 'Alpha House');
    await db.collection(`festivals/${festAId}/competitions`).doc('comp-2').set({
      id: 'comp-2',
      code: 'C02',
      name: 'Essay',
      categoryId: 'cat-1',
      categoryName: 'Senior',
      type: 'SOLO',
    });
    await db.collection(`festivals/${festAId}/registrations`).doc('reg-2').set({
      id: 'reg-2',
      competitionId: 'comp-2',
      participantId: 'part-2',
      participantName: 'Alpha Writer',
      bib: '#102',
      teamId: 'team-alpha',
      teamCode: 'ALP',
      teamName: 'Alpha House',
      status: 'APPROVED',
    });
    await db.collection(`festivals/${festAId}/results`).doc('res-2').set({
      id: 'res-2',
      competitionId: 'comp-2',
      competitionCode: 'C02',
      competitionName: 'Essay',
      categoryName: 'Senior',
      type: 'SOLO',
      stageName: 'Stage 2',
      marksStatus: 'COMPLETE',
      resultStatus: 'READY_FOR_REVIEW',
      ranks: [],
      posterReleased: false,
    });

    await seedOperationalData(festBId, 'team-beta', 'Beta House');
  });

  afterAll(async () => {
    const auth = getAdminAuth();
    const db = getAdminDb();
    if (db) {
      for (const fid of [festAId, festBId]) {
        if (!fid) continue;
        for (const sub of [
          'settings',
          'scoringProfiles',
          'teams',
          'competitions',
          'registrations',
          'results',
          'pointsLedger',
          'leaderboard',
          'auditLogs',
        ]) {
          const snap = await db.collection(`festivals/${fid}/${sub}`).get().catch(() => null);
          if (snap) await Promise.all(snap.docs.map(d => d.ref.delete().catch(() => {})));
        }
        await db.collection('festivals').doc(fid).delete().catch(() => {});
      }
      await db.collection('festivalSlugs').doc(slugA).delete().catch(() => {});
      await db.collection('festivalSlugs').doc(slugB).delete().catch(() => {});
      for (const uid of [superUid, adminAUid, adminBUid]) {
        if (uid) await db.collection('users').doc(uid).delete().catch(() => {});
      }
    }
    if (auth) {
      for (const uid of [superUid, adminAUid, adminBUid]) {
        if (uid) await auth.deleteUser(uid).catch(() => {});
      }
    }
    if (app) await deleteApp(app).catch(() => {});
  });

  it('stamps scoringProfileId/version per festival, preserves historical published points, and blocks cross-client profile edits', async () => {
    const db = getAdminDb()!;

    // Cross-festival guard on scoring-profiles
    const crossGet = await getScoringProfilesRoute(
      new NextRequest('http://localhost:3000/api/admin/scoring-profiles', {
        headers: { Authorization: `Bearer ${adminBToken}`, 'x-festival-id': festAId },
      })
    );
    expect(crossGet.status).toBe(403);

    // Festival A uses sahithyolsav-v1 -> confirm & publish res-1 (95 score => A+, 1st => 11 pts)
    const confirmAReq1 = new NextRequest('http://localhost:3000/api/admin/results/res-1', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminAToken}`,
        'x-festival-id': festAId,
      },
      body: JSON.stringify({
        action: 'CONFIRM',
        ranks: [{ registrationId: 'reg-1', rank: 1, score: 95, bib: '#101', candidateName: 'Alpha House Speaker', teamId: 'team-alpha', teamCode: 'ALP', teamName: 'Alpha House' }],
      }),
    });
    const confirmARes1 = await resultActionRoute(confirmAReq1, { params: Promise.resolve({ id: 'res-1' }) });
    expect(confirmARes1.status).toBe(200);
    const confirmAData1 = await confirmARes1.json();
    expect(confirmAData1.ranks[0].grade).toBe('A+');
    expect(confirmAData1.ranks[0].officialPoints).toBe(11);

    const pubARes1 = await resultActionRoute(
      new NextRequest('http://localhost:3000/api/admin/results/res-1', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminAToken}`, 'x-festival-id': festAId },
        body: JSON.stringify({ action: 'PUBLISH' }),
      }),
      { params: Promise.resolve({ id: 'res-1' }) }
    );
    expect(pubARes1.status).toBe(200);

    // Festival B builds and activates a custom rank-only profile (1st SOLO = 100 pts)
    const customB = buildNeutralBlankScoringProfile();
    customB.id = 'beta-rank-only';
    customB.name = 'Beta Custom Rank-Only';
    customB.useGrades = false;
    customB.pointsMatrix.SOLO.NO_GRADE[1] = 100;

    const saveBRes = await postScoringProfilesRoute(
      new NextRequest('http://localhost:3000/api/admin/scoring-profiles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminBToken}`, 'x-festival-id': festBId },
        body: JSON.stringify({ action: 'SAVE', profile: customB, activate: true }),
      })
    );
    expect(saveBRes.status).toBe(200);

    const confirmBRes = await resultActionRoute(
      new NextRequest('http://localhost:3000/api/admin/results/res-1', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminBToken}`, 'x-festival-id': festBId },
        body: JSON.stringify({
          action: 'CONFIRM',
          ranks: [{ registrationId: 'reg-1', rank: 1, score: 95, bib: '#101', candidateName: 'Beta House Speaker', teamId: 'team-beta', teamCode: 'BET', teamName: 'Beta House' }],
        }),
      }),
      { params: Promise.resolve({ id: 'res-1' }) }
    );
    expect(confirmBRes.status).toBe(200);
    const confirmBData = await confirmBRes.json();
    expect(confirmBData.ranks[0].grade).toBe('NO_GRADE');
    expect(confirmBData.ranks[0].officialPoints).toBe(100);

    await resultActionRoute(
      new NextRequest('http://localhost:3000/api/admin/results/res-1', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminBToken}`, 'x-festival-id': festBId },
        body: JSON.stringify({ action: 'PUBLISH' }),
      }),
      { params: Promise.resolve({ id: 'res-1' }) }
    );

    // Festival A switches to a new custom profile (alpha-v2, Solo A+ 1st = 25 pts) -> publishes res-2
    const customA2 = buildNeutralBlankScoringProfile();
    customA2.id = 'alpha-v2';
    customA2.name = 'Alpha Custom V2';
    customA2.useGrades = true;
    customA2.pointsMatrix.SOLO['A+'][1] = 25;
    await postScoringProfilesRoute(
      new NextRequest('http://localhost:3000/api/admin/scoring-profiles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminAToken}`, 'x-festival-id': festAId },
        body: JSON.stringify({ action: 'SAVE', profile: customA2, activate: true }),
      })
    );

    await resultActionRoute(
      new NextRequest('http://localhost:3000/api/admin/results/res-2', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminAToken}`, 'x-festival-id': festAId },
        body: JSON.stringify({
          action: 'CONFIRM',
          ranks: [{ registrationId: 'reg-2', rank: 1, score: 95, bib: '#102', candidateName: 'Alpha Writer', teamId: 'team-alpha', teamCode: 'ALP', teamName: 'Alpha House' }],
        }),
      }),
      { params: Promise.resolve({ id: 'res-2' }) }
    );
    await resultActionRoute(
      new NextRequest('http://localhost:3000/api/admin/results/res-2', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminAToken}`, 'x-festival-id': festAId },
        body: JSON.stringify({ action: 'PUBLISH' }),
      }),
      { params: Promise.resolve({ id: 'res-2' }) }
    );

    // Verify res-1 keeps original stamped 'sahithyolsav-v1' (11 pts) while res-2 uses 'alpha-v2' (25 pts)
    const resA1 = (await db.doc(`festivals/${festAId}/results/res-1`).get()).data()!;
    const resA2 = (await db.doc(`festivals/${festAId}/results/res-2`).get()).data()!;
    const resB1 = (await db.doc(`festivals/${festBId}/results/res-1`).get()).data()!;

    expect(resA1.scoringProfileId).toBe('sahithyolsav-v1');
    expect(resA1.ranks[0].officialPoints).toBe(11);
    expect(resA2.scoringProfileId).toBe('alpha-v2');
    expect(resA2.ranks[0].officialPoints).toBe(25);
    expect(resB1.scoringProfileId).toBe('beta-rank-only');
    expect(resB1.ranks[0].officialPoints).toBe(100);
  });

  it('exports and restores strictly scoped festival backups and enforces Super Admin platform backup boundary', async () => {
    const db = getAdminDb()!;

    // Export Festival A backup cleanly
    const exportARes = await exportAdminBackupRoute(
      new NextRequest('http://localhost:3000/api/admin/backup', {
        headers: { Authorization: `Bearer ${adminAToken}`, 'x-festival-id': festAId },
      })
    );
    expect(exportARes.status).toBe(200);
    const pkgA = await exportARes.json();
    expect(pkgA.festivalId).toBe(festAId);
    expect(pkgA.collections.scoringProfiles.some((p: { id: string }) => p.id === 'alpha-v2')).toBe(true);
    expect(pkgA.collections.teams.some((t: { id: string }) => t.id === 'team-beta')).toBe(false);

    // Cross-festival backup access blocked
    const crossExport = await exportAdminBackupRoute(
      new NextRequest('http://localhost:3000/api/admin/backup', {
        headers: { Authorization: `Bearer ${adminBToken}`, 'x-festival-id': festAId },
      })
    );
    expect(crossExport.status).toBe(403);

    // Cross-festival restore (Festival A package into Festival B) rejected
    const crossRestore = await restoreAdminBackupRoute(
      new NextRequest('http://localhost:3000/api/admin/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminBToken}`, 'x-festival-id': festBId },
        body: JSON.stringify({ action: 'RESTORE', confirmFestivalId: festBId, backup: pkgA }),
      })
    );
    expect(crossRestore.status).toBe(400);

    // Delete alpha-v2 profile from Festival A, then restore Festival A backup cleanly
    await db.doc(`festivals/${festAId}/scoringProfiles/alpha-v2`).delete();
    expect((await db.doc(`festivals/${festAId}/scoringProfiles/alpha-v2`).get()).exists).toBe(false);

    const restoreARes = await restoreAdminBackupRoute(
      new NextRequest('http://localhost:3000/api/admin/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminAToken}`, 'x-festival-id': festAId },
        body: JSON.stringify({ action: 'RESTORE', confirmFestivalId: festAId, backup: pkgA }),
      })
    );
    expect(restoreARes.status).toBe(200);
    expect((await db.doc(`festivals/${festAId}/scoringProfiles/alpha-v2`).get()).exists).toBe(true);

    // Super Admin platform & festival backup endpoints succeed while Admin is forbidden
    const forbiddenSuper = await exportSuperAdminBackupRoute(
      new NextRequest('http://localhost:3000/api/super-admin/backup', {
        headers: { Authorization: `Bearer ${adminAToken}` },
      })
    );
    expect(forbiddenSuper.status).toBe(403);

    const superFestB = await exportSuperAdminBackupRoute(
      new NextRequest(`http://localhost:3000/api/super-admin/backup?festivalId=${encodeURIComponent(festBId)}`, {
        headers: { Authorization: `Bearer ${superToken}` },
      })
    );
    expect(superFestB.status).toBe(200);
    const superFestBJson = await superFestB.json();
    expect(superFestBJson.festivalId).toBe(festBId);

    const superRegistry = await exportSuperAdminBackupRoute(
      new NextRequest('http://localhost:3000/api/super-admin/backup', {
        headers: { Authorization: `Bearer ${superToken}` },
      })
    );
    expect(superRegistry.status).toBe(200);
    const registryJson = await superRegistry.json();
    expect(registryJson.kind).toBe('PLATFORM_REGISTRY_BACKUP');
  });
});
