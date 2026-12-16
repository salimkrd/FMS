import { randomInt } from 'node:crypto';
import { indexToCodeLetter, MAX_CODE_LETTER_INDEX } from '@/domain/greenRoom';

export function buildPoolCodeLetters(poolCount: number): string[] {
  if (!Number.isSafeInteger(poolCount) || poolCount < 1) {
    throw new Error('Validation Error: No approved competition entries are available for code assignment.');
  }
  if (poolCount > MAX_CODE_LETTER_INDEX + 1) {
    throw new Error('Validation Error: Competition exceeds the supported code-letter capacity (A-ZZ).');
  }
  return Array.from({ length: poolCount }, (_, index) => indexToCodeLetter(index));
}

/**
 * Server-only: choose uniformly from unused codes in A..N, where N is the
 * active Code Letter pool size (strictly 0..reportedCount-1 in Stage 2).
 * Call inside the Firestore counter transaction to avoid duplicates.
 */
export function getRandomAvailableCodeLetter(
  usedCodes: Iterable<string>,
  approvedRegistrationCount: number,
  chooseIndex: (exclusiveUpperBound: number) => number = randomInt
): string {
  const occupied = new Set(Array.from(usedCodes, code => code.trim().toUpperCase()));
  const available = buildPoolCodeLetters(approvedRegistrationCount)
    .filter(code => !occupied.has(code));
  if (!available.length) {
    throw new Error('Conflict Error: Every code letter in the locked reporting pool has already been assigned.');
  }
  const selection = chooseIndex(available.length);
  if (!Number.isInteger(selection) || selection < 0 || selection >= available.length) {
    throw new Error('Security Error: Invalid random code-letter selection.');
  }
  return available[selection];
}

/**
 * Server-only: Fisher-Yates shuffle over the remaining unassigned slots inside A..poolCount
 * so Stage 2 batch allocation produces zero gaps across A..ReportedCount.
 */
export function allocateBatchRandomCodeLetters(
  neededCount: number,
  usedCodes: Iterable<string> = [],
  poolCount: number = neededCount,
  chooseIndex: (exclusiveUpperBound: number) => number = randomInt
): string[] {
  if (!Number.isInteger(neededCount) || neededCount < 0) {
    throw new Error('Validation Error: Batch Code Letter count cannot be negative.');
  }
  if (neededCount === 0) return [];

  const occupied = new Set(Array.from(usedCodes, code => code.trim().toUpperCase()).filter(Boolean));
  const available = buildPoolCodeLetters(poolCount).filter(code => !occupied.has(code));
  if (available.length < neededCount) {
    throw new Error(
      `Conflict Error: Need ${neededCount} unassigned Code Letters, but only ${available.length} remain in the A..${indexToCodeLetter(poolCount - 1)} pool.`
    );
  }

  for (let i = available.length - 1; i > 0; i--) {
    const j = chooseIndex(i + 1);
    if (!Number.isInteger(j) || j < 0 || j > i) {
      throw new Error('Security Error: Invalid Fisher-Yates shuffle index.');
    }
    const temp = available[i];
    available[i] = available[j];
    available[j] = temp;
  }

  return available.slice(0, neededCount);
}

/**
 * Option A Late Arrival helper: returns the exact next contiguous Code Letter
 * (N+1, e.g. I immediately after A..H for 8 reported contestants) without altering
 * any previously issued Code Letters or printed slips.
 */
export function getNextContiguousCodeLetter(
  existingCodes: Iterable<string>,
  currentReportedCount: number = 0
): { codeLetter: string; codeIndex: number; nextReportedCount: number } {
  const occupied = new Set(Array.from(existingCodes, code => code.trim().toUpperCase()).filter(Boolean));
  let targetIndex = Number.isInteger(currentReportedCount) && currentReportedCount >= 0
    ? currentReportedCount
    : occupied.size;

  // Guard against edge cases where an assignment exists past reportedCount.
  let candidate = indexToCodeLetter(targetIndex);
  while (occupied.has(candidate)) {
    targetIndex += 1;
    candidate = indexToCodeLetter(targetIndex);
  }

  return {
    codeLetter: candidate,
    codeIndex: targetIndex,
    nextReportedCount: targetIndex + 1,
  };
}
