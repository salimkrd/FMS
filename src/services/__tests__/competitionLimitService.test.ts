import { beforeEach, describe, expect, it, vi } from 'vitest';

const harness = vi.hoisted(() => {
  type Data = Record<string, unknown>;
  const documents = new Map<string, Data>();
  let batchCommitCount = 0;
  const clone = <T,>(value: T): T => structuredClone(value);

  const snapshot = (path: string) => ({
    id: path.split('/').at(-1) || '',
    exists: documents.has(path),
    ref: documentReference(path),
    data: () => {
      const value = documents.get(path);
      return value ? clone(value) : undefined;
    },
  });

  function documentReference(path: string) {
    return {
      __path: path,
      id: path.split('/').at(-1) || '',
      get: async () => snapshot(path),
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
    };
  }

  const collection = (path: string) => ({
    __queryPath: path,
    doc: (id: string) => documentReference(path + '/' + id),
    get: async () => {
      const depth = path.split('/').length + 1;
      const docs = [...documents.entries()]
        .filter(([key]) => key.startsWith(path + '/') && key.split('/').length === depth)
        .map(([key]) => snapshot(key));
      return { docs, empty: docs.length === 0, size: docs.length };
    },
  });

  const db = {
    collection,
    doc: (path: string) => documentReference(path),
    batch: () => {
      const ops: Array<() => Promise<void>> = [];
      return {
        update: (reference: { __path: string }, value: Data) => {
          ops.push(() => documentReference(reference.__path).update(value));
        },
        set: (reference: { __path: string }, value: Data, options?: { merge?: boolean }) => {
          ops.push(() => documentReference(reference.__path).set(value, options));
        },
        commit: async () => {
          batchCommitCount += 1;
          for (const op of ops) await op();
        },
      };
    },
  };

  const assertAdmin = vi.fn(async () => ({
    uid: 'admin-fest-a',
    role: 'ADMIN',
    festivalId: 'fest-a',
    festivalSlug: 'festa',
  }));

  return {
    documents,
    db,
    assertAdmin,
    resetBatchCount: () => {
      batchCommitCount = 0;
    },
    getBatchCount: () => batchCommitCount,
  };
});

vi.mock('@/lib/firebase/admin', () => ({ getAdminDb: () => harness.db }));
vi.mock('@/services/authService', () => ({
  AuthService: {
    assertAdmin: harness.assertAdmin,
  },
}));

import { CompetitionLimitService } from '@/services/competitionLimitService';

describe('CompetitionLimitService.applyBulkPerTeamLimit', () => {
  beforeEach(() => {
    harness.documents.clear();
    harness.resetBatchCount();
    harness.assertAdmin.mockClear();

    harness.documents.set('festivals/fest-a/competitions/cmp-1', { id: 'cmp-1', type: 'SOLO', maxEntriesPerTeam: 1 });
    harness.documents.set('festivals/fest-a/competitions/cmp-2', { id: 'cmp-2', type: 'SOLO', maxEntriesPerTeam: 4 });
    harness.documents.set('festivals/fest-a/competitions/cmp-3', { id: 'cmp-3', type: 'GROUP', maxEntriesPerTeam: 1 });
    harness.documents.set('festivals/fest-a/settings/publicTheme', { festivalName: 'Fest A' });

    // Other festival should never be touched
    harness.documents.set('festivals/fest-b/competitions/cmp-b1', { id: 'cmp-b1', type: 'SOLO', maxEntriesPerTeam: 5 });
  });

  it('applies per-team limit to all competitions in the target festival and saves festival default', async () => {
    const result = await CompetitionLimitService.applyBulkPerTeamLimit('tok', {
      maxEntriesPerTeam: 3,
      targetType: 'ALL',
    });

    expect(result).toEqual({
      success: true,
      updatedCount: 3,
      maxEntriesPerTeam: 3,
      targetType: 'ALL',
      defaultUpdated: true,
    });
    expect(harness.documents.get('festivals/fest-a/competitions/cmp-1')?.maxEntriesPerTeam).toBe(3);
    expect(harness.documents.get('festivals/fest-a/competitions/cmp-2')?.maxEntriesPerTeam).toBe(3);
    expect(harness.documents.get('festivals/fest-a/competitions/cmp-3')?.maxEntriesPerTeam).toBe(3);
    expect(harness.documents.get('festivals/fest-a/settings/publicTheme')?.defaultMaxEntriesPerTeam).toBe(3);
    // Isolation verified
    expect(harness.documents.get('festivals/fest-b/competitions/cmp-b1')?.maxEntriesPerTeam).toBe(5);
  });

  it('supports SOLO-only or GROUP-only updates without touching other formats or festival default', async () => {
    const result = await CompetitionLimitService.applyBulkPerTeamLimit('tok', {
      maxEntriesPerTeam: 2,
      targetType: 'SOLO',
    });

    expect(result).toEqual({
      success: true,
      updatedCount: 2,
      maxEntriesPerTeam: 2,
      targetType: 'SOLO',
      defaultUpdated: false,
    });
    expect(harness.documents.get('festivals/fest-a/competitions/cmp-1')?.maxEntriesPerTeam).toBe(2);
    expect(harness.documents.get('festivals/fest-a/competitions/cmp-2')?.maxEntriesPerTeam).toBe(2);
    expect(harness.documents.get('festivals/fest-a/competitions/cmp-3')?.maxEntriesPerTeam).toBe(1);
    expect(harness.documents.get('festivals/fest-a/settings/publicTheme')?.defaultMaxEntriesPerTeam).toBeUndefined();
  });

  it('chunks large competition lists (>450) into multiple Firestore batches cleanly', async () => {
    for (let i = 4; i <= 460; i += 1) {
      harness.documents.set(`festivals/fest-a/competitions/cmp-${i}`, {
        id: `cmp-${i}`,
        type: 'SOLO',
        maxEntriesPerTeam: 1,
      });
    }

    const result = await CompetitionLimitService.applyBulkPerTeamLimit('tok', {
      maxEntriesPerTeam: 2,
      targetType: 'ALL',
    });

    expect(result.updatedCount).toBe(460);
    expect(harness.getBatchCount()).toBe(2);
    expect(harness.documents.get('festivals/fest-a/competitions/cmp-460')?.maxEntriesPerTeam).toBe(2);
  });

  it('rejects invalid limit numbers or unknown target scopes', async () => {
    await expect(
      CompetitionLimitService.applyBulkPerTeamLimit('tok', { maxEntriesPerTeam: 0 })
    ).rejects.toThrow(/Validation Error/i);

    await expect(
      CompetitionLimitService.applyBulkPerTeamLimit('tok', { maxEntriesPerTeam: 2, targetType: 'TEAM' })
    ).rejects.toThrow(/Validation Error/i);
  });
});
