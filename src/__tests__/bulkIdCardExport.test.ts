import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import {
  A4_LANDSCAPE_MM,
  A4_PORTRAIT_MM,
  calculateA4IdCardGridLayout,
  filterParticipantsForBulkIdExport,
  paginateIdCardsForA4,
  partitionPrintableParticipants,
} from '@/domain/bulkIdCardLayout';
import { parseParticipantQrPayload } from '@/domain/greenRoom';
import { QrSignerService } from '@/services/qrSignerService';
import type { Participant } from '@/types/fest';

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

import { POST as bulkQrRoute } from '@/app/api/admin/participants/bulk-qr/route';

const makeParticipant = (id: string, bib: string, categoryId: string, categoryName: string): Participant => ({
  id,
  bib,
  name: `Student ${id}`,
  email: '',
  phone: '',
  teamId: 'team-1',
  teamCode: 'T1',
  teamName: 'Team One',
  categoryId,
  categoryName,
  classGrade: '',
  dob: '2012-01-01',
  photoUrl: '',
  registeredEventIds: [],
  idStatus: 'GENERATED',
});

describe('Bulk A4 ID Card Print, PDF Layout & Signed QR API', () => {
  const prevSecret = process.env.QR_SIGNING_SECRET;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.QR_SIGNING_SECRET = 'festio_bulk_qr_signing_secret_32_characters_minimum_2026';
    mockAssertAdmin.mockResolvedValue({ uid: 'admin-1', role: 'ADMIN', festivalId: 'fest-1', festivalSlug: 'fest1' });
  });

  afterEach(() => {
    if (prevSecret === undefined) delete process.env.QR_SIGNING_SECRET;
    else process.env.QR_SIGNING_SECRET = prevSecret;
  });

  it('computes A4 grid dimensions and pagination without overflowing page bounds', () => {
    const exact4 = calculateA4IdCardGridLayout(4, 'EXACT_4');
    expect(exact4.orientation).toBe('portrait');
    expect(exact4.cardsPerPage).toBe(4);
    expect(exact4.cardWidthMm).toBe(74);
    expect(exact4.cardHeightMm).toBe(105);

    const autoLarge = calculateA4IdCardGridLayout(14, 'AUTO');
    expect(autoLarge.density).toBe('LANDSCAPE_6');
    expect(autoLarge.orientation).toBe('landscape');
    expect(autoLarge.cardsPerPage).toBe(6);

    const items = Array.from({ length: 14 }, (_, idx) => ({ id: `p-${idx + 1}` }));
    const { layout, pages } = paginateIdCardsForA4(items, 'LANDSCAPE_6');
    expect(pages).toHaveLength(3);
    expect(pages[0].slots).toHaveLength(6);
    expect(pages[1].slots).toHaveLength(6);
    expect(pages[2].slots).toHaveLength(2);

    for (const page of pages) {
      for (const slot of page.slots) {
        expect(slot.xMm).toBeGreaterThanOrEqual(0);
        expect(slot.yMm).toBeGreaterThanOrEqual(0);
        expect(slot.xMm + slot.widthMm).toBeLessThanOrEqual(A4_LANDSCAPE_MM.width);
        expect(slot.yMm + slot.heightMm).toBeLessThanOrEqual(A4_LANDSCAPE_MM.height);
        expect(slot.widthMm).toBe(layout.cardWidthMm);
      }
    }

    const compact = paginateIdCardsForA4(items, 'COMPACT_9');
    expect(compact.pages).toHaveLength(2);
    expect(compact.pages[0].slots).toHaveLength(9);
    expect(compact.pages[1].slots).toHaveLength(5);
    compact.pages[0].slots.forEach(slot => {
      expect(slot.xMm + slot.widthMm).toBeLessThanOrEqual(A4_PORTRAIT_MM.width);
      expect(slot.yMm + slot.heightMm).toBeLessThanOrEqual(A4_PORTRAIT_MM.height);
    });
  });

  it('filters participants cleanly by selected category IDs and preserves numeric bib ordering', () => {
    const list = [
      makeParticipant('p-1', '#2002', 'cat-jr', 'Junior'),
      makeParticipant('p-2', '#1002', 'cat-sj', 'Sub Junior'),
      makeParticipant('p-3', '#1001', 'cat-sj', 'Sub Junior'),
      makeParticipant('p-4', '#3001', 'cat-sr', 'Senior'),
    ];

    const sjOnly = filterParticipantsForBulkIdExport(list, ['cat-sj']);
    expect(sjOnly.map(p => p.id)).toEqual(['p-3', 'p-2']);

    const multi = filterParticipantsForBulkIdExport(list, ['cat-sj', 'cat-sr']);
    expect(multi.map(p => p.categoryId)).toEqual(['cat-sr', 'cat-sj', 'cat-sj']);

    const all = filterParticipantsForBulkIdExport(list, []);
    expect(all).toHaveLength(4);

    const byName = filterParticipantsForBulkIdExport(list, [], { sortOrder: 'NAME' });
    expect(byName.map(p => p.name)).toEqual(['Student p-1', 'Student p-2', 'Student p-3', 'Student p-4']);

    const customList = [
      { ...makeParticipant('a', '#2001', 'cat-jr', 'Junior'), name: 'Zaid', teamName: 'Alpha' },
      { ...makeParticipant('b', '#1001', 'cat-sj', 'Sub Junior'), name: 'Amina', teamName: 'Zenith' },
    ];
    expect(filterParticipantsForBulkIdExport(customList, [], { sortOrder: 'NAME' }).map(p => p.id)).toEqual(['b', 'a']);
    expect(filterParticipantsForBulkIdExport(customList, [], { sortOrder: 'TEAM' }).map(p => p.id)).toEqual(['a', 'b']);
  });

  it('issues scoped server-signed QR payloads compatible with Green Room verification', async () => {
    const festivalCollections: Record<string, Array<{ id: string; data: Record<string, unknown> }>> = {
      'festivals/fest-1/participants': [
        { id: 'part-1', data: { name: 'Amina', bib: '#1001', categoryId: 'cat-sj' } },
        { id: 'part-2', data: { name: 'Rohan', bib: '#2001', categoryId: 'cat-jr' } },
        { id: 'part-3', data: { name: 'NoBib', bib: '', categoryId: 'cat-sj' } },
      ],
      'festivals/fest-1/registrations': [
        { id: 'reg-1', data: { participantId: 'part-1', competitionId: 'comp-1', status: 'APPROVED' } },
        { id: 'reg-2', data: { groupLeaderId: 'part-1', groupMemberIds: ['part-2'], competitionId: 'comp-2', status: 'APPROVED' } },
        { id: 'reg-3', data: { participantId: 'part-1', competitionId: 'comp-3', status: 'CANCELLED' } },
      ],
    };

    mockGetAdminDb.mockReturnValue({
      collection: (path: string) => ({
        get: async () => {
          const docs = (festivalCollections[path] || []).map(item => ({
            id: item.id,
            data: () => item.data,
          }));
          return { empty: docs.length === 0, size: docs.length, docs };
        },
      }),
    });

    const req = new NextRequest('http://localhost/api/admin/participants/bulk-qr', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer tok',
        'x-festival-id': 'fest-1',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ categoryIds: ['cat-sj'] }),
    });

    const res = await bulkQrRoute(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.festivalId).toBe('fest-1');
    expect(json.count).toBe(1);
    expect(json.skippedParticipants).toHaveLength(1);
    expect(json.credentials[0].participantId).toBe('part-1');
    expect(json.credentials[0].registeredCompetitionsCount).toBe(2);

    const parsedCompact = parseParticipantQrPayload(json.credentials[0].compactPayload);
    expect(parsedCompact.format).toBe('COMPACT_V4');
    expect(
      QrSignerService.verifyParticipantQrToken(
        parsedCompact.participantId!,
        parsedCompact.bib!,
        parsedCompact.token!
      )
    ).toBe(true);
  });

  it('rejects cross-festival bulk QR requests from festival-bound admins', async () => {
    const req = new NextRequest('http://localhost/api/admin/participants/bulk-qr', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer tok',
        'x-festival-id': 'fest-other',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ categoryIds: ['ALL'] }),
    });

    const res = await bulkQrRoute(req);
    expect(res.status).toBe(403);
  });

  it('supports LANDSCAPE_8 (4x2) A4 grid layout, missingBibCount partitioning, and strict empty category selection', () => {
    const items = Array.from({ length: 10 }, (_, idx) => ({ id: `p-${idx + 1}` }));
    const { layout, pages } = paginateIdCardsForA4(items, 'LANDSCAPE_8');
    expect(layout.density).toBe('LANDSCAPE_8');
    expect(layout.orientation).toBe('landscape');
    expect(layout.columns).toBe(4);
    expect(layout.rows).toBe(2);
    expect(layout.cardsPerPage).toBe(8);
    expect(pages).toHaveLength(2);
    expect(pages[0].slots).toHaveLength(8);
    expect(pages[1].slots).toHaveLength(2);

    for (const page of pages) {
      for (const slot of page.slots) {
        expect(slot.xMm).toBeGreaterThanOrEqual(0);
        expect(slot.yMm).toBeGreaterThanOrEqual(0);
        expect(slot.xMm + slot.widthMm).toBeLessThanOrEqual(A4_LANDSCAPE_MM.width);
        expect(slot.yMm + slot.heightMm).toBeLessThanOrEqual(A4_LANDSCAPE_MM.height);
      }
    }

    const list = [
      makeParticipant('p-1', '#1001', 'cat-sj', 'Sub Junior'),
      makeParticipant('p-2', '', 'cat-sj', 'Sub Junior'),
      makeParticipant('p-3', '   ', 'cat-jr', 'Junior'),
      makeParticipant('p-4', '#2001', 'cat-jr', 'Junior'),
    ];
    const partitioned = partitionPrintableParticipants(list);
    expect(partitioned.printable.map(p => p.id)).toEqual(['p-1', 'p-4']);
    expect(partitioned.missingBibCount).toBe(2);

    expect(filterParticipantsForBulkIdExport(list, [], { strictCategorySelection: true })).toHaveLength(0);
    expect(filterParticipantsForBulkIdExport(list, ['ALL'], { strictCategorySelection: true })).toHaveLength(4);
  });
});
