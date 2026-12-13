import { beforeEach, describe, expect, it, vi } from 'vitest';

const harness = vi.hoisted(() => {
  type DocData = Record<string, unknown>;
  const docs = new Map<string, DocData>();
  let transactionCount = 0;
  let fullParticipantsScanCount = 0;

  const makeSnap = (path: string) => ({
    id: path.split('/').at(-1) || '',
    exists: docs.has(path),
    ref: makeDocRef(path),
    data: () => {
      const value = docs.get(path);
      return value ? structuredClone(value) : undefined;
    },
  });

  function makeDocRef(path: string) {
    return {
      __kind: 'doc' as const,
      __path: path,
      id: path.split('/').at(-1) || '',
      get: async () => makeSnap(path),
    };
  }

  function makeQuery(
    path: string,
    filters: Array<{ field: string; value: unknown }> = [],
    maxLimit?: number
  ) {
    return {
      __kind: 'query' as const,
      __path: path,
      doc: (id: string) => makeDocRef(`${path}/${id}`),
      where: (field: string, _op: string, value: unknown) =>
        makeQuery(path, [...filters, { field, value }], maxLimit),
      limit: (n: number) => makeQuery(path, filters, n),
      get: async () => {
        if (path.endsWith('/participants') && filters.length === 0) {
          fullParticipantsScanCount += 1;
        }
        const expectedSegments = path.split('/').length + 1;
        let matched = [...docs.entries()]
          .filter(([key]) => key.startsWith(`${path}/`) && key.split('/').length === expectedSegments)
          .filter(([, data]) => filters.every((f) => data[f.field] === f.value))
          .map(([key]) => makeSnap(key));
        if (typeof maxLimit === 'number') {
          matched = matched.slice(0, maxLimit);
        }
        return {
          docs: matched,
          empty: matched.length === 0,
          size: matched.length,
        };
      },
    };
  }

  const db = {
    collection: (path: string) => makeQuery(path),
    doc: (path: string) => makeDocRef(path),
    getAll: async (...refs: Array<{ __path: string }>) => refs.map((ref) => makeSnap(ref.__path)),
    runTransaction: async <T,>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
      transactionCount += 1;
      const tx = {
        get: async (target: { __kind?: string; get?: () => Promise<unknown> }) => {
          if (typeof target?.get === 'function') {
            return target.get();
          }
          throw new Error('Unsupported target in test transaction');
        },
        set: (ref: { __path: string }, data: DocData, options?: { merge?: boolean }) => {
          const prev = options?.merge ? docs.get(ref.__path) || {} : {};
          docs.set(ref.__path, { ...prev, ...structuredClone(data) });
        },
        create: (ref: { __path: string }, data: DocData) => {
          docs.set(ref.__path, structuredClone(data));
        },
        update: (ref: { __path: string }, data: DocData) => {
          const prev = docs.get(ref.__path) || {};
          docs.set(ref.__path, { ...prev, ...structuredClone(data) });
        },
      };
      return fn(tx);
    },
  };

  return {
    docs,
    db,
    resetCounters: () => {
      transactionCount = 0;
      fullParticipantsScanCount = 0;
    },
    getTransactionCount: () => transactionCount,
    getFullParticipantsScanCount: () => fullParticipantsScanCount,
  };
});

vi.mock('@/lib/firebase/admin', () => ({
  getAdminDb: () => harness.db,
  syncWorkloadIdentityToken: async () => null,
}));
vi.mock('@/services/authService', () => ({
  AuthService: {
    assertTeamManager: vi.fn(async () => ({
      uid: 'mgr-1',
      role: 'TEAM_MANAGER',
      teamId: 'team-1',
      festivalId: 'fest-1',
      festivalSlug: 'fest1',
    })),
    assertAdmin: vi.fn(async () => ({
      uid: 'admin-1',
      role: 'ADMIN',
      festivalId: 'fest-1',
      festivalSlug: 'fest1',
    })),
  },
}));

import { CompetitionScheduleService } from '@/services/competitionScheduleService';
import { ParticipantService } from '@/services/participantService';
import { PublicSnapshotService } from '@/services/publicSnapshotService';
import { GET as getPublicSnapshotRoute } from '@/app/api/public/snapshot/route';
import { getKolkataDateInput } from '@/domain/scheduleStatus';
import { NextRequest } from 'next/server';

describe('Firestore Read & Write Cost Optimizations', () => {
  beforeEach(() => {
    harness.docs.clear();
    harness.resetCounters();
  });

  it('skips transactions in activateDueSlots when today LIVE slots already match LIVE competition status', async () => {
    const now = new Date();
    const today = getKolkataDateInput(now);
    const scope = { festivalId: 'fest-1', slug: 'fest1', isLegacyRoot: false };

    harness.docs.set('festivals/fest-1/competitions/comp-live', {
      id: 'comp-live',
      code: 'CMP-01',
      name: 'Elocution',
      scheduleStatus: 'LIVE',
    });
    harness.docs.set('festivals/fest-1/schedules/sched-live', {
      id: 'sched-live',
      competitionId: 'comp-live',
      date: today,
      startTime: '08:00',
      status: 'LIVE',
    });

    const res = await CompetitionScheduleService.activateDueSlots(now, scope);
    expect(res.activatedSlots).toBe(0);
    expect(res.competitionsMarkedLive).toBe(0);
    expect(harness.getTransactionCount()).toBe(0);
  });

  it('still reconciles LIVE slot if parent competition scheduleStatus drifted back to SCHEDULED', async () => {
    const now = new Date();
    const today = getKolkataDateInput(now);
    const scope = { festivalId: 'fest-1', slug: 'fest1', isLegacyRoot: false };

    harness.docs.set('festivals/fest-1/competitions/comp-drift', {
      id: 'comp-drift',
      code: 'CMP-02',
      name: 'Essay',
      scheduleStatus: 'SCHEDULED',
    });
    harness.docs.set('festivals/fest-1/schedules/sched-drift', {
      id: 'sched-drift',
      competitionId: 'comp-drift',
      date: today,
      startTime: '08:00',
      status: 'LIVE',
    });

    const res = await CompetitionScheduleService.activateDueSlots(now, scope);
    expect(res.competitionsMarkedLive).toBe(1);
    expect(harness.getTransactionCount()).toBe(1);
    expect(harness.docs.get('festivals/fest-1/competitions/comp-drift')?.scheduleStatus).toBe('LIVE');
  });

  it('avoids full participants collection scan when chest counter exists and checks bib collision cleanly', async () => {
    const scope = { festivalId: 'fest-1', slug: 'fest1', isLegacyRoot: false };
    harness.docs.set('festivals/fest-1/teams/team-1', {
      id: 'team-1',
      name: 'Aurora',
      code: 'AUR',
      status: 'ACTIVE',
      contestantsCount: 5,
    });
    harness.docs.set('festivals/fest-1/categories/cat-sr', {
      id: 'cat-sr',
      name: 'Senior',
      code: 'SR',
      status: 'ACTIVE',
      chestNumberStart: 4001,
    });
    harness.docs.set('festivals/fest-1/systemCounters/participantChest_cat-sr', {
      value: 4005,
      categoryId: 'cat-sr',
    });

    const created = await ParticipantService.createForTeam(
      'token-1',
      'team-1',
      {
        name: 'Amina',
        place: 'Kozhikode',
        email: '',
        phone: '',
        categoryId: 'cat-sr',
        categoryName: 'Senior',
        classGrade: '10',
        division: 'A',
        dob: '2008-05-10',
        photoUrl: '',
        registeredEventIds: [],
      },
      scope
    );

    expect(created.bib).toBe('#4006');
    expect(harness.getFullParticipantsScanCount()).toBe(0);
    expect(harness.docs.get('festivals/fest-1/systemCounters/participantChest_cat-sr')?.value).toBe(4006);
  });

  it('builds sanitized public snapshot with CDN Cache-Control headers and zero manager PII', async () => {
    const scope = { festivalId: 'fest-1', slug: 'fest1', isLegacyRoot: false };
    harness.docs.set('festivals/fest-1/settings/publicTheme', {
      festivalName: 'Fest One',
      primaryColor: '#112233',
    });
    harness.docs.set('festivals/fest-1/teams/team-1', {
      id: 'team-1',
      name: 'Aurora',
      code: 'AUR',
      managerEmail: 'secret-manager@example.com',
      managerPhone: '+919999999999',
      totalPoints: 45,
      status: 'ACTIVE',
    });
    harness.docs.set('festivals/fest-1/results/res-cmp-1', {
      id: 'res-cmp-1',
      competitionId: 'cmp-1',
      competitionName: 'Solo Song',
      resultStatus: 'PUBLISHED',
      ranks: [],
    });

    const snapshot = await PublicSnapshotService.getSnapshot(scope);
    expect(snapshot.teams).toHaveLength(1);
    expect(snapshot.teams[0].managerEmail).toBe('');
    expect(snapshot.teams[0].managerPhone).toBe('');
    expect(snapshot.results).toHaveLength(1);

    const req = new NextRequest('http://localhost:3000/api/public/snapshot?festivalId=fest-1');
    const res = await getPublicSnapshotRoute(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('s-maxage=30');
  });
});
