import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { POST as resultActionHandler } from '../results/[id]/route';
import { POST as bulkPublishHandler } from '../results/publish/route';
import { AuthService } from '@/services/authService';
import { PointsLedgerService } from '@/services/pointsLedgerService';
import { getAdminDb } from '@/lib/firebase/admin';

vi.mock('@/services/authService', () => ({
  AuthService: {
    assertAdmin: vi.fn(),
  },
}));

vi.mock('@/services/pointsLedgerService', () => ({
  PointsLedgerService: {
    publishResultPoints: vi.fn(),
    publishResultsPoints: vi.fn(),
    reverseResultPoints: vi.fn(),
  },
}));

vi.mock('@/services/judgeService', () => ({
  JudgeService: {
    refreshResultForCompetition: vi.fn(),
  },
}));

vi.mock('@/lib/firebase/admin', () => ({
  syncWorkloadIdentityToken: vi.fn().mockResolvedValue(null),
  getAdminDb: vi.fn(),
}));

function buildMockDb(resultRecord: Record<string, unknown> | null) {
  const update = vi.fn().mockResolvedValue(undefined);
  const get = vi.fn().mockResolvedValue(
    resultRecord
      ? { exists: true, id: 'res-1', data: () => resultRecord }
      : { exists: false, id: 'res-1', data: () => undefined }
  );
  const docRef = { get, update };
  const collectionRef = { doc: vi.fn().mockReturnValue(docRef) };
  const db = {
    doc: vi.fn().mockReturnValue(docRef),
    collection: vi.fn().mockReturnValue(collectionRef),
  };
  return { db, update, get };
}

describe('Admin Results Announcement Tracking API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(AuthService.assertAdmin).mockResolvedValue({
      uid: 'admin-1',
      email: 'admin@test.com',
      role: 'ADMIN',
      festivalId: 'fest-1',
      festivalSlug: 'fest-1',
    });
  });

  it('rejects unauthenticated ANNOUNCE requests with 401', async () => {
    const req = new NextRequest('http://localhost/api/admin/results/res-1', {
      method: 'POST',
      body: JSON.stringify({ action: 'ANNOUNCE' }),
    });
    const res = await resultActionHandler(req, { params: Promise.resolve({ id: 'res-1' }) });
    expect(res.status).toBe(401);
  });

  it('rejects ANNOUNCE when result is still READY_FOR_REVIEW', async () => {
    const { db, update } = buildMockDb({
      resultStatus: 'READY_FOR_REVIEW',
      competitionId: 'cmp-1',
      type: 'SOLO',
      ranks: [],
    });
    vi.mocked(getAdminDb).mockReturnValue(db as unknown as ReturnType<typeof getAdminDb>);

    const req = new NextRequest('http://localhost/api/admin/results/res-1', {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'ANNOUNCE' }),
    });
    const res = await resultActionHandler(req, { params: Promise.resolve({ id: 'res-1' }) });
    expect(res.status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });

  it('marks READY_TO_PUBLISH and PUBLISHED results as announced with timestamp and actor', async () => {
    for (const status of ['READY_TO_PUBLISH', 'PUBLISHED'] as const) {
      const { db, update } = buildMockDb({
        resultStatus: status,
        competitionId: 'cmp-1',
        type: 'SOLO',
        ranks: [],
      });
      vi.mocked(getAdminDb).mockReturnValue(db as unknown as ReturnType<typeof getAdminDb>);

      const req = new NextRequest('http://localhost/api/admin/results/res-1', {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'ANNOUNCE' }),
      });
      const res = await resultActionHandler(req, { params: Promise.resolve({ id: 'res-1' }) });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.announced).toBe(true);
      expect(body.announcedBy).toBe('admin-1');
      expect(typeof body.announcedAt).toBe('string');
      expect(update).toHaveBeenCalledWith(
        expect.objectContaining({
          announced: true,
          announcedBy: 'admin-1',
          announcedAt: body.announcedAt,
        })
      );
    }
  });

  it('clears announcement fields on UNANNOUNCE', async () => {
    const { db, update } = buildMockDb({
      resultStatus: 'PUBLISHED',
      announced: true,
      competitionId: 'cmp-1',
      type: 'SOLO',
      ranks: [],
    });
    vi.mocked(getAdminDb).mockReturnValue(db as unknown as ReturnType<typeof getAdminDb>);

    const req = new NextRequest('http://localhost/api/admin/results/res-1', {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'UNANNOUNCE' }),
    });
    const res = await resultActionHandler(req, { params: Promise.resolve({ id: 'res-1' }) });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ success: true, announced: false, announcedAt: null, announcedBy: null });
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        announced: false,
        announcedAt: null,
        announcedBy: null,
      })
    );
  });

  it('forwards markAnnounced flag during single PUBLISH and bulk publish', async () => {
    const { db } = buildMockDb({
      resultStatus: 'READY_TO_PUBLISH',
      competitionId: 'cmp-1',
      competitionCode: 'C1',
      competitionName: 'Speech',
      type: 'SOLO',
      ranks: [{ registrationId: 'r1', rank: 1, grade: 'A', score: 90 }],
    });
    vi.mocked(getAdminDb).mockReturnValue(db as unknown as ReturnType<typeof getAdminDb>);
    vi.mocked(PointsLedgerService.publishResultPoints).mockResolvedValue({ success: true, entriesCommitted: 1 });
    vi.mocked(PointsLedgerService.publishResultsPoints).mockResolvedValue({
      success: true,
      resultsPublished: 1,
      entriesCommitted: 1,
    });

    const singleReq = new NextRequest('http://localhost/api/admin/results/res-1', {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'PUBLISH', markAnnounced: true }),
    });
    const singleRes = await resultActionHandler(singleReq, { params: Promise.resolve({ id: 'res-1' }) });
    expect(singleRes.status).toBe(200);
    expect(PointsLedgerService.publishResultPoints).toHaveBeenCalledWith(
      expect.objectContaining({ resultId: 'res-1', markAnnounced: true })
    );

    const bulkReq = new NextRequest('http://localhost/api/admin/results/publish', {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ resultIds: ['res-1'], markAnnounced: true }),
    });
    const bulkRes = await bulkPublishHandler(bulkReq);
    expect(bulkRes.status).toBe(200);
    expect(PointsLedgerService.publishResultsPoints).toHaveBeenCalledWith(
      expect.objectContaining({ markAnnounced: true })
    );
  });
});
