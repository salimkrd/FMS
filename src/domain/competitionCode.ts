export interface CompetitionCodeRecord {
  id?: string;
  code?: string;
}

export function normalizeCompetitionCode(code: unknown): string {
  return String(code ?? '').trim().toLocaleUpperCase();
}

/**
 * Finds an existing competition using the same normalized code, excluding
 * the record currently being edited when `excludeId` is provided.
 */
export function findDuplicateCompetitionCode<T extends CompetitionCodeRecord>(
  competitions: readonly T[],
  candidateCode: string,
  excludeId?: string
): T | undefined {
  const normalized = normalizeCompetitionCode(candidateCode);
  if (!normalized) return undefined;
  return competitions.find(comp =>
    comp.id !== excludeId &&
    normalizeCompetitionCode(comp.code) === normalized
  );
}

/**
 * Computes the next sequential CMP-XX code based on the highest existing
 * CMP-<digits> suffix and skips any code already in use (even after deletions
 * or custom manual code entries).
 */
export function getNextCompetitionCode(competitions: readonly CompetitionCodeRecord[]): string {
  const usedCodes = new Set<string>();
  let maxNumber = 0;

  for (const comp of competitions) {
    const normalized = normalizeCompetitionCode(comp.code);
    if (!normalized) continue;
    usedCodes.add(normalized);

    const match = /^CMP-(\d+)$/.exec(normalized);
    if (match) {
      const parsed = Number(match[1]);
      if (Number.isSafeInteger(parsed) && parsed > maxNumber) {
        maxNumber = parsed;
      }
    }
  }

  let candidateNumber = Math.max(maxNumber + 1, 1);
  let candidateCode = `CMP-${String(candidateNumber).padStart(2, '0')}`;
  while (usedCodes.has(candidateCode)) {
    candidateNumber += 1;
    candidateCode = `CMP-${String(candidateNumber).padStart(2, '0')}`;
  }
  return candidateCode;
}
