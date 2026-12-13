import { describe, expect, it } from 'vitest';
import {
  countActiveTeamEntriesForCompetition,
  doesCompetitionMatchLimitScope,
  getTeamCompetitionQuotaStatus,
  normalizeMaxEntriesPerTeamInput,
  resolveMaxEntriesPerTeam,
} from '@/domain/competitionQuota';
import type { Competition, Registration } from '@/types/fest';

const makeCompetition = (overrides: Partial<Competition> = {}): Competition => ({
  id: 'cmp-speech',
  code: 'CMP-01',
  name: 'Malayalam Speech',
  categoryId: 'cat-senior',
  categoryName: 'Senior',
  type: 'SOLO',
  stageId: '',
  stageName: '',
  date: '',
  timeSlot: '',
  durationMinutes: 90,
  entriesCount: 0,
  maxEntriesPerTeam: 2,
  assignedJudges: [],
  status: 'SCHEDULED',
  criteria: [],
  ...overrides,
});

const makeRegistration = (overrides: Partial<Registration> = {}): Registration => ({
  id: 'reg-1',
  code: 'REG-8821',
  participantName: 'Contestant',
  teamId: 'team-1',
  teamCode: 'TM1',
  teamName: 'Team 1',
  categoryId: 'cat-senior',
  categoryName: 'Senior',
  competitionId: 'cmp-speech',
  competitionName: 'Malayalam Speech',
  type: 'SOLO',
  chestNumber: '1001',
  status: 'APPROVED',
  registeredAt: '2026-12-12T10:00:00.000Z',
  ...overrides,
});

describe('competition per-team quota helpers', () => {
  it('resolves invalid or missing limits safely to 1 and floors positive numbers', () => {
    expect(resolveMaxEntriesPerTeam(undefined)).toBe(1);
    expect(resolveMaxEntriesPerTeam({ maxEntriesPerTeam: 0 })).toBe(1);
    expect(resolveMaxEntriesPerTeam({ maxEntriesPerTeam: -3 })).toBe(1);
    expect(resolveMaxEntriesPerTeam({ maxEntriesPerTeam: 2.9 })).toBe(2);
    expect(resolveMaxEntriesPerTeam({ maxEntriesPerTeam: 12 })).toBe(12);
  });

  it('allows up to 2 entries per team across 6 teams (12 total) without treating limit=2 as global', () => {
    const comp = makeCompetition({ maxEntriesPerTeam: 2, entriesCount: 10 });
    const registrations: Registration[] = [
      // Teams 1..5 each have 2 active registrations (10 total)
      ...Array.from({ length: 5 }, (_, idx) => {
        const teamId = `team-${idx + 1}`;
        return [
          makeRegistration({ id: `${teamId}-a`, teamId }),
          makeRegistration({ id: `${teamId}-b`, teamId }),
        ];
      }).flat(),
      // Team 6 currently has 0 active registrations (plus 1 REJECTED that should not consume quota)
      makeRegistration({ id: 'team-6-rej', teamId: 'team-6', status: 'REJECTED' }),
      makeRegistration({ id: 'team-6-can', teamId: 'team-6', status: 'CANCELLED' }),
    ];

    const team6Quota = getTeamCompetitionQuotaStatus(comp, registrations, 'team-6', 6);
    expect(team6Quota).toEqual({
      maxPerTeam: 2,
      usedByTeam: 0,
      remainingForTeam: 2,
      isFullForTeam: false,
      estimatedTotalCapacity: 12,
    });

    const team1Quota = getTeamCompetitionQuotaStatus(comp, registrations, 'team-1', 6);
    expect(team1Quota).toEqual({
      maxPerTeam: 2,
      usedByTeam: 2,
      remainingForTeam: 0,
      isFullForTeam: true,
      estimatedTotalCapacity: 12,
    });
  });

  it('counts PENDING and APPROVED entries toward the team quota across competitions independently', () => {
    const comp = makeCompetition({ id: 'cmp-group', type: 'GROUP', maxEntriesPerTeam: 2 });
    const registrations: Registration[] = [
      makeRegistration({ id: 'r1', competitionId: 'cmp-group', teamId: 'team-a', type: 'GROUP', status: 'PENDING' }),
      makeRegistration({ id: 'r2', competitionId: 'cmp-other', teamId: 'team-a', type: 'GROUP', status: 'APPROVED' }),
      makeRegistration({ id: 'r3', competitionId: 'cmp-group', teamId: 'team-b', type: 'GROUP', status: 'APPROVED' }),
    ];

    expect(countActiveTeamEntriesForCompetition(registrations, 'cmp-group', 'team-a')).toBe(1);
    const status = getTeamCompetitionQuotaStatus(comp, registrations, 'team-a');
    expect(status.remainingForTeam).toBe(1);
    expect(status.isFullForTeam).toBe(false);
    expect(status.estimatedTotalCapacity).toBeNull();
  });

  it('validates bulk per-team limits (1..50 integers) and matches scope correctly', () => {
    expect(normalizeMaxEntriesPerTeamInput(3)).toBe(3);
    expect(normalizeMaxEntriesPerTeamInput('4')).toBe(4);
    expect(() => normalizeMaxEntriesPerTeamInput(0)).toThrow(/Validation Error/i);
    expect(() => normalizeMaxEntriesPerTeamInput(51)).toThrow(/Validation Error/i);
    expect(() => normalizeMaxEntriesPerTeamInput(2.5)).toThrow(/Validation Error/i);
    expect(() => normalizeMaxEntriesPerTeamInput('abc')).toThrow(/Validation Error/i);

    expect(doesCompetitionMatchLimitScope('SOLO', 'ALL')).toBe(true);
    expect(doesCompetitionMatchLimitScope('GROUP', 'ALL')).toBe(true);
    expect(doesCompetitionMatchLimitScope('SOLO', 'SOLO')).toBe(true);
    expect(doesCompetitionMatchLimitScope('GROUP', 'SOLO')).toBe(false);
    expect(doesCompetitionMatchLimitScope('GROUP', 'GROUP')).toBe(true);
  });
});
