/**
 * Sahithyolsav Championship Scoring & Tabulation Domain Engine
 * 
 * Implements the exact official Sahithyolsav points matrix.
 * No separate additive bonuses; points are derived purely from the matrix
 * lookup of (CompetitionType, Grade, Position).
 */

import type {
  ScoringProfileSettings,
  TieBreakerPolicy,
} from '@/domain/platformConfig';

export type Grade = 'A+' | 'A' | 'B' | 'C' | 'NO_GRADE';
export type PrizePosition = 1 | 2 | 3 | 'NO_PRIZE' | null;
export type CompetitionType = 'SOLO' | 'GROUP';

export type NormalizedPosition = 1 | 2 | 3 | 'NO_PRIZE';

/**
 * Official Sahithyolsav Points Matrix (2 x 5 x 4 = 40 combinations)
 */
export const SAHITHYOLSAV_POINTS_MATRIX: Record<
  CompetitionType,
  Record<Grade, Record<NormalizedPosition, number>>
> = {
  SOLO: {
    'A+': { 1: 11, 2: 9, 3: 7, NO_PRIZE: 6 },
    'A':  { 1: 10, 2: 8, 3: 6, NO_PRIZE: 5 },
    'B':  { 1: 8,  2: 6, 3: 4, NO_PRIZE: 3 },
    'C':  { 1: 6,  2: 4, 3: 2, NO_PRIZE: 1 },
    'NO_GRADE': { 1: 5, 2: 3, 3: 1, NO_PRIZE: 0 }
  },
  GROUP: {
    'A+': { 1: 23, 2: 21, 3: 19, NO_PRIZE: 18 },
    'A':  { 1: 20, 2: 18, 3: 16, NO_PRIZE: 15 },
    'B':  { 1: 15, 2: 13, 3: 11, NO_PRIZE: 10 },
    'C':  { 1: 10, 2: 8,  3: 6,  NO_PRIZE: 5 },
    'NO_GRADE': { 1: 5, 2: 3, 3: 1, NO_PRIZE: 0 }
  }
};

/**
 * Normalizes prize position into a valid matrix lookup key.
 */
export function normalizePosition(position: PrizePosition): NormalizedPosition {
  if (position === 1 || position === 2 || position === 3) {
    return position;
  }
  return 'NO_PRIZE';
}

/**
 * Calculates grade from percentage based on official Sahithyolsav grade boundaries:
 * - A+: 90–100%
 * - A:  70–below 90%
 * - B:  60–below 70%
 * - C:  50–below 60%
 * - No Grade: Below 50%
 */
export function calculateGradeFromPercentage(percentage: number): Grade {
  if (isNaN(percentage)) {
    return 'NO_GRADE';
  }
  if (percentage < 0) {
    throw new Error(`Invalid percentage: ${percentage}. Percentage cannot be negative.`);
  }
  if (percentage > 100) {
    throw new Error(`Invalid percentage: ${percentage}. Percentage cannot exceed 100.`);
  }

  // Exact boundary evaluation
  if (percentage >= 90) {
    return 'A+';
  }
  if (percentage >= 70) {
    return 'A';
  }
  if (percentage >= 60) {
    return 'B';
  }
  if (percentage >= 50) {
    return 'C';
  }
  return 'NO_GRADE';
}

/**
 * Helper to compute grade from raw score and maximum possible marks.
 */
export function calculateGrade(score: number, maxMarks: number = 100): Grade {
  if (maxMarks <= 0) {
    throw new Error('maxMarks must be greater than zero.');
  }
  if (score < 0 || score > maxMarks) {
    throw new Error(`Score (${score}) must be between 0 and maxMarks (${maxMarks}).`);
  }
  const percentage = (score / maxMarks) * 100;
  return calculateGradeFromPercentage(percentage);
}

/**
 * Looks up official championship points from the Sahithyolsav matrix.
 * 
 * Rules:
 * - Exact matrix lookup.
 * - No separate grade bonuses added.
 * - "No Prize" entries with eligible grades (A+, A, B, C) receive points.
 * - Group entries receive the matrix group points once per group entry (never multiplied by group size).
 */
export function getChampionshipPoints(
  competitionType: CompetitionType,
  grade: Grade,
  position: PrizePosition
): number {
  const normalizedPos = normalizePosition(position);
  const typeMatrix = SAHITHYOLSAV_POINTS_MATRIX[competitionType];
  if (!typeMatrix) {
    throw new Error(`Invalid competition type: ${competitionType}`);
  }
  const gradeRow = typeMatrix[grade];
  if (!gradeRow) {
    throw new Error(`Invalid grade: ${grade}`);
  }
  const points = gradeRow[normalizedPos];
  if (points === undefined) {
    throw new Error(`Missing points entry for (${competitionType}, ${grade}, ${normalizedPos})`);
  }
  return points;
}

/**
 * Domain representation of an entry evaluated for championship points.
 */
export interface ScoredEntry {
  registrationId: string;
  bib: string;
  teamId: string;
  teamCode: string;
  candidateName: string;
  score: number;
  maxMarks?: number;
  position: PrizePosition; // 1 | 2 | 3 | null | 'NO_PRIZE'
  grade?: Grade;           // If not provided, computed from score & maxMarks
}

export interface EvaluatedEntry extends ScoredEntry {
  grade: Grade;
  percentage: number;
  normalizedPosition: NormalizedPosition;
  officialPoints: number;
}

/**
 * Evaluates an entire list of scored entries for a competition.
 * Does NOT invent arbitrary tie-breaking rules. If two participants have equal
 * marks and assigned ranks, each receives points according to their position and grade.
 */
export function evaluateCompetitionEntries(
  competitionType: CompetitionType,
  entries: ScoredEntry[],
  defaultMaxMarks: number = 100
): EvaluatedEntry[] {
  return entries.map(entry => {
    const maxMarks = entry.maxMarks ?? defaultMaxMarks;
    const percentage = Number(((entry.score / maxMarks) * 100).toFixed(2));
    const grade = entry.grade ?? calculateGradeFromPercentage(percentage);
    const normalizedPosition = normalizePosition(entry.position);
    const officialPoints = getChampionshipPoints(competitionType, grade, entry.position);

    return {
      ...entry,
      grade,
      percentage,
      normalizedPosition,
      officialPoints
    };
  });
}


/**
 * Assigns podium positions by distinct score groups (dense ranking).
 * Entries are sorted by score descending; equal scores share a position,
 * and the next distinct score receives the next position.
 * Only the first three distinct score groups receive podium positions.
 */
export function assignCompetitionPositions<T extends { score: number }>(
  entries: readonly T[]
): Array<T & { rank: 1 | 2 | 3 | null }> {
  const sorted = entries
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => b.entry.score - a.entry.score || a.index - b.index);

  let previousScore: number | undefined;
  let position = 0;

  return sorted.map(({ entry }) => {
    if (previousScore === undefined || entry.score !== previousScore) {
      position += 1;
      previousScore = entry.score;
    }

    return {
      ...entry,
      rank: position <= 3 ? position as 1 | 2 | 3 : null
    };
  });
}

/**
 * Named legacy preset preserving exact INSPIRATH / Sahithyolsav 2025 scoring behavior.
 */
export const SAHITHYOLSAV_LEGACY_SCORING_PROFILE: ScoringProfileSettings = {
  schemaVersion: 1,
  id: 'sahithyolsav-v1',
  name: 'Sahithyolsav Official (Legacy)',
  version: 1,
  isLegacyPreset: true,
  useGrades: true,
  gradeBoundaries: [
    { grade: 'A+', minPercentage: 90 },
    { grade: 'A', minPercentage: 70 },
    { grade: 'B', minPercentage: 60 },
    { grade: 'C', minPercentage: 50 },
  ],
  pointsMatrix: SAHITHYOLSAV_POINTS_MATRIX,
  tieBreakerPolicy: 'SHARED_DENSE_RANK',
  championshipAggregation: 'COMBINED_SOLO_AND_GROUP',
};

export function buildNeutralBlankScoringProfile(): ScoringProfileSettings {
  return {
    schemaVersion: 1,
    id: 'custom-v1',
    name: 'Custom Mark System',
    version: 1,
    isLegacyPreset: false,
    useGrades: true,
    gradeBoundaries: [
      { grade: 'A+', minPercentage: 90 },
      { grade: 'A', minPercentage: 70 },
      { grade: 'B', minPercentage: 60 },
      { grade: 'C', minPercentage: 50 },
    ],
    pointsMatrix: {
      SOLO: {
        'A+': { 1: 10, 2: 7, 3: 5, NO_PRIZE: 0 },
        A: { 1: 8, 2: 5, 3: 3, NO_PRIZE: 0 },
        B: { 1: 6, 2: 4, 3: 2, NO_PRIZE: 0 },
        C: { 1: 4, 2: 2, 3: 1, NO_PRIZE: 0 },
        NO_GRADE: { 1: 5, 2: 3, 3: 1, NO_PRIZE: 0 },
      },
      GROUP: {
        'A+': { 1: 20, 2: 14, 3: 10, NO_PRIZE: 0 },
        A: { 1: 16, 2: 10, 3: 6, NO_PRIZE: 0 },
        B: { 1: 12, 2: 8, 3: 4, NO_PRIZE: 0 },
        C: { 1: 8, 2: 4, 3: 2, NO_PRIZE: 0 },
        NO_GRADE: { 1: 10, 2: 6, 3: 2, NO_PRIZE: 0 },
      },
    },
    tieBreakerPolicy: 'SHARED_DENSE_RANK',
    championshipAggregation: 'COMBINED_SOLO_AND_GROUP',
  };
}

/**
 * Computes grade from percentage using a validated ScoringProfileSettings object.
 * Defaults to SAHITHYOLSAV_LEGACY_SCORING_PROFILE when omitted.
 */
export function calculateGradeFromPercentageWithProfile(
  percentage: number,
  profile: ScoringProfileSettings = SAHITHYOLSAV_LEGACY_SCORING_PROFILE
): Grade {
  if (isNaN(percentage)) return 'NO_GRADE';
  if (percentage < 0) {
    throw new Error(`Invalid percentage: ${percentage}. Percentage cannot be negative.`);
  }
  if (percentage > 100) {
    throw new Error(`Invalid percentage: ${percentage}. Percentage cannot exceed 100.`);
  }
  if (!profile.useGrades) {
    return 'NO_GRADE';
  }
  const ordered = [...profile.gradeBoundaries].sort((a, b) => b.minPercentage - a.minPercentage);
  for (const boundary of ordered) {
    if (percentage >= boundary.minPercentage) {
      return boundary.grade;
    }
  }
  return 'NO_GRADE';
}

/**
 * Looks up championship points using a configurable ScoringProfileSettings matrix.
 */
export function getChampionshipPointsWithProfile(
  competitionType: CompetitionType,
  grade: Grade,
  position: PrizePosition,
  profile: ScoringProfileSettings = SAHITHYOLSAV_LEGACY_SCORING_PROFILE
): number {
  const normalizedPos = normalizePosition(position);
  const effectiveGrade: Grade = profile.useGrades ? grade : 'NO_GRADE';
  const typeMatrix = profile.pointsMatrix[competitionType];
  if (!typeMatrix) {
    throw new Error(`Invalid competition type: ${competitionType}`);
  }
  const gradeRow = typeMatrix[effectiveGrade];
  if (!gradeRow) {
    throw new Error(`Invalid grade: ${effectiveGrade}`);
  }
  const points = gradeRow[normalizedPos];
  if (points === undefined) {
    throw new Error(`Missing points entry for (${competitionType}, ${effectiveGrade}, ${normalizedPos})`);
  }
  return points;
}

/**
 * Assigns podium positions (1st, 2nd, 3rd) according to the configured tie-breaker policy.
 */
export function assignCompetitionPositionsWithPolicy<
  T extends { score: number; primaryCriterionScore?: number; manualRank?: 1 | 2 | 3 | null }
>(
  entries: readonly T[],
  policy: TieBreakerPolicy = 'SHARED_DENSE_RANK'
): Array<T & { rank: 1 | 2 | 3 | null }> {
  if (policy === 'MANUAL_ADMIN_OVERRIDE') {
    const hasManualRanks = entries.some(entry => entry.manualRank !== undefined);
    if (hasManualRanks) {
      return [...entries]
        .map((entry, index) => ({ entry, index }))
        .sort((a, b) => {
          const rankA = a.entry.manualRank ?? Number.MAX_SAFE_INTEGER;
          const rankB = b.entry.manualRank ?? Number.MAX_SAFE_INTEGER;
          return rankA - rankB || b.entry.score - a.entry.score || a.index - b.index;
        })
        .map(({ entry }) => ({
          ...entry,
          rank: entry.manualRank === 1 || entry.manualRank === 2 || entry.manualRank === 3 ? entry.manualRank : null,
        }));
    }
  }

  const sorted = entries
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => {
      if (b.entry.score !== a.entry.score) return b.entry.score - a.entry.score;
      if (policy === 'PRIMARY_CRITERION_TIEBREAK') {
        const critA = a.entry.primaryCriterionScore ?? 0;
        const critB = b.entry.primaryCriterionScore ?? 0;
        if (critB !== critA) return critB - critA;
      }
      return a.index - b.index;
    });

  if (policy === 'STANDARD_COMPETITION_RANK') {
    let previousKey = '';
    let currentRank = 0;
    return sorted.map(({ entry }, idx) => {
      const key = `${entry.score}`;
      if (idx === 0 || key !== previousKey) {
        currentRank = idx + 1;
        previousKey = key;
      }
      return {
        ...entry,
        rank: currentRank <= 3 ? (currentRank as 1 | 2 | 3) : null,
      };
    });
  }

  // SHARED_DENSE_RANK (and PRIMARY_CRITERION_TIEBREAK after sorting by primary criterion)
  let previousScore: number | undefined;
  let previousCriterion: number | undefined;
  let position = 0;

  return sorted.map(({ entry }) => {
    const crit = policy === 'PRIMARY_CRITERION_TIEBREAK' ? (entry.primaryCriterionScore ?? 0) : undefined;
    const isNewGroup =
      previousScore === undefined ||
      entry.score !== previousScore ||
      (policy === 'PRIMARY_CRITERION_TIEBREAK' && crit !== previousCriterion);

    if (isNewGroup) {
      position += 1;
      previousScore = entry.score;
      previousCriterion = crit;
    }

    return {
      ...entry,
      rank: position <= 3 ? (position as 1 | 2 | 3) : null,
    };
  });
}

export interface ProfileEvaluatedEntry extends EvaluatedEntry {
  scoringProfileId: string;
  scoringProfileVersion: number;
}

/**
 * Evaluates competition entries against a versioned ScoringProfileSettings instance
 * and stamps each output with the profile ID and version for historical reproducibility.
 */
export function evaluateCompetitionEntriesWithProfile(
  competitionType: CompetitionType,
  entries: ScoredEntry[],
  defaultMaxMarks: number = 100,
  profile: ScoringProfileSettings = SAHITHYOLSAV_LEGACY_SCORING_PROFILE
): ProfileEvaluatedEntry[] {
  return entries.map(entry => {
    const maxMarks = entry.maxMarks ?? defaultMaxMarks;
    const percentage = Number(((entry.score / maxMarks) * 100).toFixed(2));
    const grade = entry.grade ?? calculateGradeFromPercentageWithProfile(percentage, profile);
    const normalizedPosition = normalizePosition(entry.position);
    const officialPoints = getChampionshipPointsWithProfile(competitionType, grade, entry.position, profile);

    return {
      ...entry,
      grade,
      percentage,
      normalizedPosition,
      officialPoints,
      scoringProfileId: profile.id,
      scoringProfileVersion: profile.version,
    };
  });
}
