import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { initializeApp, deleteApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import {
  computeNextCategoryChestNumber,
  formatChestNumber,
  rebalanceAutoCategoryChestStarts,
  resolveCategoryChestStarts,
  suggestNextChestNumberStart,
} from '@/domain/chestNumbering';
import { getAdminAuth, getAdminDb } from '@/lib/firebase/admin';
import { resolveFestivalScope } from '@/lib/firebase/festivalScope';
import { FestivalBulkImportService, planBulkImport } from '@/services/festivalBulkImportService';
import { FestivalService } from '@/services/festivalService';
import { FestivalSetupExportService } from '@/services/festivalSetupExportService';
import { ParticipantService } from '@/services/participantService';

describe('Category-Wise Chest Numbering', () => {
  it('assigns 1001, 2001, 3001, 4001 from youngest/lowest category to highest', () => {
    const categories = [
      { id: 'cat-sr', name: 'Senior', code: 'CAT-SR' },
      { id: 'cat-kd', name: 'Kiddies', code: 'CAT-KD' },
      { id: 'cat-jr', name: 'Junior', code: 'CAT-JR' },
      { id: 'cat-sj', name: 'Sub Junior', code: 'CAT-SJ' },
    ];

    const starts = resolveCategoryChestStarts(categories);
    expect(starts.get('cat-kd')).toBe(1001);
    expect(starts.get('cat-sj')).toBe(2001);
    expect(starts.get('cat-jr')).toBe(3001);
    expect(starts.get('cat-sr')).toBe(4001);
  });

  it('orders categories by classRange or ageRange when provided and handles zone-wise categories', () => {
    const classBased = [
      { id: 'c3', name: 'Level C', code: 'LC', classRange: 'Class 8-10' },
      { id: 'c1', name: 'Level A', code: 'LA', classRange: 'Class 1-4' },
      { id: 'c2', name: 'Level B', code: 'LB', classRange: 'Class 5-7' },
    ];
    const classStarts = resolveCategoryChestStarts(classBased);
    expect(classStarts.get('c1')).toBe(1001);
    expect(classStarts.get('c2')).toBe(2001);
    expect(classStarts.get('c3')).toBe(3001);

    const zoneBased = [
      { id: 'z1', name: 'Secondary Zone', code: 'SEC' },
      { id: 'z2', name: 'Masters Zone', code: 'MST' },
    ];
    const zoneStarts = resolveCategoryChestStarts(zoneBased);
    expect(zoneStarts.get('z1')).toBe(1001);
    expect(zoneStarts.get('z2')).toBe(2001);

    const customOrdered = [
      { id: 'x1', name: 'Alpha Wing', code: 'ALP', chestNumberStart: 1001 },
      { id: 'x2', name: 'Beta Wing', code: 'BET' },
    ];
    const customStarts = resolveCategoryChestStarts(customOrdered);
    expect(customStarts.get('x1')).toBe(1001);
    expect(customStarts.get('x2')).toBe(2001);
    expect(suggestNextChestNumberStart(customOrdered)).toBe(3001);
  });

  it('computes independent sequential chest numbers per category without collisions', () => {
    const categories = [
      { id: 'cat-kd', name: 'Kiddies', code: 'CAT-KD', chestNumberStart: 1001 },
      { id: 'cat-sj', name: 'Sub Junior', code: 'CAT-SJ', chestNumberStart: 2001 },
      { id: 'cat-jr', name: 'Junior', code: 'CAT-JR', chestNumberStart: 3001 },
      { id: 'cat-sr', name: 'Senior', code: 'CAT-SR', chestNumberStart: 4001 },
    ];

    const existing = [
      { categoryId: 'cat-kd', bib: '#1001' },
      { categoryId: 'cat-kd', bib: '#1002' },
      { categoryId: 'cat-jr', bib: '#3001' },
    ];

    expect(
      formatChestNumber(
        computeNextCategoryChestNumber({
          categoryId: 'cat-kd',
          allCategories: categories,
          existingParticipants: existing,
        })
      )
    ).toBe('#1003');

    expect(
      formatChestNumber(
        computeNextCategoryChestNumber({
          categoryId: 'cat-sj',
          allCategories: categories,
          existingParticipants: existing,
        })
      )
    ).toBe('#2001');

    expect(
      formatChestNumber(
        computeNextCategoryChestNumber({
          categoryId: 'cat-jr',
          allCategories: categories,
          existingParticipants: existing,
        })
      )
    ).toBe('#3002');

    expect(
      formatChestNumber(
        computeNextCategoryChestNumber({
          categoryId: 'cat-sr',
          allCategories: categories,
          existingParticipants: existing,
        })
      )
    ).toBe('#4001');
  });

  it('auto-assigns category chestNumberStart during bulk import planning', () => {
    const planned = planBulkImport(
      {
        detectedSheets: ['categories'],
        categories: [
          {
            rowNumber: 2,
            code: 'CAT-SR',
            name: 'Senior',
            ageRange: '',
            classRange: '',
            eligibility: '',
            participantEligibility: 'CATEGORY_ONLY',
            status: 'ACTIVE',
          },
          {
            rowNumber: 3,
            code: 'CAT-KD',
            name: 'Kiddies',
            ageRange: '',
            classRange: '',
            eligibility: '',
            participantEligibility: 'CATEGORY_ONLY',
            status: 'ACTIVE',
          },
          {
            rowNumber: 4,
            code: 'CAT-SJ',
            name: 'Sub Junior',
            ageRange: '',
            classRange: '',
            eligibility: '',
            participantEligibility: 'CATEGORY_ONLY',
            status: 'ACTIVE',
          },
        ],
        teams: [],
        competitions: [],
        participants: [],
      },
      {
        categories: [],
        teams: [],
        competitions: [],
        participants: [],
      }
    );

    const byCode = new Map(planned.categoriesToCreate.map((c) => [c.code, c.chestNumberStart]));
    expect(byCode.get('CAT-KD')).toBe(1001);
    expect(byCode.get('CAT-SJ')).toBe(2001);
    expect(byCode.get('CAT-SR')).toBe(3001);
  });

  it('skips OPEN_TO_ALL categories when assigning 1000-series chest blocks', () => {
    const starts = resolveCategoryChestStarts([
      { id: 'gen', name: 'General', code: 'GEN', participantEligibility: 'OPEN_TO_ALL' },
      { id: 'sec', name: 'Secondary Zone', code: 'SEC', participantEligibility: 'CATEGORY_ONLY' },
      { id: 'mas', name: 'Masters Zone', code: 'MAS', participantEligibility: 'CATEGORY_ONLY' },
    ]);

    expect(starts.has('gen')).toBe(false);
    expect(starts.get('sec')).toBe(1001);
    expect(starts.get('mas')).toBe(2001);
  });

  it('rebalances AUTO categories when a younger category (Class 4) is added after PG with 0 participants', () => {
    const categories = [
      { id: 'cat-pg', name: 'PG', code: 'CAT-PG', classRange: 'PG', chestNumberStart: 1001, chestNumberMode: 'AUTO' as const },
      { id: 'cat-c4', name: 'Kids Class 4', code: 'CAT-C4', classRange: 'Std 4', chestNumberMode: 'AUTO' as const },
    ];

    // With 0 participants in PG, Class 4 takes 1001 and PG shifts to 2001
    const rebalanced = rebalanceAutoCategoryChestStarts(categories, new Map());
    expect(rebalanced.get('cat-c4')).toBe(1001);
    expect(rebalanced.get('cat-pg')).toBe(2001);

    // If PG already has enrolled participants, PG stays locked at 1001 and Class 4 takes 2001
    const locked = rebalanceAutoCategoryChestStarts(categories, new Map([['cat-pg', 5]]));
    expect(locked.get('cat-pg')).toBe(1001);
    expect(locked.get('cat-c4')).toBe(2001);
  });
});

const hasEmulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST);

describe.skipIf(!hasEmulator)('Category-Wise Chest Numbering (Emulator End-to-End)', () => {
  const ts = Date.now();
  const superEmail = `super.chest.${ts}@platform.test`;
  const festSlug = `chest-fest-${ts}`;
  const adminEmail = `admin.chest.${ts}@platform.test`;
  const pass = 'ChestPass123!';

  let app: FirebaseApp;
  let clientAuth: ReturnType<typeof getAuth>;
  let superUid = '';
  let superToken = '';
  let adminToken = '';
  let createdFestId = '';

  beforeAll(async () => {
    const auth = getAdminAuth()!;
    const db = getAdminDb()!;

    const su = await auth.createUser({ email: superEmail, password: pass, displayName: 'Chest Super Admin' });
    superUid = su.uid;
    await auth.setCustomUserClaims(superUid, { role: 'SUPER_ADMIN' });
    await db.collection('users').doc(superUid).set({
      id: superUid,
      email: superEmail,
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
      disabled: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    app = initializeApp({ apiKey: 'demo-key', projectId: 'demo-sahithyolsav-2025' }, `chest-test-${ts}`);
    clientAuth = getAuth(app);
    connectAuthEmulator(clientAuth, 'http://127.0.0.1:9099', { disableWarnings: true });

    const suCred = await signInWithEmailAndPassword(clientAuth, superEmail, pass);
    superToken = await suCred.user.getIdToken(true);
    await signOut(clientAuth);

    const created = await FestivalService.createFestival(superToken, {
      name: `Chest Test ${ts}`,
      slug: festSlug,
      year: '2026',
      adminAccount: { email: adminEmail, password: pass, displayName: 'Fest Admin' },
    });
    createdFestId = created.festival.id;

    const admCred = await signInWithEmailAndPassword(clientAuth, adminEmail, pass);
    adminToken = await admCred.user.getIdToken(true);
    await signOut(clientAuth);
  });

  afterAll(async () => {
    const auth = getAdminAuth();
    if (createdFestId && superToken) {
      await FestivalService.updateFestivalProfile(superToken, createdFestId, { status: 'ARCHIVED' }).catch(() => {});
      await FestivalService.deleteFestival(superToken, createdFestId, festSlug).catch(() => {});
    }
    if (auth && superUid) {
      await auth.deleteUser(superUid).catch(() => {});
    }
    await getAdminDb()?.collection('users').doc(superUid).delete().catch(() => {});
    if (app) await deleteApp(app).catch(() => {});
  });

  it('assigns #1001, #2001, #3001, #4001 via bulk import and #1002, #3002 via ParticipantService.createForTeam', async () => {
    const workbook = FestivalSetupExportService.buildWorkbookFromRows({
      categories: [
        { code: 'CAT-SR', name: 'Senior', ageRange: '', classRange: '', eligibility: '', participantEligibility: 'CATEGORY_ONLY', status: 'ACTIVE' },
        { code: 'CAT-KD', name: 'Kiddies', ageRange: '', classRange: '', eligibility: '', participantEligibility: 'CATEGORY_ONLY', status: 'ACTIVE' },
        { code: 'CAT-JR', name: 'Junior', ageRange: '', classRange: '', eligibility: '', participantEligibility: 'CATEGORY_ONLY', status: 'ACTIVE' },
        { code: 'CAT-SJ', name: 'Sub Junior', ageRange: '', classRange: '', eligibility: '', participantEligibility: 'CATEGORY_ONLY', status: 'ACTIVE' },
      ],
      teams: [{ code: 'ABH', name: 'Abhinaya', color: '#2563EB', zone: 'North', status: 'ACTIVE' }],
      competitions: [],
      participants: [
        { name: 'Kid One', teamCode: 'ABH', teamName: 'Abhinaya', categoryCode: 'CAT-KD', categoryName: 'Kiddies', classGrade: 'Std 2', dob: '2018-01-10', place: '', phone: '', email: '', remarks: '' },
        { name: 'SubJr One', teamCode: 'ABH', teamName: 'Abhinaya', categoryCode: 'CAT-SJ', categoryName: 'Sub Junior', classGrade: 'Std 5', dob: '2015-01-10', place: '', phone: '', email: '', remarks: '' },
        { name: 'Jr One', teamCode: 'ABH', teamName: 'Abhinaya', categoryCode: 'CAT-JR', categoryName: 'Junior', classGrade: 'Std 8', dob: '2012-01-10', place: '', phone: '', email: '', remarks: '' },
        { name: 'Sr One', teamCode: 'ABH', teamName: 'Abhinaya', categoryCode: 'CAT-SR', categoryName: 'Senior', classGrade: 'Std 11', dob: '2009-01-10', place: '', phone: '', email: '', remarks: '' },
      ],
    });

    const buffer = await FestivalSetupExportService.workbookToBuffer(workbook);
    const scope = resolveFestivalScope({ id: createdFestId, slug: festSlug, isLegacyRoot: false });

    const importRes = await FestivalBulkImportService.commitWorkbookImport({
      scope,
      buffer,
      actor: { uid: superUid, email: superEmail },
    });

    expect(importRes.committed).toBe(true);
    expect(importRes.createdCounts.participants).toBe(4);

    const db = getAdminDb()!;
    const partsSnap = await db.collection(`festivals/${createdFestId}/participants`).get();
    const chestByName = new Map(partsSnap.docs.map((d) => [String(d.data().name), String(d.data().bib)]));

    expect(chestByName.get('Kid One')).toBe('#1001');
    expect(chestByName.get('SubJr One')).toBe('#2001');
    expect(chestByName.get('Jr One')).toBe('#3001');
    expect(chestByName.get('Sr One')).toBe('#4001');

    // Now add another participant to Kiddies and Junior via ParticipantService.createForTeam
    const catsSnap = await db.collection(`festivals/${createdFestId}/categories`).get();
    const catIdByCode = new Map(catsSnap.docs.map((d) => [String(d.data().code), d.id]));
    const teamsSnap = await db.collection(`festivals/${createdFestId}/teams`).get();
    const teamId = teamsSnap.docs[0].id;

    const kidTwo = await ParticipantService.createForTeam(
      adminToken,
      teamId,
      {
        name: 'Kid Two',
        place: '',
        email: '',
        phone: '',
        categoryId: catIdByCode.get('CAT-KD')!,
        categoryName: 'Kiddies',
        classGrade: 'Std 3',
        division: '',
        dob: '2017-02-15',
        photoUrl: '',
        registeredEventIds: [],
      },
      scope
    );
    expect(kidTwo.bib).toBe('#1002');

    const jrTwo = await ParticipantService.createForTeam(
      adminToken,
      teamId,
      {
        name: 'Jr Two',
        place: '',
        email: '',
        phone: '',
        categoryId: catIdByCode.get('CAT-JR')!,
        categoryName: 'Junior',
        classGrade: 'Std 9',
        division: '',
        dob: '2011-03-20',
        photoUrl: '',
        registeredEventIds: [],
      },
      scope
    );
    expect(jrTwo.bib).toBe('#3002');
  });
});
