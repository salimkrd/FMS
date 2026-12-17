import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  allocateBatchRandomCodeLetters,
  getNextContiguousCodeLetter,
  getRandomAvailableCodeLetter,
} from '@/services/greenRoomCodeAllocator';
import { indexToCodeLetter } from '@/domain/greenRoom';

const {
  mockAssertAdminOrGreenRoom,
  mockVerifySession,
  mockGetAdminDb,
  mockSyncWorkload,
} = vi.hoisted(() => ({
  mockAssertAdminOrGreenRoom: vi.fn(),
  mockVerifySession: vi.fn(),
  mockGetAdminDb: vi.fn(),
  mockSyncWorkload: vi.fn().mockResolvedValue(null),
}));

vi.mock('@/services/authService', () => ({
  AuthService: {
    assertAdminOrGreenRoom: mockAssertAdminOrGreenRoom,
    verifySession: mockVerifySession,
  },
}));

vi.mock('@/lib/firebase/admin', () => ({
  getAdminDb: mockGetAdminDb,
  syncWorkloadIdentityToken: mockSyncWorkload,
}));

import { GreenRoomService } from '@/services/greenRoomService';
import { RegistrationService } from '@/services/registrationService';

interface FilterCond {
  field: string;
  op: string;
  target: unknown;
}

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
      store.set(path, { ...prev, ...data });
    },
    delete: async () => {
      store.delete(path);
    },
  });

  const buildQuery = (colPath: string, filters: FilterCond[], limitNum?: number) => ({
    where: (field: string, op: string, target: unknown) =>
      buildQuery(colPath, [...filters, { field, op, target }], limitNum),
    limit: (n: number) => buildQuery(colPath, filters, n),
    get: async () => {
      let entries = [...store.entries()].filter(([k, v]) => {
        const idx = k.lastIndexOf('/');
        if (idx <= 0 || k.slice(0, idx) !== colPath) return false;
        return filters.every(({ field, op, target }) => {
          if (op === '==') return v[field] === target;
          if (op === 'array-contains') return Array.isArray(v[field]) && v[field].includes(target);
          return false;
        });
      });
      if (typeof limitNum === 'number') {
        entries = entries.slice(0, limitNum);
      }
      const docs = entries.map(([k]) => makeSnap(k));
      return { empty: docs.length === 0, size: docs.length, docs };
    },
  });

  const makeCollectionRef = (colPath: string) => ({
    ...buildQuery(colPath, []),
    doc: (id: string) => makeDocRef(`${colPath}/${id}`),
    add: async (data: Record<string, unknown>) => {
      const id = `auto-${store.size + 1}`;
      const path = `${colPath}/${id}`;
      store.set(path, { ...data });
      return makeDocRef(path);
    },
  });

  const db = {
    collection: (path: string) => makeCollectionRef(path),
    doc: (path: string) => makeDocRef(path),
    batch: () => {
      const ops: Array<() => Promise<void>> = [];
      return {
        set: (ref: { path: string }, data: Record<string, unknown>, opts?: { merge?: boolean }) => {
          ops.push(() => makeDocRef(ref.path).set(data, opts));
        },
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
        delete: (ref: { path: string }) => {
          writes.push(() => makeDocRef(ref.path).delete());
        },
      };
      const result = await fn(tx);
      for (const fnWrite of writes) await fnWrite();
      return result;
    },
  };

  return { store, db };
}

const FEST_ID = 'fest-alpha';
const COMP_ID = 'comp-elocution';
const SCOPE = { festivalId: FEST_ID, slug: 'alpha', isLegacyRoot: false };

function buildTenContestantsSeed(): Record<string, Record<string, unknown>> {
  const seed: Record<string, Record<string, unknown>> = {
    [`festivals/${FEST_ID}/competitions/${COMP_ID}`]: {
      id: COMP_ID,
      code: 'ELC-01',
      name: 'Malayalam Elocution',
      categoryId: 'cat-sr',
      categoryName: 'Senior',
      stageId: 'stg-1',
      stageName: 'Main Stage',
      type: 'SOLO',
      entriesCount: 10,
      status: 'SCHEDULED',
    },
  };

  for (let i = 1; i <= 10; i++) {
    const regId = `reg-${i}`;
    const partId = `part-${i}`;
    const chest = `300${i}`;
    seed[`festivals/${FEST_ID}/participants/${partId}`] = {
      id: partId,
      bib: chest,
      name: `Contestant ${i}`,
      teamId: 'team-a',
      teamCode: 'TA',
      teamName: 'Team Alpha',
      categoryId: 'cat-sr',
      categoryName: 'Senior',
      registeredEventIds: [COMP_ID],
    };
    seed[`festivals/${FEST_ID}/registrations/${regId}`] = {
      id: regId,
      code: `REG-${i}`,
      competitionId: COMP_ID,
      competitionCode: 'ELC-01',
      competitionName: 'Malayalam Elocution',
      categoryId: 'cat-sr',
      categoryName: 'Senior',
      type: 'SOLO',
      participantId: partId,
      participantName: `Contestant ${i}`,
      teamId: 'team-a',
      teamCode: 'TA',
      teamName: 'Team Alpha',
      chestNumber: chest,
      bib: chest,
      groupMembers: [],
      groupMemberIds: [],
      status: 'APPROVED',
    };
  }

  return seed;
}

describe('Two-Stage Green Room Workflow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAssertAdminOrGreenRoom.mockResolvedValue({
      uid: 'staff-1',
      email: 'greenroom@festio.test',
      role: 'GREEN_ROOM_STAFF',
      festivalId: FEST_ID,
      festivalSlug: 'alpha',
    });
    mockVerifySession.mockResolvedValue({
      uid: 'admin-1',
      email: 'admin@festio.test',
      role: 'ADMIN',
      festivalId: FEST_ID,
      festivalSlug: 'alpha',
    });
  });

  it('enforces exact A..H gap-free pool bounds in Fisher-Yates batch shuffle and Spin Wheel', () => {
    // 8 out of 10 reported => pool strictly A..H (indices 0..7)
    const batch = allocateBatchRandomCodeLetters(8, [], 8);
    expect(batch).toHaveLength(8);
    expect(new Set(batch)).toEqual(new Set(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']));

    // Spin Wheel sequential draws from 8-contestant pool never exceed H
    const used: string[] = [];
    for (let i = 0; i < 8; i++) {
      const code = getRandomAvailableCodeLetter(used, 8);
      expect(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']).toContain(code);
      used.push(code);
    }
    expect(new Set(used).size).toBe(8);
    expect(() => getRandomAvailableCodeLetter(used, 8)).toThrow(/already been assigned/i);

    // Option A late arrival after A..H returns exact next contiguous letter I
    const next = getNextContiguousCodeLetter(used, 8);
    expect(next).toEqual({ codeLetter: 'I', codeIndex: 8, nextReportedCount: 9 });
  });

  it('Stage 1 stores only greenRoomReports (never greenRoomAssignments) and blocks registration deletion while reported', async () => {
    const { store, db } = createInMemoryFirestore(buildTenContestantsSeed());
    mockGetAdminDb.mockReturnValue(db);

    const reportRes = await GreenRoomService.toggleParticipantReport({
      competitionId: COMP_ID,
      participantIdentifier: 'reg-1',
      action: 'REPORT',
      method: 'CHECKLIST',
      operatorIdToken: 'token',
      scope: SCOPE,
    });
    expect(reportRes.reported).toBe(true);
    expect(store.has(`festivals/${FEST_ID}/greenRoomReports/${COMP_ID}_reg-1`)).toBe(true);
    // Judges never read partial/uncoded entries because greenRoomAssignments stays empty!
    expect(store.has(`festivals/${FEST_ID}/greenRoomAssignments/${COMP_ID}_reg-1`)).toBe(false);

    // Registration lock listing & deletion block while Stage 1 reported
    const lockedIds = await RegistrationService.getLockedRegistrationIds('token', SCOPE);
    expect(lockedIds).toContain('reg-1');
    await expect(RegistrationService.deleteRegistration('token', 'reg-1', SCOPE)).rejects.toThrow(/Reported/i);

    // Undo removes the greenRoomReports document cleanly, unblocking deletion
    const undoRes = await GreenRoomService.toggleParticipantReport({
      competitionId: COMP_ID,
      participantIdentifier: 'reg-1',
      action: 'UNDO',
      method: 'CHECKLIST',
      operatorIdToken: 'token',
      scope: SCOPE,
    });
    expect(undoRes.reported).toBe(false);
    expect(store.has(`festivals/${FEST_ID}/greenRoomReports/${COMP_ID}_reg-1`)).toBe(false);

    const lockedAfterUndo = await RegistrationService.getLockedRegistrationIds('token', SCOPE);
    expect(lockedAfterUndo).not.toContain('reg-1');
  });

  it('locks 8/10 reported to A..H, supports Batch & Spin Wheel within A..H, and admits late arrival as I', async () => {
    const { store, db } = createInMemoryFirestore(buildTenContestantsSeed());
    mockGetAdminDb.mockReturnValue(db);

    // Report 8 out of 10 contestants
    for (let i = 1; i <= 8; i++) {
      await GreenRoomService.toggleParticipantReport({
        competitionId: COMP_ID,
        participantIdentifier: `reg-${i}`,
        action: 'REPORT',
        method: 'CHECKLIST',
        operatorIdToken: 'token',
        scope: SCOPE,
      });
    }

    const lockRes = await GreenRoomService.finishReportingAndLockPool({
      competitionId: COMP_ID,
      operatorIdToken: 'token',
      scope: SCOPE,
    });
    expect(lockRes.reportingStatus).toBe('REPORTING_CLOSED');
    expect(lockRes.reportedCount).toBe(8);
    expect(lockRes.poolRangeLabel).toBe('A..H');

    // Individual Spin Wheel assigns 1 reported contestant strictly from A..H
    const spin1 = await GreenRoomService.allocateSingleReportedCodeLetter({
      competitionId: COMP_ID,
      registrationId: 'reg-1',
      operatorIdToken: 'token',
      scope: SCOPE,
    });
    expect(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']).toContain(spin1.assignment.codeLetter);
    expect(spin1.reportingStatus).toBe('REPORTING_CLOSED');

    // Batch Random Shuffle allocates remaining 7 contestants strictly to the remaining A..H slots
    const batchRes = await GreenRoomService.allocateAllReportedCodeLetters({
      competitionId: COMP_ID,
      operatorIdToken: 'token',
      scope: SCOPE,
    });
    expect(batchRes.reportingStatus).toBe('CODES_ALLOCATED');
    expect(batchRes.newlyAssignedCount).toBe(7);
    expect(batchRes.assignedCount).toBe(8);
    expect(batchRes.assignments.map(a => a.codeLetter)).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);

    // Snapshot before late arrival
    const previousCodesByReg = new Map(
      batchRes.assignments.map(a => [a.registrationId, a.codeLetter])
    );

    // Option A Late Arrival: reg-9 enters after closing -> receives exact next letter 'I', pool -> 9
    const lateRes = await GreenRoomService.admitLateArrivalAndAssignNextCode({
      competitionId: COMP_ID,
      participantIdentifier: 'reg-9',
      operatorIdToken: 'token',
      scope: SCOPE,
    });
    expect(lateRes.assignment.codeLetter).toBe('I');
    expect(lateRes.reportedCount).toBe(9);
    expect(store.has(`festivals/${FEST_ID}/greenRoomReports/${COMP_ID}_reg-9`)).toBe(true);

    // Verify zero invalidation: A..H assignments for reg-1..reg-8 are unchanged!
    for (const [regId, originalCode] of previousCodesByReg.entries()) {
      const saved = store.get(`festivals/${FEST_ID}/greenRoomAssignments/${COMP_ID}_${regId}`);
      expect(saved?.codeLetter).toBe(originalCode);
    }

    // Verify reg-10 was never assigned any Code Letter
    expect(store.has(`festivals/${FEST_ID}/greenRoomAssignments/${COMP_ID}_reg-10`)).toBe(false);
    expect(indexToCodeLetter(8)).toBe('I');
  });

  it('blocks late arrivals and reopen reporting once Judge marking starts, and allows confirmed reopen before marking', async () => {
    const { store, db } = createInMemoryFirestore(buildTenContestantsSeed());
    mockGetAdminDb.mockReturnValue(db);

    for (let i = 1; i <= 4; i++) {
      await GreenRoomService.toggleParticipantReport({
        competitionId: COMP_ID,
        participantIdentifier: `reg-${i}`,
        action: 'REPORT',
        method: 'CHECKLIST',
        operatorIdToken: 'token',
        scope: SCOPE,
      });
    }
    await GreenRoomService.finishReportingAndLockPool({
      competitionId: COMP_ID,
      operatorIdToken: 'token',
      scope: SCOPE,
    });
    await GreenRoomService.allocateAllReportedCodeLetters({
      competitionId: COMP_ID,
      operatorIdToken: 'token',
      scope: SCOPE,
    });

    // Reopen requires explicit confirmation when codes exist
    await expect(
      GreenRoomService.reopenReporting({
        competitionId: COMP_ID,
        confirmClearCodes: false,
        operatorIdToken: 'token',
        scope: SCOPE,
      })
    ).rejects.toThrow(/Confirmation Required/i);

    // Reopen succeeds before Judge marking starts when confirmed, clearing un-judged assignments
    const reopenOk = await GreenRoomService.reopenReporting({
      competitionId: COMP_ID,
      confirmClearCodes: true,
      operatorIdToken: 'token',
      scope: SCOPE,
    });
    expect(reopenOk.reportingStatus).toBe('OPEN');
    expect(reopenOk.clearedAssignmentsCount).toBe(4);
    expect(store.has(`festivals/${FEST_ID}/greenRoomAssignments/${COMP_ID}_reg-1`)).toBe(false);

    // Re-lock and re-allocate, then simulate Judge starting draft marking
    await GreenRoomService.finishReportingAndLockPool({
      competitionId: COMP_ID,
      operatorIdToken: 'token',
      scope: SCOPE,
    });
    await GreenRoomService.allocateAllReportedCodeLetters({
      competitionId: COMP_ID,
      operatorIdToken: 'token',
      scope: SCOPE,
    });

    store.set(`festivals/${FEST_ID}/markEntries/${COMP_ID}_judge-1`, {
      competitionId: COMP_ID,
      judgeId: 'judge-1',
      status: 'DRAFT',
      scores: { A: { total: 85 } },
    });

    // Both Late Arrival and Reopen Reporting are strictly locked once judge draft marking exists!
    await expect(
      GreenRoomService.admitLateArrivalAndAssignNextCode({
        competitionId: COMP_ID,
        participantIdentifier: 'reg-5',
        operatorIdToken: 'token',
        scope: SCOPE,
      })
    ).rejects.toThrow(/Lock Error/i);

    await expect(
      GreenRoomService.reopenReporting({
        competitionId: COMP_ID,
        confirmClearCodes: true,
        operatorIdToken: 'token',
        scope: SCOPE,
      })
    ).rejects.toThrow(/Lock Error/i);
  });

  it('treats pre-migration competitions with existing greenRoomAssignments and no counter status as Stage 2 CODES_ALLOCATED', async () => {
    const seed = buildTenContestantsSeed();
    seed[`festivals/${FEST_ID}/greenRoomAssignments/${COMP_ID}_reg-1`] = {
      id: `${COMP_ID}_reg-1`,
      competitionId: COMP_ID,
      registrationId: 'reg-1',
      participantId: 'part-1',
      participantName: 'Contestant 1',
      teamId: 'team-a',
      teamCode: 'TA',
      teamName: 'Team Alpha',
      chestNumber: '3001',
      type: 'SOLO',
      groupMembers: [],
      groupMemberIds: [],
      codeLetter: 'A',
      codeIndex: 0,
      status: 'CHECKED_IN',
      checkedInAt: '2026-12-17T00:00:00.000Z',
    };
    const { db } = createInMemoryFirestore(seed);
    mockGetAdminDb.mockReturnValue(db);

    const state = await GreenRoomService.getTwoStageDeskState({
      competitionId: COMP_ID,
      operatorIdToken: 'token',
      scope: SCOPE,
    });
    expect(state.reportingStatus).toBe('CODES_ALLOCATED');
    expect(state.reportedCount).toBe(1);
    expect(state.assignments).toHaveLength(1);

    const late = await GreenRoomService.admitLateArrivalAndAssignNextCode({
      competitionId: COMP_ID,
      participantIdentifier: 'reg-2',
      operatorIdToken: 'token',
      scope: SCOPE,
    });
    expect(late.assignment.codeLetter).toBe('B');
    expect(late.reportedCount).toBe(2);
  });
});
