import { beforeEach, describe, expect, it, vi } from 'vitest';

const harness = vi.hoisted(() => {
  type Data = Record<string, unknown>;
  type Filter = { field: string; value: unknown };
  const documents = new Map<string, Data>();
  const clone = <T,>(value: T): T => structuredClone(value);

  const snapshot = (path: string) => ({
    id: path.split('/').at(-1) || '',
    exists: documents.has(path),
    data: () => {
      const value = documents.get(path);
      return value ? clone(value) : undefined;
    },
  });

  const documentReference = (path: string) => ({
    __path: path,
    id: path.split('/').at(-1) || '',
    get: async () => snapshot(path),
    create: async (value: Data) => {
      if (documents.has(path)) throw new Error('Document already exists: ' + path);
      documents.set(path, clone(value));
    },
    set: async (value: Data, options?: { merge?: boolean }) => {
      const next = options?.merge
        ? { ...(documents.get(path) || {}), ...clone(value) }
        : clone(value);
      documents.set(path, next);
    },
    update: async (value: Data) => {
      const previous = documents.get(path);
      if (!previous) throw new Error('Document does not exist: ' + path);
      documents.set(path, { ...previous, ...clone(value) });
    },
  });

  const queryReference = (path: string, filters: Filter[] = []) => ({
    __queryPath: path,
    where: (field: string, _operator: string, value: unknown) =>
      queryReference(path, [...filters, { field, value }]),
    get: async () => {
      const depth = path.split('/').length + 1;
      const docs = [...documents.entries()]
        .filter(([key, value]) =>
          key.startsWith(path + '/') &&
          key.split('/').length === depth &&
          filters.every(filter => value[filter.field] === filter.value)
        )
        .map(([key]) => snapshot(key));
      return { docs, empty: docs.length === 0, size: docs.length };
    },
  });

  const collection = (path: string) => ({
    __queryPath: path,
    doc: (id: string) => documentReference(path + '/' + id),
    where: (field: string, _operator: string, value: unknown) =>
      queryReference(path, [{ field, value }]),
    get: async () => queryReference(path).get(),
  });

  const db = {
    collection,
    doc: (path: string) => documentReference(path),
    runTransaction: async <T,>(callback: (transaction: {
      get: (target: { __path?: string; __queryPath?: string; get?: () => Promise<unknown> }) => Promise<unknown>;
      create: (reference: { __path: string }, value: Data) => void;
      update: (reference: { __path: string }, value: Data) => void;
      set: (reference: { __path: string }, value: Data, options?: { merge?: boolean }) => void;
    }) => Promise<T>) => {
      const pendingWrites: Array<() => Promise<void>> = [];
      const transaction = {
        get: async (target: { __path?: string; __queryPath?: string; get?: () => Promise<unknown> }) => {
          if (target.__queryPath && target.get) return target.get();
          return snapshot(target.__path || '');
        },
        create: (reference: { __path: string }, value: Data) => {
          pendingWrites.push(() => documentReference(reference.__path).create(value));
        },
        update: (reference: { __path: string }, value: Data) => {
          pendingWrites.push(() => documentReference(reference.__path).update(value));
        },
        set: (reference: { __path: string }, value: Data, options?: { merge?: boolean }) => {
          pendingWrites.push(() => documentReference(reference.__path).set(value, options));
        },
      };
      const result = await callback(transaction);
      for (const write of pendingWrites) await write();
      return result;
    },
  };

  const assertAdmin = vi.fn(async () => ({ uid: 'admin-1', role: 'ADMIN', festivalId: undefined, festivalSlug: undefined }));
  const assertTeamManager = vi.fn(async (_idToken: string, teamId: string) => ({
    uid: `manager-${teamId}`,
    role: 'TEAM_MANAGER',
    teamId,
    festivalId: undefined,
    festivalSlug: undefined,
  }));

  return { documents, db, assertAdmin, assertTeamManager };
});

vi.mock('@/lib/firebase/admin', () => ({ getAdminDb: () => harness.db }));
vi.mock('@/services/authService', () => ({
  AuthService: {
    assertAdmin: harness.assertAdmin,
    assertTeamManager: harness.assertTeamManager,
  },
}));

import { RegistrationService } from '@/services/registrationService';

function seedSixTeamsScenario() {
  const { documents } = harness;
  documents.clear();

  documents.set('settings/publicTheme', {
    registrationLocked: false,
  });
  documents.set('systemCounters/registrationCode', {
    value: 8820,
  });
  documents.set('categories/cat-senior', {
    id: 'cat-senior',
    name: 'Senior',
    status: 'ACTIVE',
  });
  documents.set('competitions/cmp-solo', {
    id: 'cmp-solo',
    code: 'CMP-01',
    name: 'Extempore Speech',
    categoryId: 'cat-senior',
    categoryName: 'Senior',
    type: 'SOLO',
    entriesCount: 0,
    maxEntriesPerTeam: 2,
    status: 'SCHEDULED',
  });
  documents.set('competitions/cmp-group', {
    id: 'cmp-group',
    code: 'CMP-02',
    name: 'Group Song',
    categoryId: 'cat-senior',
    categoryName: 'Senior',
    type: 'GROUP',
    groupSize: 2,
    entriesCount: 0,
    maxEntriesPerTeam: 2,
    status: 'SCHEDULED',
  });

  for (let teamIndex = 1; teamIndex <= 6; teamIndex += 1) {
    const teamId = `team-${teamIndex}`;
    documents.set(`teams/${teamId}`, {
      id: teamId,
      code: `T${teamIndex}`,
      name: `Team ${teamIndex}`,
      status: 'ACTIVE',
    });

    // 6 eligible participants per team so both SOLO (2+1) and GROUP (2 groups of 2 + 1 extra) can be tested
    for (let pIndex = 1; pIndex <= 6; pIndex += 1) {
      const pid = `${teamId}-p${pIndex}`;
      documents.set(`participants/${pid}`, {
        id: pid,
        name: `Team ${teamIndex} Student ${pIndex}`,
        teamId,
        categoryId: 'cat-senior',
        categoryName: 'Senior',
        bib: `${teamIndex}0${pIndex}`,
        registeredEventIds: [],
      });
    }
  }
}

describe('RegistrationService per-team maxEntriesPerTeam enforcement', () => {
  beforeEach(() => {
    seedSixTeamsScenario();
    harness.assertAdmin.mockClear();
    harness.assertTeamManager.mockClear();
  });

  it('allows all 6 teams to register 2 SOLO participants each (12 total) and rejects the 3rd from any team', async () => {
    for (let teamIndex = 1; teamIndex <= 6; teamIndex += 1) {
      const teamId = `team-${teamIndex}`;
      const created = await RegistrationService.createManyForTeam('tok', teamId, {
        competitionId: 'cmp-solo',
        participantIds: [`${teamId}-p1`, `${teamId}-p2`],
      });
      expect(created).toHaveLength(2);
    }

    const compDoc = harness.documents.get('competitions/cmp-solo');
    expect(compDoc?.entriesCount).toBe(12);

    await expect(
      RegistrationService.createManyForTeam('tok', 'team-1', {
        competitionId: 'cmp-solo',
        participantIds: ['team-1-p3'],
      })
    ).rejects.toThrow(/register up to 2 entries/i);

    await expect(
      RegistrationService.createManyForTeam('tok', 'team-6', {
        competitionId: 'cmp-solo',
        participantIds: ['team-6-p3'],
      })
    ).rejects.toThrow(/register up to 2 entries/i);
  });

  it('allows all 6 teams to register 2 GROUP entries each (12 total) and rejects the 3rd group from any team', async () => {
    for (let teamIndex = 1; teamIndex <= 6; teamIndex += 1) {
      const teamId = `team-${teamIndex}`;
      const group1 = await RegistrationService.createManyForTeam('tok', teamId, {
        competitionId: 'cmp-group',
        groupLeaderIds: [`${teamId}-p1`],
        groupMemberIds: [`${teamId}-p2`],
      });
      const group2 = await RegistrationService.createManyForTeam('tok', teamId, {
        competitionId: 'cmp-group',
        groupLeaderIds: [`${teamId}-p3`],
        groupMemberIds: [`${teamId}-p4`],
      });
      expect(group1).toHaveLength(1);
      expect(group2).toHaveLength(1);
    }

    const compDoc = harness.documents.get('competitions/cmp-group');
    expect(compDoc?.entriesCount).toBe(12);

    await expect(
      RegistrationService.createManyForTeam('tok', 'team-3', {
        competitionId: 'cmp-group',
        groupLeaderIds: ['team-3-p5'],
        groupMemberIds: ['team-3-p6'],
      })
    ).rejects.toThrow(/register up to 2 entries/i);
  });

  it('frees a team slot when rejected and blocks re-approving once that team hits its per-team limit again', async () => {
    const firstBatch = await RegistrationService.createManyForTeam('tok', 'team-1', {
      competitionId: 'cmp-solo',
      participantIds: ['team-1-p1', 'team-1-p2'],
    });
    const rejectedId = firstBatch[0].id;

    // Rejecting team-1's first registration frees 1 slot for team-1
    await RegistrationService.updateRegistrationStatus('admin-tok', rejectedId, 'REJECTED');

    // Another student from team-1 can now take that freed slot (team-1 now has 2 active: p2 + p3)
    const replacement = await RegistrationService.createManyForTeam('tok', 'team-1', {
      competitionId: 'cmp-solo',
      participantIds: ['team-1-p3'],
    });
    expect(replacement).toHaveLength(1);

    // Team-2 is completely unaffected and can register its own 2 entries
    const team2Batch = await RegistrationService.createManyForTeam('tok', 'team-2', {
      competitionId: 'cmp-solo',
      participantIds: ['team-2-p1', 'team-2-p2'],
    });
    expect(team2Batch).toHaveLength(2);

    // Re-activating the rejected registration for team-1 must be blocked since team-1 already has 2 active
    await expect(
      RegistrationService.updateRegistrationStatus('admin-tok', rejectedId, 'APPROVED')
    ).rejects.toThrow(/register up to 2 entries/i);
  });
});
