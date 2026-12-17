import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mockGetParticipantSession = vi.fn();

vi.mock('@/services/participantPortalAuth', () => ({
  getParticipantSession: (...args: unknown[]) => mockGetParticipantSession(...args),
}));

import { GET as participantMeRoute } from '@/app/api/participant/me/route';

type FakeStore = Map<string, Record<string, unknown>>;

function makeQuery(docs: Array<{ id: string; data: Record<string, unknown> }>) {
  return {
    get: async () => ({
      docs: docs.map((item) => ({
        id: item.id,
        data: () => item.data,
      })),
    }),
  };
}

function createFakeDb(store: FakeStore, readLog: string[]) {
  const getCollectionDocs = (colPath: string) => {
    const out: Array<{ id: string; data: Record<string, unknown> }> = [];
    for (const [fullPath, value] of store.entries()) {
      const idx = fullPath.lastIndexOf('/');
      if (idx > 0 && fullPath.slice(0, idx) === colPath) {
        out.push({ id: fullPath.slice(idx + 1), data: value });
      }
    }
    return out;
  };

  return {
    collection: (name: string) => {
      const colPath = name;
      return {
        doc: (docId: string) => ({
          get: async () => {
            const fullPath = `${colPath}/${docId}`;
            readLog.push(fullPath);
            const found = store.get(fullPath);
            return {
              exists: Boolean(found),
              id: docId,
              data: () => found,
            };
          },
          collection: (sub: string) => ({
            doc: (subId: string) => ({
              get: async () => {
                const fullPath = `${colPath}/${docId}/${sub}/${subId}`;
                readLog.push(fullPath);
                const found = store.get(fullPath);
                return {
                  exists: Boolean(found),
                  id: subId,
                  data: () => found,
                };
              },
            }),
          }),
        }),
        where: (field: string, op: string, target: unknown) => {
          const docs = getCollectionDocs(colPath).filter((entry) => {
            const val = entry.data[field];
            if (op === '==') return val === target;
            if (op === 'array-contains') return Array.isArray(val) && val.includes(target);
            return false;
          });
          return makeQuery(docs);
        },
      };
    },
    doc: (fullPath: string) => ({
      get: async () => {
        readLog.push(fullPath);
        const found = store.get(fullPath);
        const id = fullPath.split('/').pop() || '';
        return {
          exists: Boolean(found),
          id,
          data: () => found,
        };
      },
    }),
  };
}

describe('Participant Portal Completed Competition Code Letter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns codeLetter for COMPLETED and PUBLISHED events while hiding and skipping reads for SCHEDULED/LIVE events', async () => {
    const store: FakeStore = new Map();
    const readLog: string[] = [];

    // Registrations
    store.set('registrations/reg-completed', {
      participantId: 'part-1',
      competitionId: 'comp-completed',
      type: 'SOLO',
      status: 'APPROVED',
    });
    store.set('registrations/reg-published', {
      participantId: 'part-1',
      competitionId: 'comp-published',
      type: 'SOLO',
      status: 'APPROVED',
    });
    store.set('registrations/reg-live', {
      participantId: 'part-1',
      competitionId: 'comp-live',
      type: 'SOLO',
      status: 'APPROVED',
    });

    // Competitions
    store.set('competitions/comp-completed', {
      name: 'Essay Writing',
      code: 'C-101',
      scheduleStatus: 'COMPLETED',
    });
    store.set('competitions/comp-published', {
      name: 'Elocution',
      code: 'C-102',
      scheduleStatus: 'SCHEDULED',
    });
    store.set('competitions/comp-live', {
      name: 'Quiz',
      code: 'C-103',
      scheduleStatus: 'LIVE',
    });

    // Results (only comp-published has a PUBLISHED result)
    store.set('results/res-published', {
      competitionId: 'comp-published',
      resultStatus: 'PUBLISHED',
      ranks: [
        {
          registrationId: 'reg-published',
          score: 94,
          grade: 'A+',
          rank: 1,
          officialPoints: 11,
        },
      ],
    });

    // Green Room Assignments
    store.set('greenRoomAssignments/comp-completed_reg-completed', {
      competitionId: 'comp-completed',
      registrationId: 'reg-completed',
      codeLetter: 'c',
    });
    store.set('greenRoomAssignments/comp-published_reg-published', {
      competitionId: 'comp-published',
      registrationId: 'reg-published',
      codeLetter: 'A',
    });
    store.set('greenRoomAssignments/comp-live_reg-live', {
      competitionId: 'comp-live',
      registrationId: 'reg-live',
      codeLetter: 'D',
    });

    mockGetParticipantSession.mockResolvedValue({
      id: 'part-1',
      data: { bib: '#101', name: 'Test Student' },
      db: createFakeDb(store, readLog),
      scope: { festivalId: 'default', isLegacyRoot: true },
    });

    const req = new NextRequest('http://localhost:3000/api/participant/me', { method: 'GET' });
    const res = await participantMeRoute(req);
    expect(res.status).toBe(200);
    const json = await res.json();

    const completedEv = json.events.find((e: { registrationId: string }) => e.registrationId === 'reg-completed');
    const publishedEv = json.events.find((e: { registrationId: string }) => e.registrationId === 'reg-published');
    const liveEv = json.events.find((e: { registrationId: string }) => e.registrationId === 'reg-live');

    expect(completedEv.codeLetter).toBe('C');
    expect(publishedEv.codeLetter).toBe('A');
    expect(liveEv.codeLetter).toBeNull();
    expect(publishedEv.individualPoints).toBe(11);
    expect(json.summary.individualPoints).toBe(11);

    // Never reads greenRoomAssignments for LIVE/SCHEDULED unpublished competitions
    expect(readLog).toContain('greenRoomAssignments/comp-completed_reg-completed');
    expect(readLog).toContain('greenRoomAssignments/comp-published_reg-published');
    expect(readLog).not.toContain('greenRoomAssignments/comp-live_reg-live');
  });
});
