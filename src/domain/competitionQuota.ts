import type { Competition, CompetitionType, Registration } from '@/types/fest';

export const MIN_ENTRIES_PER_TEAM = 1;
export const MAX_ENTRIES_PER_TEAM = 50;

export type CompetitionLimitScope = 'ALL' | 'SOLO' | 'GROUP';

export interface TeamCompetitionQuotaStatus {
  maxPerTeam: number;
  usedByTeam: number;
  remainingForTeam: number;
  isFullForTeam: boolean;
  estimatedTotalCapacity: number | null;
}

/**
 * Validates and normalizes an admin-supplied per-team competition limit.
 */
export function normalizeMaxEntriesPerTeamInput(value: unknown): number {
  const parsed = typeof value === 'string' && value.trim() !== '' ? Number(value) : Number(value);
  if (!Number.isInteger(parsed) || parsed < MIN_ENTRIES_PER_TEAM || parsed > MAX_ENTRIES_PER_TEAM) {
    throw new Error(
      `Validation Error: Max entries per team must be a whole number between ${MIN_ENTRIES_PER_TEAM} and ${MAX_ENTRIES_PER_TEAM}.`
    );
  }
  return parsed;
}

/**
 * Resolves whether a competition format matches the requested bulk-limit scope.
 */
export function doesCompetitionMatchLimitScope(
  competitionType: CompetitionType | string | undefined,
  scope: CompetitionLimitScope = 'ALL'
): boolean {
  if (scope === 'ALL') return true;
  return competitionType === scope;
}

/**
 * Resolves the positive per-team maximum entry limit for a competition.
 */
export function resolveMaxEntriesPerTeam(
  competition?: Pick<Competition, 'maxEntriesPerTeam'> | { maxEntriesPerTeam?: unknown } | null
): number {
  const parsed = Number(competition?.maxEntriesPerTeam);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return 1;
  }
  return Math.floor(parsed);
}

/**
 * Counts active (non-rejected, non-cancelled) registrations belonging to a specific team for a competition.
 */
export function countActiveTeamEntriesForCompetition(
  registrations: ReadonlyArray<Pick<Registration, 'teamId' | 'competitionId' | 'status'> | Record<string, unknown>>,
  competitionId: string,
  teamId: string
): number {
  if (!competitionId || !teamId) return 0;

  let count = 0;
  for (const reg of registrations) {
    if (
      reg.competitionId === competitionId &&
      reg.teamId === teamId &&
      reg.status !== 'REJECTED' &&
      reg.status !== 'CANCELLED'
    ) {
      count += 1;
    }
  }
  return count;
}

/**
 * Computes per-team quota status for a competition without treating `maxEntriesPerTeam` as a global cap.
 */
export function getTeamCompetitionQuotaStatus(
  competition: Pick<Competition, 'id' | 'maxEntriesPerTeam'> | null | undefined,
  registrations: ReadonlyArray<Pick<Registration, 'teamId' | 'competitionId' | 'status'> | Record<string, unknown>>,
  teamId: string,
  totalTeamsCount?: number
): TeamCompetitionQuotaStatus {
  const maxPerTeam = resolveMaxEntriesPerTeam(competition);
  const usedByTeam = competition
    ? countActiveTeamEntriesForCompetition(registrations, competition.id, teamId)
    : 0;
  const remainingForTeam = Math.max(0, maxPerTeam - usedByTeam);
  const estimatedTotalCapacity =
    typeof totalTeamsCount === 'number' && Number.isFinite(totalTeamsCount) && totalTeamsCount > 0
      ? Math.floor(totalTeamsCount) * maxPerTeam
      : null;

  return {
    maxPerTeam,
    usedByTeam,
    remainingForTeam,
    isFullForTeam: remainingForTeam <= 0,
    estimatedTotalCapacity,
  };
}
