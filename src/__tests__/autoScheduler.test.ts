import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import {
  doesStageMatchCompetitionMode,
  findCompetitionsMissingDuration,
  generateConflictFreeSchedule,
} from '@/domain/autoScheduler';
import type { Competition, Registration, ScheduleSlot, Stage } from '@/types/fest';

const { mockAssertAdmin, mockGetAdminDb, mockSyncWorkload } = vi.hoisted(() => ({
  mockAssertAdmin: vi.fn(),
  mockGetAdminDb: vi.fn(),
  mockSyncWorkload: vi.fn().mockResolvedValue(null),
}));

vi.mock('@/services/authService', () => ({
  AuthService: {
    assertAdmin: mockAssertAdmin,
  },
}));

vi.mock('@/lib/firebase/admin', () => ({
  getAdminDb: mockGetAdminDb,
  syncWorkloadIdentityToken: mockSyncWorkload,
}));

import { POST as autoScheduleRoute } from '@/app/api/admin/schedules/auto-schedule/route';

const makeStage = (id: string, name: string, stageMode: Stage['stageMode']): Stage => ({
  id,
  code: id.toUpperCase(),
  name,
  venue: 'Campus Hall',
  capacity: 300,
  stageMode,
  managerName: '',
  managerPhone: '',
  audioVisualStatus: 'OPERATIONAL',
});

const makeComp = (
  id: string,
  name: string,
  categoryId: string,
  categoryName: string,
  overrides: Partial<Competition> = {}
): Competition => ({
  id,
  code: id.toUpperCase(),
  name,
  categoryId,
  categoryName,
  type: 'SOLO',
  performanceMode: 'STAGE',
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
  ...overrides,
});

const makeSoloReg = (id: string, compId: string, participantId: string): Registration => ({
  id,
  code: `REG-${id}`,
  participantId,
  participantName: participantId,
  teamId: 'team-1',
  teamCode: 'T1',
  teamName: 'Team 1',
  categoryId: 'cat',
  categoryName: 'Cat',
  competitionId: compId,
  competitionName: compId,
  type: 'SOLO',
  chestNumber: '#1001',
  status: 'APPROVED',
  registeredAt: '2026-01-01T00:00:00Z',
});

describe('Conflict-Free Auto Scheduler', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAssertAdmin.mockResolvedValue({ uid: 'admin-1', role: 'ADMIN', festivalId: 'fest-1', festivalSlug: 'fest1' });
  });

  it('filters stages by stageMode (STAGE vs OFF_STAGE vs BOTH)', () => {
    const stageOnly = makeStage('stg-1', 'Main Auditorium', 'STAGE');
    const offStageOnly = makeStage('stg-2', 'Seminar Room', 'OFF_STAGE');
    const bothStage = makeStage('stg-3', 'Multi Hall', 'BOTH');

    const onStageComp = makeComp('c1', 'Mappilappattu', 'cat-jr', 'Junior', { performanceMode: 'STAGE' });
    const offStageComp = makeComp('c2', 'Essay Writing', 'cat-jr', 'Junior', { performanceMode: 'OFF_STAGE' });

    expect(doesStageMatchCompetitionMode(stageOnly, onStageComp)).toBe(true);
    expect(doesStageMatchCompetitionMode(stageOnly, offStageComp)).toBe(false);
    expect(doesStageMatchCompetitionMode(offStageOnly, onStageComp)).toBe(false);
    expect(doesStageMatchCompetitionMode(offStageOnly, offStageComp)).toBe(true);
    expect(doesStageMatchCompetitionMode(bothStage, onStageComp)).toBe(true);
    expect(doesStageMatchCompetitionMode(bothStage, offStageComp)).toBe(true);

    const res = generateConflictFreeSchedule({
      date: '2026-12-20',
      startTime: '09:00',
      endTime: '11:00',
      competitions: [onStageComp, offStageComp],
      stages: [stageOnly, offStageOnly],
      registrations: [],
      existingSchedules: [],
    });

    expect(res.slots).toHaveLength(2);
    expect(res.slots.find(s => s.competitionId === 'c1')?.stageId).toBe('stg-1');
    expect(res.slots.find(s => s.competitionId === 'c2')?.stageId).toBe('stg-2');
  });

  it('flags competitions missing durationMinutes with clear warnings and allows override or fallback', () => {
    const compWithDur = makeComp('c1', 'Speech', 'cat-jr', 'Junior', { durationMinutes: 30 });
    const compNoDur = makeComp('c2', 'Quiz', 'cat-jr', 'Junior', { durationMinutes: undefined });

    const missing = findCompetitionsMissingDuration([compWithDur, compNoDur]);
    expect(missing).toEqual([
      { competitionId: 'c2', competitionCode: 'C2', competitionName: 'Quiz' },
    ]);

    const withoutFallback = generateConflictFreeSchedule({
      date: '2026-12-20',
      startTime: '09:00',
      endTime: '11:00',
      competitions: [compWithDur, compNoDur],
      stages: [makeStage('stg-1', 'Stage 1', 'BOTH')],
      registrations: [],
      existingSchedules: [],
    });
    expect(withoutFallback.warnings.length).toBeGreaterThan(0);
    expect(withoutFallback.missingDurationCompetitions).toHaveLength(1);
    expect(withoutFallback.slots.map(s => s.competitionId)).toEqual(['c1']);
    expect(withoutFallback.unscheduled).toMatchObject([
      { competitionId: 'c2', reason: 'MISSING_DURATION' },
    ]);

    const withFallback = generateConflictFreeSchedule({
      date: '2026-12-20',
      startTime: '09:00',
      endTime: '11:00',
      competitions: [compWithDur, compNoDur],
      stages: [makeStage('stg-1', 'Stage 1', 'BOTH')],
      registrations: [],
      existingSchedules: [],
      fallbackDurationMinutes: 45,
    });
    expect(withFallback.slots).toHaveLength(2);
    expect(withFallback.slots.find(s => s.competitionId === 'c2')?.durationMinutes).toBe(45);
  });

  it('runs Junior & Senior simultaneously while preventing participant overlaps across OPEN_TO_SELECTED and OPEN_TO_ALL (solo & group)', () => {
    const stage1 = makeStage('stg-1', 'Stage 1', 'STAGE');
    const stage2 = makeStage('stg-2', 'Stage 2', 'STAGE');

    const compJunior = makeComp('c-jr', 'Junior Speech', 'cat-jr', 'Junior', { durationMinutes: 60 });
    const compSenior = makeComp('c-sr', 'Senior Speech', 'cat-sr', 'Senior', { durationMinutes: 60 });
    const compGenA = makeComp('c-gen-a', 'General A Quiz (SJ+JR)', 'cat-gen-a', 'General A', {
      durationMinutes: 60,
      type: 'GROUP',
    });
    const compGenAll = makeComp('c-gen-all', 'General All Debate', 'cat-gen', 'General', {
      durationMinutes: 60,
    });

    const registrations: Registration[] = [
      // Junior student p-jr-1 is in Junior Speech AND as a group member in General A (OPEN_TO_SELECTED)
      makeSoloReg('r1', 'c-jr', 'p-jr-1'),
      {
        id: 'r2',
        code: 'REG-r2',
        participantName: 'SJ Leader & Team',
        teamId: 'team-1',
        teamCode: 'T1',
        teamName: 'Team 1',
        categoryId: 'cat-gen-a',
        categoryName: 'General A',
        competitionId: 'c-gen-a',
        competitionName: 'General A Quiz',
        type: 'GROUP',
        chestNumber: 'GRP-1',
        status: 'APPROVED',
        groupLeaderId: 'p-sj-1',
        groupMemberIds: ['p-jr-1'],
        registeredAt: '2026-01-01T00:00:00Z',
      },
      // Senior student p-sr-1 is in Senior Speech AND General All (OPEN_TO_ALL)
      makeSoloReg('r3', 'c-sr', 'p-sr-1'),
      makeSoloReg('r4', 'c-gen-all', 'p-sr-1'),
    ];

    const res = generateConflictFreeSchedule({
      date: '2026-12-20',
      startTime: '09:00',
      endTime: '11:00',
      competitions: [compJunior, compSenior, compGenA, compGenAll],
      stages: [stage1, stage2],
      registrations,
      existingSchedules: [],
    });

    expect(res.slots).toHaveLength(4);
    expect(res.unscheduled).toHaveLength(0);

    const byComp = new Map(res.slots.map(s => [s.competitionId, s]));
    const jr = byComp.get('c-jr')!;
    const sr = byComp.get('c-sr')!;
    const genA = byComp.get('c-gen-a')!;
    const genAll = byComp.get('c-gen-all')!;

    // Junior and Senior have zero overlap, so they can run in parallel at 09:00 on different stages
    expect(jr.stageId).not.toBe(sr.stageId);

    // Overlap check: p-jr-1 cannot have c-jr and c-gen-a overlapping
    const overlaps = (a: typeof jr, b: typeof jr) => a.startMinutes < b.endMinutes && a.endMinutes > b.startMinutes;
    expect(overlaps(jr, genA)).toBe(false);
    // p-sr-1 cannot have c-sr and c-gen-all overlapping
    expect(overlaps(sr, genAll)).toBe(false);
  });

  it('respects existing scheduled slots on the same date for both stage and participant conflicts', () => {
    const stage1 = makeStage('stg-1', 'Stage 1', 'STAGE');
    const stage2 = makeStage('stg-2', 'Stage 2', 'STAGE');
    const compNew = makeComp('c-new', 'Junior Recitation', 'cat-jr', 'Junior', { durationMinutes: 60 });

    const existing: ScheduleSlot[] = [
      {
        id: 'sch-existing',
        competitionId: 'c-existing',
        competitionName: 'Existing Junior Song',
        categoryName: 'Junior',
        type: 'SOLO',
        stageId: 'stg-1',
        stageName: 'Stage 1',
        date: '2026-12-20',
        startTime: '09:00 AM',
        endTime: '10:00 AM',
        status: 'SCHEDULED',
      },
    ];

    const res = generateConflictFreeSchedule({
      date: '2026-12-20',
      startTime: '09:00',
      endTime: '11:00',
      competitions: [compNew],
      stages: [stage1, stage2],
      registrations: [
        makeSoloReg('r1', 'c-existing', 'p-1'),
        makeSoloReg('r2', 'c-new', 'p-1'),
      ],
      existingSchedules: existing,
    });

    expect(res.slots).toHaveLength(1);
    // Even though stage 2 is free at 09:00, p-1 is busy 09:00-10:00 in c-existing, so c-new starts at 10:00!
    expect(res.slots[0].startMinutes).toBe(10 * 60);
    expect(res.slots[0].endMinutes).toBe(11 * 60);
  });

  it('commits conflict-free schedules in festival-scoped /api/admin/schedules/auto-schedule', async () => {
    const written = new Map<string, Record<string, unknown>>();
    const collections: Record<string, Array<{ id: string; data: Record<string, unknown> }>> = {
      'festivals/fest-1/competitions': [
        { id: 'c-1', data: { code: 'CMP-01', name: 'Junior Solo', categoryId: 'cat-jr', categoryName: 'Junior', type: 'SOLO', performanceMode: 'STAGE', durationMinutes: 30 } },
      ],
      'festivals/fest-1/stages': [
        { id: 'stg-1', data: { code: 'STG-01', name: 'Main Stage', stageMode: 'STAGE' } },
      ],
      'festivals/fest-1/registrations': [],
      'festivals/fest-1/schedules': [],
    };

    const makeSnap = (id: string, data: Record<string, unknown>) => ({
      exists: true,
      id,
      data: () => data,
    });

    const db = {
      collection: (path: string) => ({
        get: async () => {
          const list = collections[path] || [];
          return { empty: list.length === 0, size: list.length, docs: list.map(item => makeSnap(item.id, item.data)) };
        },
        where: () => ({
          get: async () => {
            const list = collections[path] || [];
            return { empty: list.length === 0, size: list.length, docs: list.map(item => makeSnap(item.id, item.data)) };
          },
        }),
      }),
      doc: (path: string) => ({ path }),
      runTransaction: async <T>(fn: (tx: unknown) => Promise<T>) => {
        const tx = {
          get: async (q: { get: () => Promise<unknown> }) => q.get(),
          set: (ref: { path: string }, data: Record<string, unknown>) => {
            written.set(ref.path, data);
          },
          delete: () => {},
        };
        return fn(tx);
      },
    };
    mockGetAdminDb.mockReturnValue(db);

    const req = new NextRequest('http://localhost/api/admin/schedules/auto-schedule', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        date: '2026-12-20',
        startTime: '09:00',
        endTime: '11:00',
        stageIds: ['stg-1'],
        competitionIds: ['c-1'],
      }),
    });

    const res = await autoScheduleRoute(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.createdSchedules).toHaveLength(1);
    expect(json.createdSchedules[0]).toMatchObject({
      competitionId: 'c-1',
      stageId: 'stg-1',
      date: '2026-12-20',
      startTime: '09:00 AM',
      endTime: '09:30 AM',
    });
    expect(Array.from(written.keys()).some(k => k.startsWith('festivals/fest-1/schedules/'))).toBe(true);
  });

  it('supports multiple time windows, separate stage/participant buffers, rule toggles, and Warn & Skip missing durations', () => {
    const stg1 = makeStage('stg-1', 'Stage 1', 'STAGE');
    const stg2 = makeStage('stg-2', 'Stage 2', 'STAGE');
    const c1 = makeComp('c1', 'Junior Debate', 'cat-jr', 'Junior', { durationMinutes: 45 });
    const c2 = makeComp('c2', 'Junior Essay', 'cat-jr', 'Junior', { durationMinutes: 45 });
    const cNoDur = makeComp('c3', 'No Duration Item', 'cat-sr', 'Senior', { durationMinutes: undefined });

    const res = generateConflictFreeSchedule({
      date: '2026-12-20',
      timeWindows: [
        { startTime: '09:00', endTime: '09:50' },
        { startTime: '14:00', endTime: '16:00' },
      ],
      competitions: [c1, c2, cNoDur],
      stages: [stg1, stg2],
      registrations: [makeSoloReg('r1', 'c1', 'p1'), makeSoloReg('r2', 'c2', 'p1')],
      judgeAssignments: [
        { competitionId: 'c1', judgeId: 'judge-1' },
        { competitionId: 'c2', judgeId: 'judge-1' },
      ],
      existingSchedules: [],
      stageBufferMinutes: 5,
      participantBufferMinutes: 15,
      allowParallelAcrossStages: false,
      avoidBackToBackSameCategory: true,
      protectEmptyOpenCategoryOverlap: true,
      avoidJudgeOverlap: true,
      missingDurationBehavior: 'WARN_SKIP',
    });

    // c1 fits in 09:00-09:45, c2 cannot fit before 09:50 due to participant/judge/parallel rules -> spills to 14:00!
    // c3 is warned & skipped without blocking c1 & c2.
    expect(res.slots).toHaveLength(2);
    expect(res.unscheduled.map(u => `${u.competitionId}:${u.reason}`)).toEqual(['c3:MISSING_DURATION']);
    const s1 = res.slots.find(s => s.competitionId === 'c1')!;
    const s2 = res.slots.find(s => s.competitionId === 'c2')!;
    expect(s1.startTime).toBe('09:00 AM');
    expect(s2.startTime).toBe('02:00 PM');
  });
});
