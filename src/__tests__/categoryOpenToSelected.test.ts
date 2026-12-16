import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import {
  isParticipantEligibleForCategory,
  resolveCategoryEligibilityPolicy,
  validateOpenToSelectedTargets,
} from '@/domain/eligibility';
import { resolveCategoryChestStarts } from '@/domain/chestNumbering';
import { prepareParticipantPayload } from '@/lib/participantEditor';
import { FestivalSetupExportService } from '@/services/festivalSetupExportService';
import { parseSetupWorkbookBuffer, planBulkImport } from '@/services/festivalBulkImportService';
import type { Category, Participant, Team } from '@/types/fest';

const {
  mockAssertAdmin,
  mockAssertTeamManager,
  mockGetAdminDb,
  mockSyncWorkload,
} = vi.hoisted(() => ({
  mockAssertAdmin: vi.fn(),
  mockAssertTeamManager: vi.fn(),
  mockGetAdminDb: vi.fn(),
  mockSyncWorkload: vi.fn().mockResolvedValue(null),
}));

vi.mock('@/services/authService', () => ({
  AuthService: {
    assertAdmin: mockAssertAdmin,
    assertTeamManager: mockAssertTeamManager,
    verifySession: mockAssertAdmin,
  },
}));

vi.mock('@/lib/firebase/admin', () => ({
  getAdminDb: mockGetAdminDb,
  syncWorkloadIdentityToken: mockSyncWorkload,
}));

import { POST as createCategoryRoute } from '@/app/api/admin/categories/route';
import { PATCH as patchCategoryRoute, DELETE as deleteCategoryRoute } from '@/app/api/admin/categories/[id]/route';
import { RegistrationService } from '@/services/registrationService';

const subJunior: Category = {
  id: 'cat-sj',
  name: 'Sub Junior',
  code: 'CAT-SJ',
  eligibility: 'Std 5-7',
  ageRange: '10-12',
  classRange: '5-7',
  enrolledCount: 0,
  competitionsCount: 0,
  status: 'ACTIVE',
  participantEligibility: 'CATEGORY_ONLY',
  chestNumberStart: 1001,
};

const junior: Category = {
  id: 'cat-jr',
  name: 'Junior',
  code: 'CAT-JR',
  eligibility: 'Std 8-10',
  ageRange: '13-15',
  classRange: '8-10',
  enrolledCount: 0,
  competitionsCount: 0,
  status: 'ACTIVE',
  participantEligibility: 'CATEGORY_ONLY',
  chestNumberStart: 2001,
};

const senior: Category = {
  id: 'cat-sr',
  name: 'Senior',
  code: 'CAT-SR',
  eligibility: 'Std 11-12',
  ageRange: '16-18',
  classRange: '11-12',
  enrolledCount: 0,
  competitionsCount: 0,
  status: 'ACTIVE',
  participantEligibility: 'CATEGORY_ONLY',
  chestNumberStart: 3001,
};

const generalA: Category = {
  id: 'cat-gen-a',
  name: 'General Category A',
  code: 'GEN-A',
  eligibility: 'Sub Junior + Junior',
  ageRange: '10-15',
  classRange: '5-10',
  enrolledCount: 0,
  competitionsCount: 0,
  status: 'ACTIVE',
  participantEligibility: 'OPEN_TO_SELECTED',
  eligibleCategoryIds: ['cat-sj', 'cat-jr'],
};

const generalAll: Category = {
  id: 'cat-gen',
  name: 'General All',
  code: 'GEN-ALL',
  eligibility: 'All',
  ageRange: 'All',
  classRange: 'All',
  enrolledCount: 0,
  competitionsCount: 0,
  status: 'ACTIVE',
  participantEligibility: 'OPEN_TO_ALL',
};

const allCats = [subJunior, junior, senior, generalA, generalAll];

const makeParticipant = (id: string, cat: Category, bib: string): Participant => ({
  id,
  bib,
  name: `Student ${id}`,
  email: '',
  phone: '',
  teamId: 'team-1',
  teamCode: 'T1',
  teamName: 'Team One',
  categoryId: cat.id,
  categoryName: cat.name,
  classGrade: '',
  dob: '2012-01-01',
  photoUrl: '',
  registeredEventIds: [],
  idStatus: 'GENERATED',
});

function createInMemoryFirestore(seed: Record<string, Record<string, unknown>>) {
  const store = new Map<string, Record<string, unknown>>(
    Object.entries(seed).map(([k, v]) => [k, { ...v }])
  );

  const makeSnap = (path: string) => {
    const id = path.split('/').pop() || '';
    const data = store.get(path);
    return {
      exists: Boolean(data),
      id,
      ref: { path },
      data: () => (data ? { ...data } : undefined),
    };
  };

  const makeDocRef = (path: string) => ({
    path,
    id: path.split('/').pop() || '',
    get: async () => makeSnap(path),
    set: async (data: Record<string, unknown>, opts?: { merge?: boolean }) => {
      const prev = opts?.merge ? store.get(path) || {} : {};
      store.set(path, { ...prev, ...data });
    },
    update: async (data: Record<string, unknown>) => {
      const prev = store.get(path) || {};
      const next = { ...prev };
      for (const [k, v] of Object.entries(data)) {
        if (v && typeof v === 'object' && v.constructor?.name === 'DeleteTransform') {
          delete next[k];
        } else {
          next[k] = v;
        }
      }
      store.set(path, next);
    },
    delete: async () => {
      store.delete(path);
    },
  });

  const makeCollectionRef = (colPath: string) => ({
    get: async () => {
      const docs = [...store.entries()]
        .filter(([k]) => {
          const idx = k.lastIndexOf('/');
          return idx > 0 && k.slice(0, idx) === colPath;
        })
        .map(([k]) => makeSnap(k));
      return { empty: docs.length === 0, size: docs.length, docs };
    },
    doc: (id: string) => makeDocRef(`${colPath}/${id}`),
    where: (field: string, op: string, target: unknown) => ({
      get: async () => {
        const docs = [...store.entries()]
          .filter(([k, v]) => {
            const idx = k.lastIndexOf('/');
            if (idx <= 0 || k.slice(0, idx) !== colPath) return false;
            if (op === '==') return v[field] === target;
            if (op === 'array-contains') return Array.isArray(v[field]) && v[field].includes(target);
            return false;
          })
          .map(([k]) => makeSnap(k));
        return { empty: docs.length === 0, size: docs.length, docs };
      },
    }),
  });

  const db = {
    collection: (path: string) => makeCollectionRef(path),
    doc: (path: string) => makeDocRef(path),
    batch: () => {
      const ops: Array<() => Promise<void>> = [];
      return {
        update: (ref: { path: string }, data: Record<string, unknown>) => {
          ops.push(() => makeDocRef(ref.path).update(data));
        },
        delete: (ref: { path: string }) => {
          ops.push(() => makeDocRef(ref.path).delete());
        },
        commit: async () => {
          for (const fn of ops) await fn();
        },
      };
    },
    runTransaction: async <T>(fn: (tx: unknown) => Promise<T>) => {
      const writes: Array<() => Promise<void>> = [];
      const tx = {
        get: async (target: { get: () => Promise<unknown> }) => target.get(),
        set: (ref: { path: string }, data: Record<string, unknown>, opts?: { merge?: boolean }) => {
          writes.push(() => makeDocRef(ref.path).set(data, opts));
        },
        update: (ref: { path: string }, data: Record<string, unknown>) => {
          writes.push(() => makeDocRef(ref.path).update(data));
        },
        create: (ref: { path: string }, data: Record<string, unknown>) => {
          writes.push(() => makeDocRef(ref.path).set(data));
        },
        delete: (ref: { path: string }) => {
          writes.push(() => makeDocRef(ref.path).delete());
        },
      };
      const result = await fn(tx);
      for (const w of writes) await w();
      return result;
    },
  };

  return { db, store };
}

describe('Category Policy: OPEN_TO_SELECTED', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAssertAdmin.mockResolvedValue({ uid: 'admin-1', role: 'ADMIN', festivalId: 'fest-1', festivalSlug: 'fest1' });
    mockAssertTeamManager.mockResolvedValue({ uid: 'tm-1', role: 'TEAM_MANAGER', teamId: 'team-1', festivalId: 'fest-1', festivalSlug: 'fest1' });
  });

  it('enforces CATEGORY_ONLY, OPEN_TO_ALL, and OPEN_TO_SELECTED eligibility boundaries', () => {
    const pSJ = makeParticipant('p-sj', subJunior, '#1001');
    const pJR = makeParticipant('p-jr', junior, '#2001');
    const pSR = makeParticipant('p-sr', senior, '#3001');

    expect(resolveCategoryEligibilityPolicy(generalA)).toBe('OPEN_TO_SELECTED');

    // CATEGORY_ONLY
    expect(isParticipantEligibleForCategory(pSJ, subJunior, allCats)).toBe(true);
    expect(isParticipantEligibleForCategory(pJR, subJunior, allCats)).toBe(false);

    // OPEN_TO_SELECTED (Sub-Junior + Junior)
    expect(isParticipantEligibleForCategory(pSJ, generalA, allCats)).toBe(true);
    expect(isParticipantEligibleForCategory(pJR, generalA, allCats)).toBe(true);
    expect(isParticipantEligibleForCategory(pSR, generalA, allCats)).toBe(false);

    // OPEN_TO_ALL
    expect(isParticipantEligibleForCategory(pSJ, generalAll, allCats)).toBe(true);
    expect(isParticipantEligibleForCategory(pSR, generalAll, allCats)).toBe(true);
  });

  it('does not reserve a 1000-series chest block for OPEN_TO_SELECTED categories and blocks direct participant enrollment', () => {
    const starts = resolveCategoryChestStarts([
      { id: 'cat-sj', name: 'Sub Junior', code: 'CAT-SJ', classRange: '5-7', participantEligibility: 'CATEGORY_ONLY' },
      { id: 'cat-gen-a', name: 'General A', code: 'GEN-A', participantEligibility: 'OPEN_TO_SELECTED', eligibleCategoryIds: ['cat-sj'] },
      { id: 'cat-jr', name: 'Junior', code: 'CAT-JR', classRange: '8-10', participantEligibility: 'CATEGORY_ONLY' },
    ]);
    expect(starts.get('cat-sj')).toBe(1001);
    expect(starts.get('cat-jr')).toBe(2001);
    expect(starts.has('cat-gen-a')).toBe(false);

    const team = { id: 'team-1', code: 'T1', name: 'Team 1', status: 'ACTIVE' } as Team;
    expect(() =>
      prepareParticipantPayload(
        {
          name: 'Test Student',
          place: '',
          email: '',
          phone: '',
          teamId: 'team-1',
          categoryId: 'cat-gen-a',
          classGrade: '',
          dob: '2012-01-01',
          photoUrl: '',
          remarks: '',
        },
        [team],
        allCats,
        null
      )
    ).toThrow(/open competition tier/i);
  });

  it('validates target categories in create/update/delete APIs and cleans up references when a target category changes', async () => {
    const { db, store } = createInMemoryFirestore({
      'festivals/fest-1/categories/cat-sj': { ...subJunior },
      'festivals/fest-1/categories/cat-jr': { ...junior },
      'festivals/fest-1/categories/cat-sr': { ...senior },
    });
    mockGetAdminDb.mockReturnValue(db);

    // Reject empty eligibleCategoryIds
    const badCreate = new NextRequest('http://localhost/api/admin/categories', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'General A',
        code: 'GEN-A',
        participantEligibility: 'OPEN_TO_SELECTED',
        eligibleCategoryIds: [],
      }),
    });
    const badRes = await createCategoryRoute(badCreate);
    expect(badRes.status).toBe(400);

    // Reject non-existent target category ID
    const badTarget = new NextRequest('http://localhost/api/admin/categories', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'General A',
        code: 'GEN-A',
        participantEligibility: 'OPEN_TO_SELECTED',
        eligibleCategoryIds: ['cat-unknown'],
      }),
    });
    expect((await createCategoryRoute(badTarget)).status).toBe(400);

    // Reject self-reference
    const selfTarget = new NextRequest('http://localhost/api/admin/categories', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: 'cat-gen-a',
        name: 'General A',
        code: 'GEN-A',
        participantEligibility: 'OPEN_TO_SELECTED',
        eligibleCategoryIds: ['cat-gen-a', 'cat-sj'],
      }),
    });
    expect((await createCategoryRoute(selfTarget)).status).toBe(400);

    // Create valid OPEN_TO_SELECTED category
    const goodCreate = new NextRequest('http://localhost/api/admin/categories', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: 'cat-gen-a',
        name: 'General A',
        code: 'GEN-A',
        participantEligibility: 'OPEN_TO_SELECTED',
        eligibleCategoryIds: ['cat-sj', 'cat-jr'],
      }),
    });
    const goodRes = await createCategoryRoute(goodCreate);
    expect(goodRes.status).toBe(201);
    expect(store.get('festivals/fest-1/categories/cat-gen-a')?.eligibleCategoryIds).toEqual(['cat-sj', 'cat-jr']);

    // Switching cat-jr to OPEN_TO_ALL cleans cat-jr out of cat-gen-a's eligibleCategoryIds
    const patchJr = new NextRequest('http://localhost/api/admin/categories/cat-jr', {
      method: 'PATCH',
      headers: { Authorization: 'Bearer tok', 'Content-Type': 'application/json' },
      body: JSON.stringify({ participantEligibility: 'OPEN_TO_ALL' }),
    });
    expect((await patchCategoryRoute(patchJr, { params: Promise.resolve({ id: 'cat-jr' }) })).status).toBe(200);
    expect(store.get('festivals/fest-1/categories/cat-gen-a')?.eligibleCategoryIds).toEqual(['cat-sj']);

    // Cannot delete cat-sj because cat-gen-a relies exclusively on it
    const delSj = new NextRequest('http://localhost/api/admin/categories/cat-sj', {
      method: 'DELETE',
      headers: { Authorization: 'Bearer tok' },
    });
    expect((await deleteCategoryRoute(delSj, { params: Promise.resolve({ id: 'cat-sj' }) })).status).toBe(400);
  });

  it('rejects registrations from ineligible categories under OPEN_TO_SELECTED in RegistrationService', async () => {
    const { db } = createInMemoryFirestore({
      'festivals/fest-1/teams/team-1': { id: 'team-1', name: 'Team 1', code: 'T1', status: 'ACTIVE' },
      'festivals/fest-1/categories/cat-sj': { ...subJunior },
      'festivals/fest-1/categories/cat-jr': { ...junior },
      'festivals/fest-1/categories/cat-sr': { ...senior },
      'festivals/fest-1/categories/cat-gen-a': { ...generalA },
      'festivals/fest-1/competitions/comp-gen-a': {
        id: 'comp-gen-a',
        name: 'General Quiz A',
        code: 'CMP-01',
        categoryId: 'cat-gen-a',
        categoryName: 'General Category A',
        type: 'SOLO',
        maxEntriesPerTeam: 2,
        entriesCount: 0,
      },
      'festivals/fest-1/participants/part-sj': { ...makeParticipant('part-sj', subJunior, '#1001') },
      'festivals/fest-1/participants/part-sr': { ...makeParticipant('part-sr', senior, '#3001') },
    });
    mockGetAdminDb.mockReturnValue(db);

    const scope = { festivalId: 'fest-1', slug: 'fest1', isLegacyRoot: false };

    // Senior student rejected for General Category A (Sub-Junior + Junior only)
    await expect(
      RegistrationService.createForTeam('tok', 'team-1', {
        competitionId: 'comp-gen-a',
        participantId: 'part-sr',
      }, scope)
    ).rejects.toThrow(/not eligible/i);

    // Sub-Junior student accepted
    const reg = await RegistrationService.createForTeam('tok', 'team-1', {
      competitionId: 'comp-gen-a',
      participantId: 'part-sj',
    }, scope);
    expect(reg.competitionId).toBe('comp-gen-a');
  });

  it('round-trips OPEN_TO_SELECTED categories through Excel export and bulk import planning', async () => {
    const wb = FestivalSetupExportService.buildWorkbookFromRows({
      categories: [
        { code: 'CAT-SJ', name: 'Sub Junior', ageRange: '', classRange: '5-7', eligibility: '', participantEligibility: 'CATEGORY_ONLY', status: 'ACTIVE' },
        { code: 'CAT-JR', name: 'Junior', ageRange: '', classRange: '8-10', eligibility: '', participantEligibility: 'CATEGORY_ONLY', status: 'ACTIVE' },
        { code: 'GEN-A', name: 'General A', ageRange: '', classRange: '5-10', eligibility: '', participantEligibility: 'OPEN_TO_SELECTED', eligibleCategories: 'CAT-SJ, CAT-JR', status: 'ACTIVE' },
      ],
      teams: [],
      competitions: [],
      participants: [],
    });
    const buffer = await FestivalSetupExportService.workbookToBuffer(wb);
    const parsed = await parseSetupWorkbookBuffer(buffer);
    const planned = planBulkImport(parsed, { categories: [], teams: [], competitions: [], participants: [] });
    expect(planned.preview.canCommit).toBe(true);
    const genAPlanned = planned.categoriesToCreate.find(c => c.code === 'GEN-A');
    const sjId = planned.categoriesToCreate.find(c => c.code === 'CAT-SJ')?.id;
    const jrId = planned.categoriesToCreate.find(c => c.code === 'CAT-JR')?.id;
    expect(genAPlanned?.participantEligibility).toBe('OPEN_TO_SELECTED');
    expect(genAPlanned?.eligibleCategoryIds).toEqual([sjId, jrId]);
    expect(genAPlanned?.chestNumberStart).toBeUndefined();
  });

  it('validates OPEN_TO_SELECTED target helper rejects non-existent and open-tier targets', () => {
    const res = validateOpenToSelectedTargets({
      policy: 'OPEN_TO_SELECTED',
      eligibleCategoryIds: ['cat-gen'],
      selfCategoryId: 'cat-gen-a',
      allCategories: [subJunior, generalAll],
    });
    expect(res.ok).toBe(false);
  });
});
