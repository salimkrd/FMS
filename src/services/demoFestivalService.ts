/**
 * Live Demo Sandbox Provisioning & Reset Service (Server-Only).
 *
 * Provisions or resets an isolated multi-festival sandbox at `/demo` (`festivals/demo-showcase`)
 * populated with realistic sample categories, teams, participants, competitions,
 * schedules, Green Room code letters, an active judge assignment, published results,
 * released poster templates, and sandboxed Admin / Team Manager accounts.
 */

import { randomBytes } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import { getAdminAuth, getAdminDb, syncWorkloadIdentityToken } from '@/lib/firebase/admin';
import {
  FESTIVAL_COLLECTION_NAMES,
  getFestivalCollectionPath,
  getFestivalDocPath,
  resolveFestivalScope,
  type FestivalScopeTarget,
} from '@/lib/firebase/festivalScope';
import { ThemeService } from '@/services/themeService';
import {
  DEFAULT_FESTIVAL_TIMEZONE,
  PLATFORM_CONFIG_SCHEMA_VERSION,
} from '@/domain/platformConfig';
import {
  buildDemoReferencePosterConfig,
  buildDemoShowcaseThemePatch,
  DEMO_SHOWCASE_GALLERY_ITEMS,
} from '@/domain/demoShowcasePreset';
import { createPosterPreset } from '@/domain/poster';
import { SAHITHYOLSAV_LEGACY_SCORING_PROFILE } from '@/domain/scoring';
import { hashSecret } from '@/domain/judgeAuth';
import {
  DEMO_ADMIN_EMAIL,
  DEMO_FESTIVAL_ID,
  DEMO_FESTIVAL_NAME,
  DEMO_FESTIVAL_SLUG,
  DEMO_FESTIVAL_YEAR,
  DEMO_INSTITUTION_NAME,
  DEMO_JUDGE_ACCESS_CODE,
  DEMO_JUDGE_ASSIGNMENT_ID,
  DEMO_JUDGE_COMPETITION_ID,
  DEMO_JUDGE_PIN,
  DEMO_PARTICIPANT_CHEST,
  DEMO_PARTICIPANT_DOB,
  DEMO_PARTICIPANT_ID,
  DEMO_PARTICIPANT_NAME,
  DEMO_TEAM_CODE,
  DEMO_TEAM_EMAIL,
  DEMO_TEAM_ID,
  DEMO_TEAM_NAME,
} from '@/lib/demoConfig';

export interface DemoCredentialsRecord {
  adminUid: string;
  adminEmail: string;
  adminPassword: string;
  teamUid: string;
  teamEmail: string;
  teamPassword: string;
  updatedAt: string;
}

export interface DemoProvisionSummary {
  success: boolean;
  festivalId: string;
  slug: string;
  resetAt: string;
  counts: {
    categories: number;
    teams: number;
    participants: number;
    stages: number;
    competitions: number;
    publishedResults: number;
    greenRoomAssignments: number;
  };
}

async function deleteCollectionBatchwise(db: Firestore, collectionPath: string): Promise<void> {
  while (true) {
    const snap = await db.collection(collectionPath).limit(350).get();
    if (snap.empty) break;
    const batch = db.batch();
    for (const doc of snap.docs) {
      batch.delete(doc.ref);
    }
    await batch.commit();
  }
}

async function ensureAuthUserWithClaims(params: {
  email: string;
  password: string;
  displayName: string;
  claims: Record<string, unknown>;
}): Promise<string> {
  const auth = getAdminAuth();
  if (!auth) throw new Error('Service Unavailable: Firebase Admin Auth is unavailable.');

  let uid = '';
  try {
    const existing = await auth.getUserByEmail(params.email);
    uid = existing.uid;
    await auth.updateUser(uid, {
      password: params.password,
      displayName: params.displayName,
      disabled: false,
      emailVerified: true,
    });
  } catch (err: unknown) {
    const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
    if (code !== 'auth/user-not-found') {
      throw err;
    }
    const created = await auth.createUser({
      email: params.email,
      password: params.password,
      displayName: params.displayName,
      disabled: false,
      emailVerified: true,
    });
    uid = created.uid;
  }

  await auth.setCustomUserClaims(uid, params.claims);
  return uid;
}

export class DemoFestivalService {
  static getDemoScope(): FestivalScopeTarget {
    return resolveFestivalScope({ id: DEMO_FESTIVAL_ID, slug: DEMO_FESTIVAL_SLUG, isLegacyRoot: false });
  }

  static async getDemoStatus(): Promise<{
    initialized: boolean;
    lastResetAt: string | null;
    festivalName: string;
    slug: string;
  }> {
    await syncWorkloadIdentityToken().catch(() => {});
    const db = getAdminDb();
    if (!db) {
      return { initialized: false, lastResetAt: null, festivalName: DEMO_FESTIVAL_NAME, slug: DEMO_FESTIVAL_SLUG };
    }

    const festDoc = await db.collection('festivals').doc(DEMO_FESTIVAL_ID).get().catch(() => null);
    if (!festDoc?.exists) {
      return { initialized: false, lastResetAt: null, festivalName: DEMO_FESTIVAL_NAME, slug: DEMO_FESTIVAL_SLUG };
    }

    const metaSnap = await db
      .doc(getFestivalDocPath(this.getDemoScope(), 'settings', 'demoMeta'))
      .get()
      .catch(() => null);
    const data = festDoc.data() || {};

    return {
      initialized: true,
      lastResetAt: typeof metaSnap?.data()?.lastResetAt === 'string' ? metaSnap.data()!.lastResetAt : null,
      festivalName: String(data.name || DEMO_FESTIVAL_NAME),
      slug: String(data.slug || DEMO_FESTIVAL_SLUG),
    };
  }

  static async getDemoCredentials(): Promise<DemoCredentialsRecord | null> {
    await syncWorkloadIdentityToken().catch(() => {});
    const db = getAdminDb();
    if (!db) return null;
    const snap = await db
      .doc(getFestivalDocPath(this.getDemoScope(), 'privateSettings', 'demoCredentials'))
      .get()
      .catch(() => null);
    if (!snap?.exists) return null;
    const d = snap.data() as Partial<DemoCredentialsRecord> | undefined;
    if (!d?.adminUid || !d?.adminPassword || !d?.teamUid || !d?.teamPassword) return null;
    return d as DemoCredentialsRecord;
  }

  static async provisionOrResetDemoFestival(actor?: {
    uid?: string;
    email?: string;
  }): Promise<DemoProvisionSummary> {
    await syncWorkloadIdentityToken().catch(() => {});
    const db = getAdminDb();
    const auth = getAdminAuth();
    if (!db || !auth) {
      throw new Error('Service Unavailable: Firebase Admin SDK is not initialized.');
    }

    const scope = this.getDemoScope();
    const now = new Date().toISOString();
    const todayDate = now.slice(0, 10);
    const tomorrowDate = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    const festRef = db.collection('festivals').doc(DEMO_FESTIVAL_ID);

    // 1. Clean existing demo subcollections thoroughly so every reset is spotless.
    const existingCreds = await this.getDemoCredentials();
    const existingTeams = await db
      .collection(getFestivalCollectionPath(scope, 'teams'))
      .get()
      .catch(() => null);
    if (existingTeams) {
      for (const teamDoc of existingTeams.docs) {
        await deleteCollectionBatchwise(
          db,
          `${getFestivalCollectionPath(scope, 'teams')}/${teamDoc.id}/private`
        );
      }
    }
    await deleteCollectionBatchwise(
      db,
      `${getFestivalDocPath(scope, 'settings', 'posterTemplates')}/items`
    );
    for (const colName of FESTIVAL_COLLECTION_NAMES) {
      await deleteCollectionBatchwise(db, getFestivalCollectionPath(scope, colName));
    }

    // 2. Ensure stable Auth users & passwords for sandboxed demo Admin and Team Manager.
    const adminPassword =
      existingCreds?.adminPassword || `DemoAdm#${randomBytes(12).toString('base64url')}`;
    const teamPassword =
      existingCreds?.teamPassword || `DemoTeam#${randomBytes(12).toString('base64url')}`;

    const adminUid = await ensureAuthUserWithClaims({
      email: DEMO_ADMIN_EMAIL,
      password: adminPassword,
      displayName: 'Demo Festival Admin',
      claims: {
        role: 'ADMIN',
        festivalId: DEMO_FESTIVAL_ID,
        festivalSlug: DEMO_FESTIVAL_SLUG,
      },
    });

    const teamUid = await ensureAuthUserWithClaims({
      email: DEMO_TEAM_EMAIL,
      password: teamPassword,
      displayName: 'Aurora House Manager',
      claims: {
        role: 'TEAM_MANAGER',
        festivalId: DEMO_FESTIVAL_ID,
        festivalSlug: DEMO_FESTIVAL_SLUG,
        teamId: DEMO_TEAM_ID,
      },
    });

    // 3. Register / update demo festival metadata & slug lock.
    await db.collection('festivalSlugs').doc(DEMO_FESTIVAL_SLUG).set({
      festivalId: DEMO_FESTIVAL_ID,
      slug: DEMO_FESTIVAL_SLUG,
      reservedAt: now,
    });

    await festRef.set({
      id: DEMO_FESTIVAL_ID,
      slug: DEMO_FESTIVAL_SLUG,
      name: DEMO_FESTIVAL_NAME,
      year: DEMO_FESTIVAL_YEAR,
      institutionName: DEMO_INSTITUTION_NAME,
      timezone: DEFAULT_FESTIVAL_TIMEZONE,
      defaultLocale: 'en',
      enabledLocales: ['en', 'ml', 'ar'],
      scoringPreset: 'sahithyolsav-v1',
      status: 'ACTIVE',
      isDemo: true,
      isLegacyRoot: false,
      themeBuilderEnabled: true,
      schemaVersion: PLATFORM_CONFIG_SCHEMA_VERSION,
      createdAt: now,
      createdBy: actor?.uid || 'demo-system',
      updatedAt: now,
    });

    // 4. Write user profiles into root /users and festival-scoped /users.
    const adminUserDoc = {
      id: adminUid,
      email: DEMO_ADMIN_EMAIL,
      displayName: 'Demo Festival Admin',
      role: 'ADMIN',
      festivalId: DEMO_FESTIVAL_ID,
      festivalSlug: DEMO_FESTIVAL_SLUG,
      status: 'ACTIVE',
      disabled: false,
      createdAt: now,
      updatedAt: now,
    };
    const teamUserDoc = {
      id: teamUid,
      email: DEMO_TEAM_EMAIL,
      displayName: 'Aurora House Manager',
      role: 'TEAM_MANAGER',
      festivalId: DEMO_FESTIVAL_ID,
      festivalSlug: DEMO_FESTIVAL_SLUG,
      teamId: DEMO_TEAM_ID,
      status: 'ACTIVE',
      disabled: false,
      createdAt: now,
      updatedAt: now,
    };

    await Promise.all([
      db.collection('users').doc(adminUid).set(adminUserDoc),
      db.collection('users').doc(teamUid).set(teamUserDoc),
      db.doc(getFestivalDocPath(scope, 'users', adminUid)).set(adminUserDoc),
      db.doc(getFestivalDocPath(scope, 'users', teamUid)).set(teamUserDoc),
      db.doc(getFestivalDocPath(scope, 'privateSettings', 'demoCredentials')).set({
        adminUid,
        adminEmail: DEMO_ADMIN_EMAIL,
        adminPassword,
        teamUid,
        teamEmail: DEMO_TEAM_EMAIL,
        teamPassword,
        updatedAt: now,
      } satisfies DemoCredentialsRecord),
    ]);

    // 5. Build rich showcase dataset inside batched writes.
    const categories = [
      { id: 'cat-sub', name: 'Sub-Junior', code: 'SJ', eligibility: 'Classes 5-7', ageRange: '10-12 yrs', classRange: '5-7', status: 'ACTIVE', participantEligibility: 'CATEGORY_ONLY', chestNumberStart: 100, chestNumberMode: 'AUTO' },
      { id: 'cat-jun', name: 'Junior', code: 'JR', eligibility: 'Classes 8-10', ageRange: '13-15 yrs', classRange: '8-10', status: 'ACTIVE', participantEligibility: 'CATEGORY_ONLY', chestNumberStart: 400, chestNumberMode: 'AUTO' },
      { id: 'cat-sen', name: 'Senior', code: 'SR', eligibility: 'Higher Secondary & UG', ageRange: '16-20 yrs', classRange: '11-UG', status: 'ACTIVE', participantEligibility: 'CATEGORY_ONLY', chestNumberStart: 1001, chestNumberMode: 'AUTO' },
      { id: 'cat-gen', name: 'General', code: 'GN', eligibility: 'Open to all participants', ageRange: 'All Ages', classRange: 'Open', status: 'ACTIVE', participantEligibility: 'OPEN_TO_ALL', chestNumberStart: 2001, chestNumberMode: 'AUTO' },
    ];

    const teams = [
      { id: DEMO_TEAM_ID, name: DEMO_TEAM_NAME, code: DEMO_TEAM_CODE, color: '#4F46E5', zone: 'North Campus', managerName: 'Fathima Nisha', managerEmail: DEMO_TEAM_EMAIL, managerPhone: '+91 98470 00101', soloPoints: 38, groupPoints: 25, totalPoints: 63, firstCount: 2, secondCount: 1, thirdCount: 0, rank: 1 },
      { id: 'demo-team-zenith', name: 'Zenith Guild', code: 'ZEN', color: '#0D9488', zone: 'South Wing', managerName: 'Salman Faris', managerEmail: 'zenith-demo@festio.site', managerPhone: '+91 98470 00102', soloPoints: 34, groupPoints: 18, totalPoints: 52, firstCount: 1, secondCount: 2, thirdCount: 0, rank: 2 },
      { id: 'demo-team-crimson', name: 'Crimson Crest', code: 'CRM', color: '#C63D2F', zone: 'East Block', managerName: 'Riyas Ahmed', managerEmail: 'crimson-demo@festio.site', managerPhone: '+91 98470 00103', soloPoints: 24, groupPoints: 12, totalPoints: 36, firstCount: 0, secondCount: 0, thirdCount: 3, rank: 3 },
      { id: 'demo-team-saffron', name: 'Saffron Wing', code: 'SAF', color: '#D97706', zone: 'West Annex', managerName: 'Hiba Mariyam', managerEmail: 'saffron-demo@festio.site', managerPhone: '+91 98470 00104', soloPoints: 14, groupPoints: 0, totalPoints: 14, firstCount: 0, secondCount: 0, thirdCount: 0, rank: 4 },
    ];

    const stages = [
      {
        id: 'demo-stage-1',
        name: 'Main Auditorium',
        code: 'STG-01',
        venue: 'Central Academic Block',
        location: 'Central Academic Block',
        capacity: 600,
        managerName: 'Dr. Haris P.',
        managerPhone: '+91 98470 00111',
        audioVisualStatus: 'OPERATIONAL',
        currentEvent: 'Duff Muttu (Group)',
        nextEvent: 'Cultural Heritage Quiz',
        status: 'READY',
      },
      {
        id: 'demo-stage-2',
        name: 'Literary Pavilion',
        code: 'STG-02',
        venue: 'Heritage Quadrangle',
        location: 'Heritage Quadrangle',
        capacity: 250,
        managerName: 'Prof. Nasreen K.',
        managerPhone: '+91 98470 00112',
        audioVisualStatus: 'OPERATIONAL',
        currentEvent: 'Short Story Writing',
        nextEvent: 'Arabic Essay Composition',
        status: 'READY',
      },
      {
        id: 'demo-stage-3',
        name: 'Open Amphitheatre',
        code: 'STG-03',
        venue: 'College Courtyard',
        location: 'College Courtyard',
        capacity: 450,
        managerName: 'Shafeeq T.',
        managerPhone: '+91 98470 00113',
        audioVisualStatus: 'OPERATIONAL',
        nextEvent: 'Mappilapattu Solo',
        status: 'READY',
      },
    ];

    const participants = [
      { id: DEMO_PARTICIPANT_ID, bib: DEMO_PARTICIPANT_CHEST, name: DEMO_PARTICIPANT_NAME, teamId: DEMO_TEAM_ID, teamName: DEMO_TEAM_NAME, teamCode: DEMO_TEAM_CODE, categoryId: 'cat-sen', categoryName: 'Senior', dob: DEMO_PARTICIPANT_DOB, classGrade: 'BA Literature II', registeredEventIds: ['demo-comp-elocution', 'demo-comp-story', 'demo-comp-essay'] },
      { id: 'part-demo-1002', bib: '1002', name: 'Zaid Muhammed', teamId: DEMO_TEAM_ID, teamName: DEMO_TEAM_NAME, teamCode: DEMO_TEAM_CODE, categoryId: 'cat-sen', categoryName: 'Senior', dob: '2006-02-11', classGrade: 'BSc CS II', registeredEventIds: ['demo-comp-story', 'demo-comp-quiz'] },
      { id: 'part-demo-1003', bib: '1003', name: 'Neha Fathima', teamId: DEMO_TEAM_ID, teamName: DEMO_TEAM_NAME, teamCode: DEMO_TEAM_CODE, categoryId: 'cat-gen', categoryName: 'General', dob: '2005-09-20', classGrade: 'MA English I', registeredEventIds: ['demo-comp-mappilapattu', 'demo-comp-duff'] },
      { id: 'part-demo-1004', bib: '401', name: 'Adil Kareem', teamId: DEMO_TEAM_ID, teamName: DEMO_TEAM_NAME, teamCode: DEMO_TEAM_CODE, categoryId: 'cat-jun', categoryName: 'Junior', dob: '2010-04-08', classGrade: 'Class 9', registeredEventIds: ['demo-comp-poetry'] },
      { id: 'part-demo-2001', bib: '1011', name: 'Hana Sherin', teamId: 'demo-team-zenith', teamName: 'Zenith Guild', teamCode: 'ZEN', categoryId: 'cat-sen', categoryName: 'Senior', dob: '2006-07-19', classGrade: 'BCom II', registeredEventIds: ['demo-comp-elocution', 'demo-comp-story'] },
      { id: 'part-demo-2002', bib: '1012', name: 'Roshan Ali', teamId: 'demo-team-zenith', teamName: 'Zenith Guild', teamCode: 'ZEN', categoryId: 'cat-gen', categoryName: 'General', dob: '2005-11-03', classGrade: 'BBA III', registeredEventIds: ['demo-comp-mappilapattu', 'demo-comp-duff'] },
      { id: 'part-demo-2003', bib: '411', name: 'Mariyam Safa', teamId: 'demo-team-zenith', teamName: 'Zenith Guild', teamCode: 'ZEN', categoryId: 'cat-jun', categoryName: 'Junior', dob: '2010-08-14', classGrade: 'Class 10', registeredEventIds: ['demo-comp-poetry'] },
      { id: 'part-demo-3001', bib: '1021', name: 'Sinan Rashid', teamId: 'demo-team-crimson', teamName: 'Crimson Crest', teamCode: 'CRM', categoryId: 'cat-sen', categoryName: 'Senior', dob: '2006-01-25', classGrade: 'BA History II', registeredEventIds: ['demo-comp-elocution', 'demo-comp-story'] },
      { id: 'part-demo-3002', bib: '1022', name: 'Aysha Noor', teamId: 'demo-team-crimson', teamName: 'Crimson Crest', teamCode: 'CRM', categoryId: 'cat-gen', categoryName: 'General', dob: '2005-06-30', classGrade: 'BSc Physics III', registeredEventIds: ['demo-comp-mappilapattu', 'demo-comp-duff'] },
      { id: 'part-demo-3003', bib: '421', name: 'Irfan Habeeb', teamId: 'demo-team-crimson', teamName: 'Crimson Crest', teamCode: 'CRM', categoryId: 'cat-jun', categoryName: 'Junior', dob: '2010-12-05', classGrade: 'Class 8', registeredEventIds: ['demo-comp-poetry'] },
      { id: 'part-demo-4001', bib: '1031', name: 'Fida Yasmin', teamId: 'demo-team-saffron', teamName: 'Saffron Wing', teamCode: 'SAF', categoryId: 'cat-sen', categoryName: 'Senior', dob: '2006-03-17', classGrade: 'BSc Math I', registeredEventIds: ['demo-comp-elocution', 'demo-comp-story'] },
      { id: 'part-demo-4002', bib: '431', name: 'Arshad V.K.', teamId: 'demo-team-saffron', teamName: 'Saffron Wing', teamCode: 'SAF', categoryId: 'cat-jun', categoryName: 'Junior', dob: '2010-10-12', classGrade: 'Class 9', registeredEventIds: ['demo-comp-poetry'] },
    ];

    const rubricCriteria = [
      { id: 'c1', name: 'Content & Depth', maxMarks: 40 },
      { id: 'c2', name: 'Expression & Delivery', maxMarks: 35 },
      { id: 'c3', name: 'Language & Presentation', maxMarks: 25 },
    ];

    const competitions = [
      { id: 'demo-comp-elocution', code: 'SR-01', name: 'English Elocution', categoryId: 'cat-sen', categoryName: 'Senior', type: 'SOLO', performanceMode: 'STAGE', status: 'PUBLISHED', stageId: 'demo-stage-1', stageName: 'Main Auditorium', date: todayDate, timeSlot: '09:30 AM', scheduleStatus: 'COMPLETED', entriesCount: 1, maxEntriesPerTeam: 2, criteria: rubricCriteria },
      { id: 'demo-comp-poetry', code: 'JR-02', name: 'Malayalam Poetry Recitation', categoryId: 'cat-jun', categoryName: 'Junior', type: 'SOLO', performanceMode: 'STAGE', status: 'PUBLISHED', stageId: 'demo-stage-2', stageName: 'Literary Pavilion', date: todayDate, timeSlot: '11:00 AM', scheduleStatus: 'COMPLETED', entriesCount: 0, maxEntriesPerTeam: 2, criteria: rubricCriteria },
      { id: 'demo-comp-duff', code: 'GN-01', name: 'Duff Muttu (Group)', categoryId: 'cat-gen', categoryName: 'General', type: 'GROUP', performanceMode: 'STAGE', groupSize: 6, status: 'PUBLISHED', stageId: 'demo-stage-1', stageName: 'Main Auditorium', date: todayDate, timeSlot: '02:00 PM', scheduleStatus: 'COMPLETED', entriesCount: 0, maxEntriesPerTeam: 1, criteria: rubricCriteria },
      { id: DEMO_JUDGE_COMPETITION_ID, code: 'SR-04', name: 'Short Story Writing', categoryId: 'cat-sen', categoryName: 'Senior', type: 'SOLO', performanceMode: 'OFF_STAGE', status: 'IN_PROGRESS', stageId: 'demo-stage-2', stageName: 'Literary Pavilion', date: todayDate, timeSlot: '03:30 PM', scheduleStatus: 'LIVE', entriesCount: 4, maxEntriesPerTeam: 2, criteria: rubricCriteria },
      { id: 'demo-comp-mappilapattu', code: 'GN-03', name: 'Mappilapattu Solo', categoryId: 'cat-gen', categoryName: 'General', type: 'SOLO', performanceMode: 'STAGE', status: 'SCHEDULED', stageId: 'demo-stage-3', stageName: 'Open Amphitheatre', date: todayDate, timeSlot: '05:00 PM', scheduleStatus: 'SCHEDULED', entriesCount: 0, maxEntriesPerTeam: 2, criteria: rubricCriteria },
      { id: 'demo-comp-essay', code: 'SR-05', name: 'Arabic Essay Composition', categoryId: 'cat-sen', categoryName: 'Senior', type: 'SOLO', performanceMode: 'OFF_STAGE', status: 'SCHEDULED', stageId: 'demo-stage-2', stageName: 'Literary Pavilion', date: tomorrowDate, timeSlot: '10:00 AM', scheduleStatus: 'SCHEDULED', entriesCount: 0, maxEntriesPerTeam: 2, criteria: rubricCriteria },
      { id: 'demo-comp-quiz', code: 'SR-06', name: 'Cultural Heritage Quiz', categoryId: 'cat-sen', categoryName: 'Senior', type: 'GROUP', performanceMode: 'STAGE', groupSize: 2, status: 'SCHEDULED', stageId: 'demo-stage-1', stageName: 'Main Auditorium', date: tomorrowDate, timeSlot: '11:30 AM', scheduleStatus: 'SCHEDULED', entriesCount: 0, maxEntriesPerTeam: 1, criteria: rubricCriteria },
    ];

    const results = [
      {
        id: 'res-demo-comp-elocution',
        competitionId: 'demo-comp-elocution',
        competitionCode: 'SR-01',
        competitionName: 'English Elocution',
        categoryId: 'cat-sen',
        categoryName: 'Senior',
        stageName: 'Main Auditorium',
        type: 'SOLO',
        resultStatus: 'PUBLISHED',
        publishedDate: todayDate,
        publishedAt: now,
        totalParticipants: 4,
        ranks: [
          { registrationId: 'reg-eloc-1', participantId: DEMO_PARTICIPANT_ID, bib: DEMO_PARTICIPANT_CHEST, candidateName: DEMO_PARTICIPANT_NAME, teamId: DEMO_TEAM_ID, teamName: DEMO_TEAM_NAME, teamCode: DEMO_TEAM_CODE, rank: 1, grade: 'A+', score: 94, points: 24 },
          { registrationId: 'reg-eloc-2', participantId: 'part-demo-2001', bib: '1011', candidateName: 'Hana Sherin', teamId: 'demo-team-zenith', teamName: 'Zenith Guild', teamCode: 'ZEN', rank: 2, grade: 'A', score: 89, points: 18 },
          { registrationId: 'reg-eloc-3', participantId: 'part-demo-3001', bib: '1021', candidateName: 'Sinan Rashid', teamId: 'demo-team-crimson', teamName: 'Crimson Crest', teamCode: 'CRM', rank: 3, grade: 'A', score: 85, points: 12 },
          { registrationId: 'reg-eloc-4', participantId: 'part-demo-4001', bib: '1031', candidateName: 'Fida Yasmin', teamId: 'demo-team-saffron', teamName: 'Saffron Wing', teamCode: 'SAF', rank: 4, grade: 'B', score: 78, points: 6 },
        ],
      },
      {
        id: 'res-demo-comp-poetry',
        competitionId: 'demo-comp-poetry',
        competitionCode: 'JR-02',
        competitionName: 'Malayalam Poetry Recitation',
        categoryId: 'cat-jun',
        categoryName: 'Junior',
        stageName: 'Literary Pavilion',
        type: 'SOLO',
        resultStatus: 'PUBLISHED',
        publishedDate: todayDate,
        publishedAt: now,
        totalParticipants: 3,
        ranks: [
          { registrationId: 'reg-poet-2', participantId: 'part-demo-2003', bib: '411', candidateName: 'Mariyam Safa', teamId: 'demo-team-zenith', teamName: 'Zenith Guild', teamCode: 'ZEN', rank: 1, grade: 'A+', score: 92, points: 16 },
          { registrationId: 'reg-poet-1', participantId: 'part-demo-1004', bib: '401', candidateName: 'Adil Kareem', teamId: DEMO_TEAM_ID, teamName: DEMO_TEAM_NAME, teamCode: DEMO_TEAM_CODE, rank: 2, grade: 'A', score: 88, points: 14 },
          { registrationId: 'reg-poet-3', participantId: 'part-demo-3003', bib: '421', candidateName: 'Irfan Habeeb', teamId: 'demo-team-crimson', teamName: 'Crimson Crest', teamCode: 'CRM', rank: 3, grade: 'B', score: 81, points: 12 },
        ],
      },
      {
        id: 'res-demo-comp-duff',
        competitionId: 'demo-comp-duff',
        competitionCode: 'GN-01',
        competitionName: 'Duff Muttu (Group)',
        categoryId: 'cat-gen',
        categoryName: 'General',
        stageName: 'Main Auditorium',
        type: 'GROUP',
        resultStatus: 'PUBLISHED',
        publishedDate: todayDate,
        publishedAt: now,
        totalParticipants: 3,
        ranks: [
          { registrationId: 'reg-duff-1', participantId: 'part-demo-1003', bib: '1003', candidateName: 'Neha Fathima & Team', teamId: DEMO_TEAM_ID, teamName: DEMO_TEAM_NAME, teamCode: DEMO_TEAM_CODE, rank: 1, grade: 'A+', score: 95, points: 25 },
          { registrationId: 'reg-duff-2', participantId: 'part-demo-2002', bib: '1012', candidateName: 'Roshan Ali & Team', teamId: 'demo-team-zenith', teamName: 'Zenith Guild', teamCode: 'ZEN', rank: 2, grade: 'A', score: 90, points: 18 },
          { registrationId: 'reg-duff-3', participantId: 'part-demo-3002', bib: '1022', candidateName: 'Aysha Noor & Team', teamId: 'demo-team-crimson', teamName: 'Crimson Crest', teamCode: 'CRM', rank: 3, grade: 'A', score: 86, points: 12 },
        ],
      },
    ];

    const storyRegistrations = [
      { id: 'reg-story-1', participantId: DEMO_PARTICIPANT_ID, participantName: DEMO_PARTICIPANT_NAME, chestNumber: DEMO_PARTICIPANT_CHEST, teamId: DEMO_TEAM_ID, teamName: DEMO_TEAM_NAME, teamCode: DEMO_TEAM_CODE, categoryId: 'cat-sen', categoryName: 'Senior', competitionId: DEMO_JUDGE_COMPETITION_ID, competitionName: 'Short Story Writing', status: 'APPROVED', codeLetter: 'A', codeIndex: 0 },
      { id: 'reg-story-2', participantId: 'part-demo-2001', participantName: 'Hana Sherin', chestNumber: '1011', teamId: 'demo-team-zenith', teamName: 'Zenith Guild', teamCode: 'ZEN', categoryId: 'cat-sen', categoryName: 'Senior', competitionId: DEMO_JUDGE_COMPETITION_ID, competitionName: 'Short Story Writing', status: 'APPROVED', codeLetter: 'B', codeIndex: 1 },
      { id: 'reg-story-3', participantId: 'part-demo-3001', participantName: 'Sinan Rashid', chestNumber: '1021', teamId: 'demo-team-crimson', teamName: 'Crimson Crest', teamCode: 'CRM', categoryId: 'cat-sen', categoryName: 'Senior', competitionId: DEMO_JUDGE_COMPETITION_ID, competitionName: 'Short Story Writing', status: 'APPROVED', codeLetter: 'C', codeIndex: 2 },
      { id: 'reg-story-4', participantId: 'part-demo-4001', participantName: 'Fida Yasmin', chestNumber: '1031', teamId: 'demo-team-saffron', teamName: 'Saffron Wing', teamCode: 'SAF', categoryId: 'cat-sen', categoryName: 'Senior', competitionId: DEMO_JUDGE_COMPETITION_ID, competitionName: 'Short Story Writing', status: 'APPROVED', codeLetter: 'D', codeIndex: 3 },
    ];

    const batch = db.batch();

    for (const cat of categories) {
      batch.set(db.doc(getFestivalDocPath(scope, 'categories', cat.id)), { ...cat, createdAt: now, updatedAt: now });
    }

    for (const t of teams) {
      batch.set(db.doc(getFestivalDocPath(scope, 'teams', t.id)), {
        id: t.id,
        name: t.name,
        code: t.code,
        color: t.color,
        zone: t.zone,
        status: 'ACTIVE',
        portalAccess: true,
        contestantsCount: participants.filter((p) => p.teamId === t.id).length,
        eventsCount: 3,
        totalPoints: t.totalPoints,
        soloPoints: t.soloPoints,
        groupPoints: t.groupPoints,
        rank: t.rank,
        firstCount: t.firstCount,
        secondCount: t.secondCount,
        thirdCount: t.thirdCount,
        createdAt: now,
        updatedAt: now,
      });

      const isPrimaryTeam = t.id === DEMO_TEAM_ID;
      batch.set(
        db.doc(`${getFestivalDocPath(scope, 'teams', t.id)}/private/managerInfo`),
        {
          teamId: t.id,
          ...(isPrimaryTeam ? { managerUid: teamUid } : {}),
          managerName: t.managerName,
          managerEmail: t.managerEmail,
          managerPhone: t.managerPhone,
          portalAccess: true,
          provisioningStatus: isPrimaryTeam ? 'PROVISIONED' : 'PENDING',
          invitationStatus: isPrimaryTeam ? 'ACTIVATED' : 'PENDING',
          updatedAt: now,
        }
      );

      batch.set(db.doc(getFestivalDocPath(scope, 'leaderboard', t.id)), {
        teamId: t.id,
        teamName: t.name,
        teamCode: t.code,
        color: t.color,
        soloPoints: t.soloPoints,
        groupPoints: t.groupPoints,
        totalPoints: t.totalPoints,
        firstCount: t.firstCount,
        secondCount: t.secondCount,
        thirdCount: t.thirdCount,
        rank: t.rank,
        updatedAt: now,
      });
    }

    for (const st of stages) {
      batch.set(db.doc(getFestivalDocPath(scope, 'stages', st.id)), { ...st, createdAt: now, updatedAt: now });
    }

    for (const p of participants) {
      batch.set(db.doc(getFestivalDocPath(scope, 'participants', p.id)), {
        ...p,
        idStatus: 'APPROVED',
        createdAt: now,
        updatedAt: now,
      });
    }

    for (const comp of competitions) {
      batch.set(db.doc(getFestivalDocPath(scope, 'competitions', comp.id)), { ...comp, createdAt: now, updatedAt: now });
      batch.set(db.doc(getFestivalDocPath(scope, 'schedules', `sched-${comp.id}`)), {
        id: `sched-${comp.id}`,
        competitionId: comp.id,
        competitionName: comp.name,
        categoryName: comp.categoryName,
        type: comp.type,
        stageId: comp.stageId,
        stageName: comp.stageName,
        date: comp.date,
        startTime: comp.timeSlot,
        endTime: '',
        status: comp.scheduleStatus,
        createdAt: now,
        updatedAt: now,
      });
    }

    for (const reg of storyRegistrations) {
      batch.set(db.doc(getFestivalDocPath(scope, 'registrations', reg.id)), {
        id: reg.id,
        type: 'SOLO',
        participantId: reg.participantId,
        participantName: reg.participantName,
        chestNumber: reg.chestNumber,
        teamId: reg.teamId,
        teamName: reg.teamName,
        teamCode: reg.teamCode,
        categoryId: reg.categoryId,
        categoryName: reg.categoryName,
        competitionId: reg.competitionId,
        competitionName: reg.competitionName,
        status: 'APPROVED',
        registeredBy: teamUid,
        createdAt: now,
        updatedAt: now,
      });

      const grId = `${reg.competitionId}_${reg.id}`;
      batch.set(db.doc(getFestivalDocPath(scope, 'greenRoomReports', grId)), {
        id: grId,
        competitionId: reg.competitionId,
        competitionCode: 'SR-04',
        competitionName: reg.competitionName,
        categoryId: reg.categoryId,
        categoryName: reg.categoryName,
        stageId: 'demo-stage-2',
        stageName: 'Literary Pavilion',
        registrationId: reg.id,
        registrationCode: reg.id,
        participantId: reg.participantId,
        participantName: reg.participantName,
        teamId: reg.teamId,
        teamCode: reg.teamCode,
        teamName: reg.teamName,
        chestNumber: reg.chestNumber,
        type: 'SOLO',
        reportedAt: now,
        reportedBy: adminUid,
        reportedByRole: 'ADMIN',
        reportMethod: 'CHECKLIST',
        createdAt: now,
        updatedAt: now,
      });
      batch.set(db.doc(getFestivalDocPath(scope, 'greenRoomAssignments', grId)), {
        id: grId,
        competitionId: reg.competitionId,
        competitionCode: 'SR-04',
        competitionName: reg.competitionName,
        categoryId: reg.categoryId,
        categoryName: reg.categoryName,
        stageId: 'demo-stage-2',
        stageName: 'Literary Pavilion',
        registrationId: reg.id,
        registrationCode: reg.id,
        participantId: reg.participantId,
        participantName: reg.participantName,
        teamId: reg.teamId,
        teamCode: reg.teamCode,
        teamName: reg.teamName,
        chestNumber: reg.chestNumber,
        type: 'SOLO',
        codeLetter: reg.codeLetter,
        codeIndex: reg.codeIndex,
        status: 'ON_STAGE',
        checkedInAt: now,
        checkedInBy: adminUid,
        checkedInByRole: 'ADMIN',
        createdAt: now,
        updatedAt: now,
      });
    }

    batch.set(db.doc(getFestivalDocPath(scope, 'greenRoomCounters', DEMO_JUDGE_COMPETITION_ID)), {
      competitionId: DEMO_JUDGE_COMPETITION_ID,
      reportingStatus: 'CODES_ALLOCATED',
      reportedCount: storyRegistrations.length,
      assignedCodes: storyRegistrations.map(r => r.codeLetter),
      totalCheckedIn: storyRegistrations.length,
      lastAssignedCode: storyRegistrations[storyRegistrations.length - 1]?.codeLetter || 'D',
      reportingClosedAt: now,
      codesAllocatedAt: now,
      updatedAt: now,
    });

    // Seed published competition registrations too so participant portal shows full history for #1001.
    batch.set(db.doc(getFestivalDocPath(scope, 'registrations', 'reg-eloc-1')), {
      id: 'reg-eloc-1',
      type: 'SOLO',
      participantId: DEMO_PARTICIPANT_ID,
      participantName: DEMO_PARTICIPANT_NAME,
      chestNumber: DEMO_PARTICIPANT_CHEST,
      teamId: DEMO_TEAM_ID,
      teamName: DEMO_TEAM_NAME,
      teamCode: DEMO_TEAM_CODE,
      categoryId: 'cat-sen',
      categoryName: 'Senior',
      competitionId: 'demo-comp-elocution',
      competitionName: 'English Elocution',
      status: 'APPROVED',
      registeredBy: teamUid,
      createdAt: now,
      updatedAt: now,
    });

    for (const res of results) {
      batch.set(db.doc(getFestivalDocPath(scope, 'results', res.id)), res);
      for (const rk of res.ranks) {
        const ledgerId = `led-${res.competitionId}-${rk.registrationId}`;
        batch.set(db.doc(getFestivalDocPath(scope, 'pointsLedger', ledgerId)), {
          id: ledgerId,
          competitionId: res.competitionId,
          registrationId: rk.registrationId,
          participantId: rk.participantId,
          teamId: rk.teamId,
          categoryId: res.categoryId,
          rank: rk.rank,
          grade: rk.grade,
          points: rk.points,
          status: 'COMMITTED',
          committedAt: now,
        });
      }
    }

    // 6. Demo Judge + Assignment (valid 30 days ahead; re-seeded every reset).
    const judgeSalt = randomBytes(16).toString('hex');
    const judgeHash = await hashSecret(DEMO_JUDGE_PIN, judgeSalt);
    const judgeExpiresMs = Date.now() + 30 * 24 * 60 * 60 * 1000;

    batch.set(db.doc(getFestivalDocPath(scope, 'judges', 'demo-judge-1')), {
      id: 'demo-judge-1',
      name: 'Prof. Basheer K.',
      phone: '+91 98470 00200',
      specialty: 'Literature & Oratory',
      createdAt: now,
    });

    batch.set(db.doc(getFestivalDocPath(scope, 'judgeAssignments', DEMO_JUDGE_ASSIGNMENT_ID)), {
      id: DEMO_JUDGE_ASSIGNMENT_ID,
      judgeId: 'demo-judge-1',
      judgeName: 'Prof. Basheer K.',
      judgePhone: '+91 98470 00200',
      competitionId: DEMO_JUDGE_COMPETITION_ID,
      competitionCode: 'SR-04',
      competitionName: 'Short Story Writing',
      categoryName: 'Senior',
      type: 'SOLO',
      stageName: 'Literary Pavilion',
      accessCode: DEMO_JUDGE_ACCESS_CODE,
      secretHash: judgeHash,
      salt: judgeSalt,
      issuedAt: now,
      expiresAt: new Date(judgeExpiresMs).toISOString(),
      expiresAtMs: judgeExpiresMs,
      revoked: false,
      status: 'ACTIVE',
    });

    // 7. Theme, Controls, Scoring Profile, Poster Templates, Gallery & Demo Metadata.
    const defaultThemePatch = buildDemoShowcaseThemePatch({
      todayDate,
      tomorrowDate,
      updatedAt: now,
      updatedBy: actor?.uid || 'demo-system',
    });

    batch.set(db.doc(getFestivalDocPath(scope, 'settings', 'publicTheme')), defaultThemePatch);
    batch.set(db.doc(getFestivalDocPath(scope, 'settings', 'festivalProfile')), {
      name: DEMO_FESTIVAL_NAME,
      slug: DEMO_FESTIVAL_SLUG,
      year: DEMO_FESTIVAL_YEAR,
      institutionName: DEMO_INSTITUTION_NAME,
      timezone: DEFAULT_FESTIVAL_TIMEZONE,
      updatedAt: now,
    });
    batch.set(db.doc(getFestivalDocPath(scope, 'settings', 'festivalConfig')), {
      registrationLocked: false,
      updatedAt: now,
    });
    batch.set(db.doc(getFestivalDocPath(scope, 'settings', 'superAdminControls')), {
      themeBuilderEnabled: true,
      updatedAt: now,
    });
    batch.set(db.doc(getFestivalDocPath(scope, 'scoringProfiles', 'default')), {
      ...SAHITHYOLSAV_LEGACY_SCORING_PROFILE,
      updatedAt: now,
    });

    const referencePosterConfig = buildDemoReferencePosterConfig();
    const laureatePreset = createPosterPreset('laureate');
    const laureateTimestamp = new Date(Date.now() - 1000).toISOString();

    batch.set(
      db.doc(`${getFestivalDocPath(scope, 'settings', 'posterTemplates')}/items/demo-poster-reference`),
      {
        id: 'demo-poster-reference',
        name: 'Editorial Cogwheel (Demo)',
        config: referencePosterConfig,
        releasedConfig: referencePosterConfig,
        released: true,
        releasedAt: now,
        updatedAt: now,
        updatedBy: actor?.uid || 'demo-system',
      }
    );

    batch.set(
      db.doc(`${getFestivalDocPath(scope, 'settings', 'posterTemplates')}/items/demo-poster-laureate`),
      {
        id: 'demo-poster-laureate',
        name: 'Royal Laureate (Demo)',
        config: laureatePreset,
        releasedConfig: laureatePreset,
        released: true,
        releasedAt: laureateTimestamp,
        updatedAt: laureateTimestamp,
        updatedBy: actor?.uid || 'demo-system',
      }
    );

    for (const galleryItem of DEMO_SHOWCASE_GALLERY_ITEMS) {
      batch.set(
        db.doc(getFestivalDocPath(scope, 'galleryImages', galleryItem.id)),
        {
          ...galleryItem,
          createdAt: now,
          updatedAt: now,
          uploadedBy: adminUid,
        }
      );
    }

    const summaryCounts = {
      categories: categories.length,
      teams: teams.length,
      participants: participants.length,
      stages: stages.length,
      competitions: competitions.length,
      publishedResults: results.length,
      greenRoomAssignments: storyRegistrations.length,
    };

    batch.set(db.doc(getFestivalDocPath(scope, 'settings', 'demoMeta')), {
      festivalId: DEMO_FESTIVAL_ID,
      slug: DEMO_FESTIVAL_SLUG,
      lastResetAt: now,
      counts: summaryCounts,
    });

    batch.set(db.collection(getFestivalCollectionPath(scope, 'auditLogs')).doc(), {
      action: 'DEMO_SANDBOX_RESET',
      actorId: actor?.uid || 'system',
      actorEmail: actor?.email || 'system@festio.site',
      timestamp: now,
      counts: summaryCounts,
    });

    await batch.commit();
    ThemeService.invalidatePublishedThemeCache(scope);

    return {
      success: true,
      festivalId: DEMO_FESTIVAL_ID,
      slug: DEMO_FESTIVAL_SLUG,
      resetAt: now,
      counts: summaryCounts,
    };
  }
}
