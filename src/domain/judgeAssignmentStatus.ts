import type { MarkEntry } from '@/types/fest';

type JudgeAssignmentStatusShape = {
  status?: string | null;
  expiresAt?: string | null;
  revoked?: boolean | null;
};

/**
 * Returns true when an unsubmitted, unrevoked judge assignment has passed its
 * expiry timestamp or has already been persisted as EXPIRED.
 * Submitted and revoked assignments never transition to expired.
 */
export function isJudgeAssignmentExpired(
  assignment: JudgeAssignmentStatusShape,
  nowMs: number = Date.now()
): boolean {
  const normalizedStatus = String(assignment.status || '').trim().toUpperCase();
  if (assignment.revoked === true || normalizedStatus === 'REVOKED' || normalizedStatus === 'SUBMITTED') {
    return false;
  }

  if (normalizedStatus === 'EXPIRED') {
    return true;
  }

  const expiresAtMs = assignment.expiresAt ? Date.parse(assignment.expiresAt) : Number.NaN;
  return Number.isFinite(expiresAtMs) && expiresAtMs <= nowMs;
}

/**
 * Returns true when an assignment still counts toward a competition's panel
 * (either actively awaiting/in-progress before expiry, or already submitted).
 */
export function isJudgeAssignmentActive(
  assignment: JudgeAssignmentStatusShape,
  nowMs: number = Date.now()
): boolean {
  const normalizedStatus = String(assignment.status || '').trim().toUpperCase();
  if (assignment.revoked === true || normalizedStatus === 'REVOKED') {
    return false;
  }
  return !isJudgeAssignmentExpired(assignment, nowMs);
}

/**
 * Returns the status that should be displayed for a judge assignment.
 * The persisted status can remain ACTIVE/NOT_STARTED after expiresAt;
 * submitted and revoked assignments remain terminal and are not relabeled.
 */
export function getJudgeAssignmentDisplayStatus(
  assignment: Pick<MarkEntry, 'status' | 'expiresAt' | 'revoked'>,
  nowMs: number = Date.now()
): MarkEntry['status'] {
  if (assignment.revoked || assignment.status === 'REVOKED') {
    return 'REVOKED';
  }

  if (assignment.status === 'SUBMITTED' || assignment.status === 'EXPIRED') {
    return assignment.status;
  }

  if (isJudgeAssignmentExpired(assignment, nowMs)) {
    return 'EXPIRED';
  }

  return assignment.status;
}
