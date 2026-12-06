import { describe, expect, it } from 'vitest';
import { FestivalSetupExportService } from '@/services/festivalSetupExportService';
import {
  normalizeDobValue,
  parseCriteriaString,
  parseSetupWorkbookBuffer,
  planBulkImport,
} from '@/services/festivalBulkImportService';
import {
  ErpIntegrationService,
  decryptErpSecret,
  encryptErpSecret,
  extractRecordsArray,
  mapErpRecordsToParticipantRows,
  resolveCategoryFromClassRules,
  validateErpEndpointUrl,
} from '@/services/erpIntegrationService';

describe('Super Admin Setup Export, Bulk Import & ERP Integration', () => {
  it('round-trips sample Excel template through export -> buffer -> parse -> planBulkImport', async () => {
    const workbook = FestivalSetupExportService.buildSampleTemplateWorkbook();
    const buffer = await FestivalSetupExportService.workbookToBuffer(workbook);

    const parsed = await parseSetupWorkbookBuffer(buffer);
    expect(parsed.detectedSheets).toEqual(['categories', 'teams', 'competitions', 'participants']);
    expect(parsed.categories).toHaveLength(2);
    expect(parsed.teams).toHaveLength(2);
    expect(parsed.competitions).toHaveLength(2);
    expect(parsed.participants).toHaveLength(2);

    const planned = planBulkImport(parsed, {
      categories: [],
      teams: [],
      competitions: [],
      participants: [],
    });

    expect(planned.preview.canCommit).toBe(true);
    expect(planned.preview.summary.categories.toCreate).toBe(2);
    expect(planned.preview.summary.teams.toCreate).toBe(2);
    expect(planned.preview.summary.competitions.toCreate).toBe(2);
    expect(planned.preview.summary.participants.toCreate).toBe(2);
    expect(planned.teamsToCreate[0].privateDoc.provisioningStatus).toBe('AWAITING_MANAGER');
    expect(planned.competitionsToCreate[0].categoryId).toBe(planned.categoriesToCreate[0].id);
    expect(planned.participantsToCreate[0].teamId).toBe(planned.teamsToCreate[0].publicDoc.id);
  });

  it('skips duplicate categories, teams, competitions, and participants cleanly', async () => {
    const workbook = FestivalSetupExportService.buildSampleTemplateWorkbook();
    const buffer = await FestivalSetupExportService.workbookToBuffer(workbook);
    const parsed = await parseSetupWorkbookBuffer(buffer);

    const firstPlan = planBulkImport(parsed, {
      categories: [],
      teams: [],
      competitions: [],
      participants: [],
    });

    const secondPlan = planBulkImport(parsed, {
      categories: firstPlan.categoriesToCreate,
      teams: firstPlan.teamsToCreate.map((t) => t.publicDoc),
      competitions: firstPlan.competitionsToCreate,
      participants: firstPlan.participantsToCreate.map((p, idx) => ({
        ...p,
        bib: `#${1001 + idx}`,
      })),
    });

    expect(secondPlan.preview.canCommit).toBe(true);
    expect(secondPlan.preview.summary.categories.toCreate).toBe(0);
    expect(secondPlan.preview.summary.categories.skippedDuplicates).toBe(2);
    expect(secondPlan.preview.summary.teams.toCreate).toBe(0);
    expect(secondPlan.preview.summary.teams.skippedDuplicates).toBe(2);
    expect(secondPlan.preview.summary.competitions.toCreate).toBe(0);
    expect(secondPlan.preview.summary.competitions.skippedDuplicates).toBe(2);
    expect(secondPlan.preview.summary.participants.toCreate).toBe(0);
    expect(secondPlan.preview.summary.participants.skippedDuplicates).toBe(2);
  });

  it('reports sheet and row errors when references or DOB are invalid', async () => {
    const workbook = FestivalSetupExportService.buildWorkbookFromRows(
      {
        categories: [],
        teams: [],
        competitions: [
          {
            code: 'CMP-99',
            name: 'Essay Writing',
            categoryCode: 'CAT-MISSING',
            categoryName: '',
            type: 'SOLO',
            performanceMode: 'OFF_STAGE',
            groupSize: 1,
            durationMinutes: 60,
            maxEntriesPerTeam: 2,
            criteria: '',
          },
        ],
        participants: [
          {
            name: 'Invalid Student',
            teamCode: 'NO-TEAM',
            teamName: '',
            categoryCode: 'CAT-MISSING',
            categoryName: '',
            classGrade: 'Class 6',
            dob: 'not-a-date',
            place: '',
            phone: '',
            email: '',
            remarks: '',
          },
        ],
      },
      { includeInstructions: false }
    );

    const buffer = await FestivalSetupExportService.workbookToBuffer(workbook);
    const parsed = await parseSetupWorkbookBuffer(buffer);
    const planned = planBulkImport(parsed, {
      categories: [],
      teams: [],
      competitions: [],
      participants: [],
    });

    expect(planned.preview.canCommit).toBe(false);
    expect(planned.preview.errors.length).toBe(2);
    expect(planned.preview.errors[0].sheet).toBe('competitions');
    expect(planned.preview.errors[1].sheet).toBe('participants');
  });

  it('normalizes DOB values and judging criteria strings', () => {
    expect(normalizeDobValue('12-05-2014')).toBe('2014-05-12');
    expect(normalizeDobValue('2011/08/21')).toBe('2011-08-21');
    expect(normalizeDobValue(new Date('2012-03-04T00:00:00.000Z'))).toBe('2012-03-04');

    const parsedCriteria = parseCriteriaString('Melody:40; Rhythm:35; Presentation:25');
    expect(parsedCriteria).toHaveLength(3);
    expect(parsedCriteria[0]).toEqual({ id: 'cr-1', name: 'Melody', maxMarks: 40 });
  });

  it('encrypts/decrypts ERP credentials and maps ERP student records with class rules', () => {
    const encrypted = encryptErpSecret('super-secret-erp-token-1234');
    expect(encrypted).not.toContain('super-secret-erp-token-1234');
    expect(decryptErpSecret(encrypted)).toBe('super-secret-erp-token-1234');

    const records = extractRecordsArray(
      {
        status: 'ok',
        data: {
          students: [
            {
              admissionNo: 'ADM-101',
              fullName: 'Hana Mariam',
              house: 'Red House',
              class: 'Class 6',
              dob: '15-04-2014',
              city: 'Thrissur',
            },
            {
              admissionNo: 'ADM-102',
              fullName: 'Arjun Menon',
              house: 'Blue House',
              class: '9B',
              dob: '2011-01-20',
              city: 'Kochi',
            },
          ],
        },
      },
      'data.students'
    );

    expect(records).toHaveLength(2);
    expect(
      resolveCategoryFromClassRules('Class 6', [
        { matchPattern: '5-7', categoryCodeOrName: 'CAT-JR' },
        { matchPattern: '8,9,10', categoryCodeOrName: 'CAT-SR' },
      ])
    ).toBe('CAT-JR');

    const rows = mapErpRecordsToParticipantRows(records, {
      fieldMapping: {
        externalId: 'admissionNo',
        name: 'fullName',
        team: 'house',
        category: '',
        classGrade: 'class',
        dob: 'dob',
        place: 'city',
        phone: 'phone',
        email: 'email',
        remarks: '',
      },
      teamAliases: {
        'Red House': 'RED',
        'Blue House': 'BLU',
      },
      classToCategoryRules: [
        { matchPattern: '5-7', categoryCodeOrName: 'CAT-JR' },
        { matchPattern: '8-10', categoryCodeOrName: 'CAT-SR' },
      ],
      defaultTeamCode: '',
      defaultCategoryCode: '',
    });

    expect(rows[0]).toMatchObject({
      erpExternalId: 'ADM-101',
      name: 'Hana Mariam',
      teamCode: 'RED',
      categoryCode: 'CAT-JR',
      dob: '2014-04-15',
    });
    expect(rows[1]).toMatchObject({
      erpExternalId: 'ADM-102',
      name: 'Arjun Menon',
      teamCode: 'BLU',
      categoryCode: 'CAT-SR',
      dob: '2011-01-20',
    });

    // Verify deduplication by erpExternalId
    const plan = planBulkImport(
      { categories: [], teams: [], competitions: [], participants: rows, detectedSheets: ['participants'] },
      {
        categories: [
          {
            id: 'cat-1',
            code: 'CAT-JR',
            name: 'Junior',
            ageRange: '',
            classRange: '',
            eligibility: '',
            enrolledCount: 0,
            competitionsCount: 0,
            status: 'ACTIVE',
          },
          {
            id: 'cat-2',
            code: 'CAT-SR',
            name: 'Senior',
            ageRange: '',
            classRange: '',
            eligibility: '',
            enrolledCount: 0,
            competitionsCount: 0,
            status: 'ACTIVE',
          },
        ],
        teams: [
          {
            id: 'team-red',
            code: 'RED',
            name: 'Red House',
            color: '#DC2626',
            zone: 'North',
            managerName: '',
            managerEmail: '',
            managerPhone: '',
            contestantsCount: 0,
            eventsCount: 0,
            totalPoints: 0,
            soloPoints: 0,
            groupPoints: 0,
            rank: 0,
            firstCount: 0,
            secondCount: 0,
            thirdCount: 0,
            portalAccess: false,
          },
          {
            id: 'team-blu',
            code: 'BLU',
            name: 'Blue House',
            color: '#2563EB',
            zone: 'South',
            managerName: '',
            managerEmail: '',
            managerPhone: '',
            contestantsCount: 0,
            eventsCount: 0,
            totalPoints: 0,
            soloPoints: 0,
            groupPoints: 0,
            rank: 0,
            firstCount: 0,
            secondCount: 0,
            thirdCount: 0,
            portalAccess: false,
          },
        ],
        competitions: [],
        participants: [
          {
            id: 'part-existing',
            bib: '#1001',
            name: 'Hana Mariam',
            email: '',
            phone: '',
            teamId: 'team-red',
            teamCode: 'RED',
            teamName: 'Red House',
            categoryId: 'cat-1',
            categoryName: 'Junior',
            classGrade: 'Class 6',
            dob: '2014-04-15',
            photoUrl: '',
            registeredEventIds: [],
            idStatus: 'GENERATED',
            erpExternalId: 'ADM-101',
          },
        ],
      }
    );

    expect(plan.preview.canCommit).toBe(true);
    expect(plan.preview.summary.participants.toCreate).toBe(1);
    expect(plan.preview.summary.participants.skippedDuplicates).toBe(1);
    expect(plan.participantsToCreate[0].name).toBe('Arjun Menon');
  });

  it('validates ERP endpoint URLs safely', () => {
    expect(() => validateErpEndpointUrl('not-a-url')).toThrow();
    expect(validateErpEndpointUrl('https://erp.example.edu/api/students').hostname).toBe('erp.example.edu');
  });

  it('ignores imported competition codes, allows same competition across different categories, and skips only same-category duplicates', async () => {
    const workbook = FestivalSetupExportService.buildWorkbookFromRows({
      categories: [
        { code: 'SEC', name: 'SECONDARY ZONE', ageRange: '', classRange: '', eligibility: '', participantEligibility: 'CATEGORY_ONLY', status: 'ACTIVE' },
        { code: 'MAS', name: 'MASTERS ZONE', ageRange: '', classRange: '', eligibility: '', participantEligibility: 'CATEGORY_ONLY', status: 'ACTIVE' },
        { code: 'GEN', name: 'GENERAL', ageRange: '', classRange: '', eligibility: '', participantEligibility: 'OPEN_TO_ALL', status: 'ACTIVE' },
      ],
      teams: [],
      competitions: [
        { code: 'CMP-01', name: "Tahaddil Qira'ah", categoryCode: 'SEC', categoryName: 'SECONDARY ZONE', type: 'SOLO', performanceMode: 'OFF_STAGE', groupSize: 1, durationMinutes: 90, maxEntriesPerTeam: 15, criteria: '' },
        { code: 'CMP-02', name: 'Translation', categoryCode: 'SEC', categoryName: 'SECONDARY ZONE', type: 'SOLO', performanceMode: 'OFF_STAGE', groupSize: 1, durationMinutes: 90, maxEntriesPerTeam: 15, criteria: '' },
        // Same competition name in a DIFFERENT category must NOT be skipped
        { code: 'CMP-31', name: "Tahaddil Qira'ah", categoryCode: 'MAS', categoryName: 'MASTERS ZONE', type: 'SOLO', performanceMode: 'OFF_STAGE', groupSize: 1, durationMinutes: 90, maxEntriesPerTeam: 10, criteria: '' },
        // Same code CMP-70 in file for two different competitions in GEN must BOTH import with fresh codes
        { code: 'CMP-70', name: 'Close Encounter', categoryCode: 'GEN', categoryName: 'GENERAL', type: 'GROUP', performanceMode: 'STAGE', groupSize: 3, durationMinutes: 90, maxEntriesPerTeam: 2, criteria: '' },
        { code: 'CMP-70', name: 'hifuzl quran ', categoryCode: 'GEN', categoryName: 'GENERAL', type: 'SOLO', performanceMode: 'OFF_STAGE', groupSize: 1, durationMinutes: 90, maxEntriesPerTeam: 20, criteria: '' },
        // True duplicate: same name in SAME category SEC
        { code: 'CMP-99', name: "Tahaddil Qira'ah", categoryCode: 'SEC', categoryName: 'SECONDARY ZONE', type: 'SOLO', performanceMode: 'OFF_STAGE', groupSize: 1, durationMinutes: 90, maxEntriesPerTeam: 15, criteria: '' },
      ],
      participants: [],
    });

    const buffer = await FestivalSetupExportService.workbookToBuffer(workbook);
    const parsed = await parseSetupWorkbookBuffer(buffer);
    const planned = planBulkImport(parsed, {
      categories: [],
      teams: [],
      // Pre-existing competitions already using CMP-01 and CMP-02 with different names
      competitions: [
        {
          id: 'existing-1',
          code: 'CMP-01',
          name: 'Pre-existing Event A',
          categoryId: 'other-cat',
          categoryName: 'Other',
          type: 'SOLO',
          entriesCount: 0,
          stageId: '',
          stageName: '',
          assignedJudges: [],
          status: 'SCHEDULED',
          date: '',
          timeSlot: '',
          durationMinutes: 60,
          maxEntriesPerTeam: 2,
          criteria: [],
        },
        {
          id: 'existing-2',
          code: 'CMP-02',
          name: 'Pre-existing Event B',
          categoryId: 'other-cat',
          categoryName: 'Other',
          type: 'SOLO',
          entriesCount: 0,
          stageId: '',
          stageName: '',
          assignedJudges: [],
          status: 'SCHEDULED',
          date: '',
          timeSlot: '',
          durationMinutes: 60,
          maxEntriesPerTeam: 2,
          criteria: [],
        },
      ],
      participants: [],
    });

    expect(planned.preview.canCommit).toBe(true);
    expect(planned.preview.summary.competitions.toCreate).toBe(5);
    expect(planned.preview.summary.competitions.skippedDuplicates).toBe(1);
    expect(planned.competitionsToCreate.map((c) => c.code)).toEqual([
      'CMP-03',
      'CMP-04',
      'CMP-05',
      'CMP-06',
      'CMP-07',
    ]);
  });

  it('reports encryption configuration readiness accurately in production vs local env', () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevEmu = process.env.FIRESTORE_EMULATOR_HOST;
    const prevErp = process.env.ERP_ENCRYPTION_SECRET;
    const prevQr = process.env.QR_SIGNING_SECRET;
    const prevPart = process.env.PARTICIPANT_SESSION_SECRET;
    const prevBoot = process.env.SUPER_ADMIN_BOOTSTRAP_SECRET;
    const prevPriv = process.env.FIREBASE_ADMIN_PRIVATE_KEY;

    try {
      (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
      delete process.env.FIRESTORE_EMULATOR_HOST;
      delete process.env.ERP_ENCRYPTION_SECRET;
      delete process.env.QR_SIGNING_SECRET;
      delete process.env.PARTICIPANT_SESSION_SECRET;
      delete process.env.SUPER_ADMIN_BOOTSTRAP_SECRET;
      delete process.env.FIREBASE_ADMIN_PRIVATE_KEY;

      expect(ErpIntegrationService.isEncryptionConfigured()).toBe(false);

      process.env.QR_SIGNING_SECRET = 'test-qr-secret-32-chars-minimum-ok';
      expect(ErpIntegrationService.isEncryptionConfigured()).toBe(true);

      delete process.env.QR_SIGNING_SECRET;
      process.env.ERP_ENCRYPTION_SECRET = 'test-erp-secret-32-chars-minimum-ok';
      expect(ErpIntegrationService.isEncryptionConfigured()).toBe(true);
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
      if (prevEmu !== undefined) process.env.FIRESTORE_EMULATOR_HOST = prevEmu;
      else delete process.env.FIRESTORE_EMULATOR_HOST;
      if (prevErp !== undefined) process.env.ERP_ENCRYPTION_SECRET = prevErp;
      else delete process.env.ERP_ENCRYPTION_SECRET;
      if (prevQr !== undefined) process.env.QR_SIGNING_SECRET = prevQr;
      else delete process.env.QR_SIGNING_SECRET;
      if (prevPart !== undefined) process.env.PARTICIPANT_SESSION_SECRET = prevPart;
      else delete process.env.PARTICIPANT_SESSION_SECRET;
      if (prevBoot !== undefined) process.env.SUPER_ADMIN_BOOTSTRAP_SECRET = prevBoot;
      else delete process.env.SUPER_ADMIN_BOOTSTRAP_SECRET;
      if (prevPriv !== undefined) process.env.FIREBASE_ADMIN_PRIVATE_KEY = prevPriv;
      else delete process.env.FIREBASE_ADMIN_PRIVATE_KEY;
    }
  });
});
