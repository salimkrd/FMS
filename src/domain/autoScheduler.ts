import type {
  Category,
  Competition,
  Registration,
  ScheduleSlot,
  Stage,
  StageMode,
} from '@/types/fest';
import { resolveCategoryEligibilityPolicy } from '@/domain/eligibility';

export interface AutoScheduleTimeWindow {
  startTime: string; // HH:MM or hh:mm AM/PM
  endTime: string;   // HH:MM or hh:mm AM/PM
}

export interface AutoScheduleJudgeAssignmentInput {
  competitionId: string;
  judgeId?: string;
  judgeName?: string;
  judgePhone?: string;
  revoked?: boolean;
  status?: string;
}

export type MissingDurationBehavior = 'WARN_SKIP' | 'USE_FALLBACK';

export interface AutoScheduleInput {
  date: string;
  startTime?: string; // HH:MM or hh:mm AM/PM (legacy single-window support)
  endTime?: string;   // HH:MM or hh:mm AM/PM (legacy single-window support)
  timeWindows?: AutoScheduleTimeWindow[];
  competitions: Competition[];
  categories?: Category[];
  stages: Stage[];
  registrations: Registration[];
  judgeAssignments?: AutoScheduleJudgeAssignmentInput[];
  existingSchedules: ScheduleSlot[];
  durationOverrides?: Record<string, number>;
  fallbackDurationMinutes?: number;
  missingDurationBehavior?: MissingDurationBehavior;
  bufferMinutes?: number;
  stageBufferMinutes?: number;
  participantBufferMinutes?: number;
  allowParallelAcrossStages?: boolean;
  avoidBackToBackSameCategory?: boolean;
  protectEmptyOpenCategoryOverlap?: boolean;
  avoidJudgeOverlap?: boolean;
  replaceExistingForSelected?: boolean;
}

export interface GeneratedScheduleSlotDraft {
  competitionId: string;
  competitionCode: string;
  competitionName: string;
  categoryName: string;
  type: Competition['type'];
  stageId: string;
  stageName: string;
  date: string;
  startTime: string;
  endTime: string;
  startMinutes: number;
  endMinutes: number;
  durationMinutes: number;
  status: 'SCHEDULED';
}

export type UnscheduledReason =
  | 'MISSING_DURATION'
  | 'NO_COMPATIBLE_STAGE'
  | 'ALREADY_SCHEDULED'
  | 'TIME_WINDOW_OR_CONFLICT_EXHAUSTED';

export interface UnscheduledCompetitionItem {
  competitionId: string;
  competitionCode: string;
  competitionName: string;
  reason: UnscheduledReason;
  detail: string;
}

export interface MissingDurationWarningItem {
  competitionId: string;
  competitionCode: string;
  competitionName: string;
}

export interface AutoScheduleResult {
  slots: GeneratedScheduleSlotDraft[];
  unscheduled: UnscheduledCompetitionItem[];
  missingDurationCompetitions: MissingDurationWarningItem[];
  replacedSlotIds: string[];
  warnings: string[];
}

export type PreviewSlotConflictType =
  | 'INVALID_TIME_RANGE'
  | 'OUTSIDE_TIME_WINDOW'
  | 'STAGE_NOT_FOUND'
  | 'STAGE_MODE_MISMATCH'
  | 'STAGE_OVERLAP'
  | 'SEQUENTIAL_VIOLATION'
  | 'PARTICIPANT_CLASH'
  | 'JUDGE_CLASH';

export interface PreviewSlotConflict {
  type: PreviewSlotConflictType;
  slotIndex: number;
  competitionId: string;
  otherCompetitionId?: string;
  message: string;
}

export interface ValidatePreviewSlotConflictsInput {
  date: string;
  slots: GeneratedScheduleSlotDraft[];
  startTime?: string;
  endTime?: string;
  timeWindows?: AutoScheduleTimeWindow[];
  competitions: Competition[];
  stages: Stage[];
  registrations: Registration[];
  judgeAssignments?: AutoScheduleJudgeAssignmentInput[];
  existingSchedules: ScheduleSlot[];
  bufferMinutes?: number;
  stageBufferMinutes?: number;
  participantBufferMinutes?: number;
  allowParallelAcrossStages?: boolean;
  avoidJudgeOverlap?: boolean;
  replaceExistingForSelected?: boolean;
}

export interface ValidatePreviewSlotConflictsResult {
  valid: boolean;
  conflicts: PreviewSlotConflict[];
  conflictsByIndex: Record<number, PreviewSlotConflict[]>;
  conflictsByCompetitionId: Record<string, PreviewSlotConflict[]>;
}

export function normalizeStageMode(mode?: unknown): StageMode {
  const clean = typeof mode === 'string' ? mode.trim().toUpperCase() : '';
  if (clean === 'STAGE' || clean === 'OFF_STAGE' || clean === 'BOTH') {
    return clean;
  }
  return 'BOTH';
}

export function doesStageMatchCompetitionMode(
  stage: Pick<Stage, 'stageMode'>,
  competition: Pick<Competition, 'performanceMode'>
): boolean {
  const stageMode = normalizeStageMode(stage.stageMode);
  if (!competition.performanceMode) {
    return true;
  }
  if (stageMode === 'BOTH') {
    return true;
  }
  return stageMode === competition.performanceMode;
}

export function parseScheduleTimeToMinutes(value: string): number {
  const match = String(value || '').trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!match) return Number.NaN;
  const rawHours = Number(match[1]);
  const minutes = Number(match[2]);
  if (minutes > 59) return Number.NaN;
  if (match[3]) {
    if (rawHours < 1 || rawHours > 12) return Number.NaN;
    let hours = rawHours % 12;
    if (match[3].toUpperCase() === 'PM') hours += 12;
    return hours * 60 + minutes;
  }
  if (rawHours > 23) return Number.NaN;
  return rawHours * 60 + minutes;
}

export function formatMinutesToStoredTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const hours = Math.floor(clamped / 60);
  const minutes = clamped % 60;
  const displayHours = hours % 12 || 12;
  return `${String(displayHours).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${hours >= 12 ? 'PM' : 'AM'}`;
}

export function formatMinutesTo24HourTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const hours = Math.floor(clamped / 60);
  const minutes = clamped % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function formatStoredTimeTo24Hour(value: string): string {
  const mins = parseScheduleTimeToMinutes(value);
  return Number.isFinite(mins) ? formatMinutesTo24HourTime(mins) : '';
}

export function calculateTimeWindowsCapacityMinutes(
  timeWindows?: AutoScheduleTimeWindow[],
  startTime?: string,
  endTime?: string
): number {
  const rawList: AutoScheduleTimeWindow[] =
    Array.isArray(timeWindows) && timeWindows.length > 0
      ? timeWindows
      : startTime && endTime
        ? [{ startTime, endTime }]
        : [];

  const intervals = rawList
    .map(w => ({
      start: parseScheduleTimeToMinutes(w.startTime),
      end: parseScheduleTimeToMinutes(w.endTime),
    }))
    .filter(w => Number.isFinite(w.start) && Number.isFinite(w.end) && w.end > w.start)
    .sort((a, b) => a.start - b.start || a.end - b.end);

  if (intervals.length === 0) return 0;
  let total = 0;
  let curStart = intervals[0].start;
  let curEnd = intervals[0].end;
  for (let i = 1; i < intervals.length; i += 1) {
    if (intervals[i].start <= curEnd) {
      curEnd = Math.max(curEnd, intervals[i].end);
    } else {
      total += curEnd - curStart;
      curStart = intervals[i].start;
      curEnd = intervals[i].end;
    }
  }
  total += curEnd - curStart;
  return total;
}

export function hasExplicitDuration(
  competition: Pick<Competition, 'id' | 'durationMinutes'>,
  durationOverrides?: Record<string, number>
): boolean {
  const override = durationOverrides?.[competition.id];
  if (typeof override === 'number' && Number.isFinite(override) && override > 0) {
    return true;
  }
  return typeof competition.durationMinutes === 'number' &&
    Number.isFinite(competition.durationMinutes) &&
    competition.durationMinutes > 0;
}

export function findCompetitionsMissingDuration(
  competitions: ReadonlyArray<Pick<Competition, 'id' | 'code' | 'name' | 'durationMinutes'>>,
  durationOverrides?: Record<string, number>
): MissingDurationWarningItem[] {
  return competitions
    .filter(comp => !hasExplicitDuration(comp, durationOverrides))
    .map(comp => ({
      competitionId: comp.id,
      competitionCode: comp.code || '',
      competitionName: comp.name || '',
    }));
}

export function extractCompetitionParticipantIds(
  registrations: ReadonlyArray<Registration>
): Map<string, Set<string>> {
  const byComp = new Map<string, Set<string>>();

  for (const reg of registrations) {
    const status = String(reg.status || '').trim().toUpperCase();
    if (status === 'REJECTED' || status === 'CANCELLED') continue;
    const compId = String(reg.competitionId || '').trim();
    if (!compId) continue;

    let set = byComp.get(compId);
    if (!set) {
      set = new Set<string>();
      byComp.set(compId, set);
    }

    const addId = (raw: unknown) => {
      if (typeof raw === 'string') {
        const clean = raw.trim();
        if (clean) set!.add(clean);
      }
    };

    addId(reg.participantId);
    addId(reg.groupLeaderId);
    if (Array.isArray(reg.groupMembers)) {
      reg.groupMembers.forEach(addId);
    }
    if (Array.isArray(reg.groupMemberIds)) {
      reg.groupMemberIds.forEach(addId);
    }
    if (Array.isArray(reg.groupMemberSnapshots)) {
      reg.groupMemberSnapshots.forEach(member => {
        if (member && typeof member === 'object') {
          addId(member.id);
        }
      });
    }
  }

  return byComp;
}

interface BusyInterval {
  start: number;
  end: number;
}

function intervalsOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && aEnd > bStart;
}

function addInterval(map: Map<string, BusyInterval[]>, key: string, interval: BusyInterval): void {
  const list = map.get(key);
  if (list) {
    list.push(interval);
  } else {
    map.set(key, [interval]);
  }
}

interface NumericTimeWindow {
  start: number;
  end: number;
  label: string;
}

function normalizeTimeWindows(
  timeWindows?: AutoScheduleTimeWindow[],
  startTime?: string,
  endTime?: string
): NumericTimeWindow[] {
  const rawList: AutoScheduleTimeWindow[] =
    Array.isArray(timeWindows) && timeWindows.length > 0
      ? timeWindows
      : startTime && endTime
        ? [{ startTime, endTime }]
        : [];

  const parsed = rawList.map((w) => {
    const start = parseScheduleTimeToMinutes(w.startTime);
    const end = parseScheduleTimeToMinutes(w.endTime);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
      throw new Error('Validation Error: Each schedule time window must have an end time after its start time.');
    }
    return {
      start,
      end,
      label: `${formatMinutesToStoredTime(start)}–${formatMinutesToStoredTime(end)}`,
    };
  });

  if (parsed.length === 0) {
    throw new Error('Validation Error: Add at least one valid schedule time window.');
  }

  return parsed.sort((a, b) => a.start - b.start || a.end - b.end);
}

function buildJudgeKeySetByCompetition(
  judgeAssignments?: AutoScheduleJudgeAssignmentInput[]
): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  if (!Array.isArray(judgeAssignments)) return map;

  for (const item of judgeAssignments) {
    const compId = String(item.competitionId || '').trim();
    if (!compId) continue;
    const status = String(item.status || '').trim().toUpperCase();
    if (item.revoked === true || status === 'REVOKED' || status === 'EXPIRED') continue;
    const judgeKey =
      String(item.judgeId || '').trim() ||
      String(item.judgePhone || '').trim() ||
      String(item.judgeName || '').trim().toLowerCase();
    if (!judgeKey) continue;
    let set = map.get(compId);
    if (!set) {
      set = new Set<string>();
      map.set(compId, set);
    }
    set.add(judgeKey);
  }
  return map;
}

function categoriesCanShareParticipantsWhenEmpty(
  categoryIdA: string,
  categoryIdB: string,
  categoryById: Map<string, Category>
): boolean {
  const catA = categoryById.get(categoryIdA);
  const catB = categoryById.get(categoryIdB);
  if (!catA || !catB) return false;
  const polA = resolveCategoryEligibilityPolicy(catA);
  const polB = resolveCategoryEligibilityPolicy(catB);

  const checkOpenToTarget = (openCat: Category, openPolicy: ReturnType<typeof resolveCategoryEligibilityPolicy>, otherCat: Category, otherPolicy: ReturnType<typeof resolveCategoryEligibilityPolicy>) => {
    if (openPolicy === 'OPEN_TO_ALL') return true;
    if (openPolicy === 'OPEN_TO_SELECTED') {
      if (otherPolicy === 'OPEN_TO_ALL') return true;
      if (otherPolicy === 'OPEN_TO_SELECTED') {
        const setA = new Set(openCat.eligibleCategoryIds || []);
        return (otherCat.eligibleCategoryIds || []).some(id => setA.has(id));
      }
      return (openCat.eligibleCategoryIds || []).includes(otherCat.id);
    }
    return false;
  };

  return (
    checkOpenToTarget(catA, polA, catB, polB) ||
    checkOpenToTarget(catB, polB, catA, polA)
  );
}

export function generateConflictFreeSchedule(input: AutoScheduleInput): AutoScheduleResult {
  const {
    date,
    startTime,
    endTime,
    timeWindows,
    competitions,
    categories = [],
    stages,
    registrations,
    judgeAssignments = [],
    existingSchedules,
    durationOverrides,
    fallbackDurationMinutes,
    missingDurationBehavior = 'USE_FALLBACK',
    bufferMinutes = 0,
    stageBufferMinutes,
    participantBufferMinutes,
    allowParallelAcrossStages = true,
    avoidBackToBackSameCategory = false,
    protectEmptyOpenCategoryOverlap = true,
    avoidJudgeOverlap = true,
    replaceExistingForSelected = false,
  } = input;

  const warnings: string[] = [];
  if (!date) {
    throw new Error('Validation Error: Select a valid schedule date.');
  }
  const windows = normalizeTimeWindows(timeWindows, startTime, endTime);

  const legacyBuffer = Number.isFinite(bufferMinutes) && bufferMinutes > 0 ? Math.round(bufferMinutes) : 0;
  const safeStageBuffer =
    typeof stageBufferMinutes === 'number' && Number.isFinite(stageBufferMinutes) && stageBufferMinutes >= 0
      ? Math.round(stageBufferMinutes)
      : legacyBuffer;
  const safeParticipantBuffer =
    typeof participantBufferMinutes === 'number' && Number.isFinite(participantBufferMinutes) && participantBufferMinutes >= 0
      ? Math.round(participantBufferMinutes)
      : legacyBuffer;

  const validFallback =
    missingDurationBehavior !== 'WARN_SKIP' &&
    typeof fallbackDurationMinutes === 'number' &&
    Number.isFinite(fallbackDurationMinutes) &&
    fallbackDurationMinutes > 0
      ? Math.round(fallbackDurationMinutes)
      : undefined;

  const missingDurationCompetitions = findCompetitionsMissingDuration(competitions, durationOverrides);
  if (missingDurationCompetitions.length > 0 && !validFallback) {
    warnings.push(
      `${missingDurationCompetitions.length} selected competition(s) do not have durationMinutes configured: ${missingDurationCompetitions.map(c => c.competitionName || c.competitionCode).join(', ')}.`
    );
  }

  const selectedCompIds = new Set(competitions.map(c => c.id));
  const participantsByComp = extractCompetitionParticipantIds(registrations);
  const judgesByComp = buildJudgeKeySetByCompetition(judgeAssignments);
  const categoryById = new Map(categories.map(c => [c.id, c] as const));
  const compById = new Map(competitions.map(c => [c.id, c] as const));

  const replacedSlotIds: string[] = [];
  const fixedExistingOnDate: ScheduleSlot[] = [];
  const alreadyScheduledCompIdsOnDate = new Set<string>();

  for (const slot of existingSchedules) {
    if (slot.date !== date) continue;
    const isReplaceable =
      replaceExistingForSelected &&
      selectedCompIds.has(slot.competitionId) &&
      slot.status === 'SCHEDULED';
    if (isReplaceable) {
      replacedSlotIds.push(slot.id);
      continue;
    }
    fixedExistingOnDate.push(slot);
    alreadyScheduledCompIdsOnDate.add(slot.competitionId);
  }

  const stageBusy = new Map<string, BusyInterval[]>();
  const stageSlotCount = new Map<string, number>();
  const stageAssignedEvents = new Map<string, Array<{ start: number; end: number; categoryId?: string }>>();
  const participantBusy = new Map<string, BusyInterval[]>();
  const judgeBusy = new Map<string, BusyInterval[]>();
  const categoryBusy = new Map<string, BusyInterval[]>();
  const globalBusy: BusyInterval[] = [];
  const openProtectionBusy: Array<{ categoryId: string; isOpenEmpty: boolean; start: number; end: number }> = [];

  for (const slot of fixedExistingOnDate) {
    const s = parseScheduleTimeToMinutes(slot.startTime);
    const e = parseScheduleTimeToMinutes(slot.endTime);
    if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) continue;
    globalBusy.push({ start: s, end: e });
    const existingComp = compById.get(slot.competitionId);
    if (slot.stageId) {
      addInterval(stageBusy, slot.stageId, { start: s, end: e });
      stageSlotCount.set(slot.stageId, (stageSlotCount.get(slot.stageId) || 0) + 1);
      const stageList = stageAssignedEvents.get(slot.stageId) || [];
      stageList.push({ start: s, end: e, categoryId: existingComp?.categoryId });
      stageAssignedEvents.set(slot.stageId, stageList);
    }
    const compParticipants = participantsByComp.get(slot.competitionId);
    if (compParticipants) {
      for (const pid of compParticipants) {
        addInterval(participantBusy, pid, { start: s, end: e });
      }
    }
    const compJudges = judgesByComp.get(slot.competitionId);
    if (compJudges) {
      for (const jid of compJudges) {
        addInterval(judgeBusy, jid, { start: s, end: e });
      }
    }
    if (existingComp?.categoryId) {
      addInterval(categoryBusy, existingComp.categoryId, { start: s, end: e });
      const cat = categoryById.get(existingComp.categoryId);
      const isOpen = cat ? resolveCategoryEligibilityPolicy(cat) !== 'CATEGORY_ONLY' : false;
      const isEmpty = !compParticipants || compParticipants.size === 0;
      openProtectionBusy.push({
        categoryId: existingComp.categoryId,
        isOpenEmpty: isOpen && isEmpty,
        start: s,
        end: e,
      });
    }
  }

  // Compute overlap degree among target competitions so heavily constrained events place first.
  const overlapDegree = new Map<string, number>();
  for (const compA of competitions) {
    const setA = participantsByComp.get(compA.id);
    if (!setA || setA.size === 0) {
      overlapDegree.set(compA.id, 0);
      continue;
    }
    let degree = 0;
    for (const compB of competitions) {
      if (compA.id === compB.id) continue;
      const setB = participantsByComp.get(compB.id);
      if (!setB) continue;
      for (const pid of setA) {
        if (setB.has(pid)) {
          degree += 1;
          break;
        }
      }
    }
    overlapDegree.set(compA.id, degree);
  }

  const orderedCompetitions = [...competitions].sort((a, b) => {
    const degDiff = (overlapDegree.get(b.id) || 0) - (overlapDegree.get(a.id) || 0);
    if (degDiff !== 0) return degDiff;
    const partDiff = (participantsByComp.get(b.id)?.size || 0) - (participantsByComp.get(a.id)?.size || 0);
    if (partDiff !== 0) return partDiff;
    const durA = durationOverrides?.[a.id] ?? a.durationMinutes ?? validFallback ?? 0;
    const durB = durationOverrides?.[b.id] ?? b.durationMinutes ?? validFallback ?? 0;
    if (durB !== durA) return durB - durA;
    return String(a.code || a.name).localeCompare(String(b.code || b.name));
  });

  const slots: GeneratedScheduleSlotDraft[] = [];
  const unscheduled: UnscheduledCompetitionItem[] = [];

  for (const comp of orderedCompetitions) {
    if (alreadyScheduledCompIdsOnDate.has(comp.id)) {
      unscheduled.push({
        competitionId: comp.id,
        competitionCode: comp.code || '',
        competitionName: comp.name || '',
        reason: 'ALREADY_SCHEDULED',
        detail: `Already has a schedule slot on ${date}. Enable "Replace existing scheduled slots" to reschedule it.`,
      });
      continue;
    }

    const overrideDur = durationOverrides?.[comp.id];
    const resolvedDuration =
      typeof overrideDur === 'number' && Number.isFinite(overrideDur) && overrideDur > 0
        ? Math.round(overrideDur)
        : typeof comp.durationMinutes === 'number' && Number.isFinite(comp.durationMinutes) && comp.durationMinutes > 0
          ? Math.round(comp.durationMinutes)
          : validFallback;

    if (!resolvedDuration) {
      unscheduled.push({
        competitionId: comp.id,
        competitionCode: comp.code || '',
        competitionName: comp.name || '',
        reason: 'MISSING_DURATION',
        detail: 'Duration (minutes) is missing. Set a duration or provide a default duration.',
      });
      continue;
    }

    const compatibleStages = stages.filter(stage => doesStageMatchCompetitionMode(stage, comp));
    if (compatibleStages.length === 0) {
      const modeLabel = comp.performanceMode === 'OFF_STAGE' ? 'Off-Stage' : 'On-Stage';
      unscheduled.push({
        competitionId: comp.id,
        competitionCode: comp.code || '',
        competitionName: comp.name || '',
        reason: 'NO_COMPATIBLE_STAGE',
        detail: `No selected stage supports ${modeLabel} competitions.`,
      });
      continue;
    }

    const compParticipants = participantsByComp.get(comp.id) || new Set<string>();
    const compJudges = judgesByComp.get(comp.id) || new Set<string>();
    const compCat = comp.categoryId ? categoryById.get(comp.categoryId) : undefined;
    const compIsOpenEmpty =
      Boolean(compCat && resolveCategoryEligibilityPolicy(compCat) !== 'CATEGORY_ONLY') &&
      compParticipants.size === 0;

    // Collect candidate start times across all configured windows
    const candidateStartsSet = new Set<number>(windows.map(w => w.start));
    const pushIfFitsAnyWindow = (minute: number) => {
      if (windows.some(w => minute >= w.start && minute + resolvedDuration <= w.end)) {
        candidateStartsSet.add(minute);
      }
    };

    for (const stage of compatibleStages) {
      for (const busy of stageBusy.get(stage.id) || []) {
        pushIfFitsAnyWindow(busy.end + safeStageBuffer);
      }
    }
    for (const pid of compParticipants) {
      for (const busy of participantBusy.get(pid) || []) {
        pushIfFitsAnyWindow(busy.end + safeParticipantBuffer);
      }
    }
    if (avoidJudgeOverlap) {
      for (const jid of compJudges) {
        for (const busy of judgeBusy.get(jid) || []) {
          pushIfFitsAnyWindow(busy.end);
        }
      }
    }
    if (!allowParallelAcrossStages) {
      for (const busy of globalBusy) {
        pushIfFitsAnyWindow(busy.end + safeStageBuffer);
      }
    }
    if (protectEmptyOpenCategoryOverlap && comp.categoryId) {
      for (const item of openProtectionBusy) {
        if ((compIsOpenEmpty || item.isOpenEmpty) && categoriesCanShareParticipantsWhenEmpty(comp.categoryId, item.categoryId, categoryById)) {
          pushIfFitsAnyWindow(item.end + safeParticipantBuffer);
        }
      }
    }

    const candidateStarts = Array.from(candidateStartsSet)
      .filter(s => windows.some(w => s >= w.start && s + resolvedDuration <= w.end))
      .sort((a, b) => a - b);

    let chosenStage: Stage | null = null;
    let chosenStart = -1;
    let bestScore = Number.POSITIVE_INFINITY;

    for (const candidateStart of candidateStarts) {
      if (chosenStage && candidateStart >= bestScore) {
        break;
      }

      const candidateEnd = candidateStart + resolvedDuration;

      // 0. If parallel stage scheduling is disabled, reject any global venue overlap
      if (
        !allowParallelAcrossStages &&
        globalBusy.some(interval => intervalsOverlap(candidateStart, candidateEnd, interval.start, interval.end))
      ) {
        continue;
      }

      // 1. Verify zero participant overlap (with Participant Buffer) across solo & group members
      let hasParticipantConflict = false;
      for (const pid of compParticipants) {
        const pIntervals = participantBusy.get(pid);
        if (!pIntervals) continue;
        if (
          pIntervals.some(interval =>
            intervalsOverlap(
              candidateStart,
              candidateEnd,
              interval.start - safeParticipantBuffer,
              interval.end + safeParticipantBuffer
            )
          )
        ) {
          hasParticipantConflict = true;
          break;
        }
      }
      if (hasParticipantConflict) continue;

      // 2. Verify zero judge overlap when enabled
      if (avoidJudgeOverlap && compJudges.size > 0) {
        let hasJudgeConflict = false;
        for (const jid of compJudges) {
          const jIntervals = judgeBusy.get(jid);
          if (!jIntervals) continue;
          if (jIntervals.some(interval => intervalsOverlap(candidateStart, candidateEnd, interval.start, interval.end))) {
            hasJudgeConflict = true;
            break;
          }
        }
        if (hasJudgeConflict) continue;
      }

      // 3. Protect empty OPEN_TO_ALL / OPEN_TO_SELECTED competitions from overlapping eligible category events
      if (protectEmptyOpenCategoryOverlap && comp.categoryId) {
        const hasOpenProtectionConflict = openProtectionBusy.some(item => {
          if (!compIsOpenEmpty && !item.isOpenEmpty) return false;
          if (!categoriesCanShareParticipantsWhenEmpty(comp.categoryId, item.categoryId, categoryById)) return false;
          return intervalsOverlap(
            candidateStart,
            candidateEnd,
            item.start - safeParticipantBuffer,
            item.end + safeParticipantBuffer
          );
        });
        if (hasOpenProtectionConflict) continue;
      }

      // 4. Pick a free compatible stage (using Stage Buffer; preferring comp.stageId and soft category interleaving)
      const freeStages = compatibleStages.filter(stage => {
        const sIntervals = stageBusy.get(stage.id) || [];
        return !sIntervals.some(interval =>
          intervalsOverlap(
            candidateStart,
            candidateEnd,
            interval.start - safeStageBuffer,
            interval.end + safeStageBuffer
          )
        );
      });

      if (freeStages.length === 0) continue;

      const parallelSameCategory = Boolean(
        avoidBackToBackSameCategory &&
        comp.categoryId &&
        (categoryBusy.get(comp.categoryId) || []).some(interval =>
          intervalsOverlap(candidateStart, candidateEnd, interval.start, interval.end)
        )
      );

      for (const stage of freeStages) {
        let sameStageBackToBack = false;
        if (avoidBackToBackSameCategory && comp.categoryId) {
          const assigned = stageAssignedEvents.get(stage.id) || [];
          let prevEvent: { start: number; end: number; categoryId?: string } | undefined;
          let nextEvent: { start: number; end: number; categoryId?: string } | undefined;
          for (const ev of assigned) {
            if (ev.end <= candidateStart && (!prevEvent || ev.end > prevEvent.end)) {
              prevEvent = ev;
            }
            if (ev.start >= candidateEnd && (!nextEvent || ev.start < nextEvent.start)) {
              nextEvent = ev;
            }
          }
          sameStageBackToBack =
            prevEvent?.categoryId === comp.categoryId ||
            nextEvent?.categoryId === comp.categoryId;
        }

        const stagePriorityPenalty =
          comp.stageId && stage.id !== comp.stageId ? 2 : 0;
        const loadPenalty = (stageSlotCount.get(stage.id) || 0) * 0.25;
        const score =
          candidateStart +
          (sameStageBackToBack ? 45 : 0) +
          (parallelSameCategory ? 5 : 0) +
          stagePriorityPenalty +
          loadPenalty;

        if (
          score < bestScore ||
          (score === bestScore && chosenStage && stage.name.localeCompare(chosenStage.name) < 0)
        ) {
          bestScore = score;
          chosenStage = stage;
          chosenStart = candidateStart;
        }
      }

      if (!avoidBackToBackSameCategory && chosenStage) {
        break;
      }
    }

    if (!chosenStage || chosenStart < 0) {
      unscheduled.push({
        competitionId: comp.id,
        competitionCode: comp.code || '',
        competitionName: comp.name || '',
        reason: 'TIME_WINDOW_OR_CONFLICT_EXHAUSTED',
        detail: `Could not fit a ${resolvedDuration}-minute conflict-free slot within ${windows.map(w => w.label).join(', ')}.`,
      });
      continue;
    }

    const chosenEnd = chosenStart + resolvedDuration;
    globalBusy.push({ start: chosenStart, end: chosenEnd });
    addInterval(stageBusy, chosenStage.id, { start: chosenStart, end: chosenEnd });
    stageSlotCount.set(chosenStage.id, (stageSlotCount.get(chosenStage.id) || 0) + 1);
    const chosenStageEvents = stageAssignedEvents.get(chosenStage.id) || [];
    chosenStageEvents.push({ start: chosenStart, end: chosenEnd, categoryId: comp.categoryId });
    stageAssignedEvents.set(chosenStage.id, chosenStageEvents);
    for (const pid of compParticipants) {
      addInterval(participantBusy, pid, { start: chosenStart, end: chosenEnd });
    }
    for (const jid of compJudges) {
      addInterval(judgeBusy, jid, { start: chosenStart, end: chosenEnd });
    }
    if (comp.categoryId) {
      addInterval(categoryBusy, comp.categoryId, { start: chosenStart, end: chosenEnd });
      openProtectionBusy.push({
        categoryId: comp.categoryId,
        isOpenEmpty: compIsOpenEmpty,
        start: chosenStart,
        end: chosenEnd,
      });
    }

    slots.push({
      competitionId: comp.id,
      competitionCode: comp.code || '',
      competitionName: comp.name || '',
      categoryName: comp.categoryName || '',
      type: comp.type,
      stageId: chosenStage.id,
      stageName: chosenStage.name,
      date,
      startTime: formatMinutesToStoredTime(chosenStart),
      endTime: formatMinutesToStoredTime(chosenEnd),
      startMinutes: chosenStart,
      endMinutes: chosenEnd,
      durationMinutes: resolvedDuration,
      status: 'SCHEDULED',
    });
  }

  slots.sort((a, b) => a.startMinutes - b.startMinutes || a.stageName.localeCompare(b.stageName));

  return {
    slots,
    unscheduled,
    missingDurationCompetitions,
    replacedSlotIds,
    warnings,
  };
}

export function validatePreviewSlotConflicts(
  input: ValidatePreviewSlotConflictsInput
): ValidatePreviewSlotConflictsResult {
  const {
    date,
    slots,
    startTime,
    endTime,
    timeWindows,
    competitions,
    stages,
    registrations,
    judgeAssignments = [],
    existingSchedules,
    bufferMinutes = 0,
    stageBufferMinutes,
    participantBufferMinutes,
    allowParallelAcrossStages = true,
    avoidJudgeOverlap = true,
    replaceExistingForSelected = false,
  } = input;

  const legacyBuffer = Number.isFinite(bufferMinutes) && bufferMinutes > 0 ? Math.round(bufferMinutes) : 0;
  const safeStageBuffer =
    typeof stageBufferMinutes === 'number' && Number.isFinite(stageBufferMinutes) && stageBufferMinutes >= 0
      ? Math.round(stageBufferMinutes)
      : legacyBuffer;
  const safeParticipantBuffer =
    typeof participantBufferMinutes === 'number' && Number.isFinite(participantBufferMinutes) && participantBufferMinutes >= 0
      ? Math.round(participantBufferMinutes)
      : legacyBuffer;

  let windows: NumericTimeWindow[] = [];
  try {
    windows = normalizeTimeWindows(timeWindows, startTime, endTime);
  } catch {
    windows = [];
  }

  const participantsByComp = extractCompetitionParticipantIds(registrations);
  const judgesByComp = buildJudgeKeySetByCompetition(judgeAssignments);
  const compById = new Map(competitions.map(c => [c.id, c] as const));
  const stageById = new Map(stages.map(s => [s.id, s] as const));
  const selectedCompIds = new Set([
    ...competitions.map(c => c.id),
    ...slots.map(s => s.competitionId),
  ]);

  const fixedExistingOnDate = existingSchedules.filter(slot => {
    if (slot.date !== date) return false;
    const isReplaceable =
      replaceExistingForSelected &&
      selectedCompIds.has(slot.competitionId) &&
      slot.status === 'SCHEDULED';
    return !isReplaceable;
  });

  const conflicts: PreviewSlotConflict[] = [];
  const conflictsByIndex: Record<number, PreviewSlotConflict[]> = {};
  const conflictsByCompetitionId: Record<string, PreviewSlotConflict[]> = {};

  const pushConflict = (conflict: PreviewSlotConflict) => {
    conflicts.push(conflict);
    if (!conflictsByIndex[conflict.slotIndex]) {
      conflictsByIndex[conflict.slotIndex] = [];
    }
    conflictsByIndex[conflict.slotIndex].push(conflict);
    if (!conflictsByCompetitionId[conflict.competitionId]) {
      conflictsByCompetitionId[conflict.competitionId] = [];
    }
    conflictsByCompetitionId[conflict.competitionId].push(conflict);
  };

  const parsedSlots = slots.map(slot => {
    const start = parseScheduleTimeToMinutes(slot.startTime);
    const end = parseScheduleTimeToMinutes(slot.endTime);
    return {
      slot,
      start: Number.isFinite(start) ? start : slot.startMinutes,
      end: Number.isFinite(end) ? end : slot.endMinutes,
    };
  });

  const windowLabels = windows.map(w => w.label).join(', ');

  parsedSlots.forEach((item, index) => {
    const { slot, start, end } = item;
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
      pushConflict({
        type: 'INVALID_TIME_RANGE',
        slotIndex: index,
        competitionId: slot.competitionId,
        message: 'End time must be after start time.',
      });
      return;
    }

    if (windows.length === 0 || !windows.some(w => start >= w.start && end <= w.end)) {
      pushConflict({
        type: 'OUTSIDE_TIME_WINDOW',
        slotIndex: index,
        competitionId: slot.competitionId,
        message: windowLabels
          ? `Slot falls outside configured time window(s): ${windowLabels}.`
          : 'No valid time window is configured.',
      });
    }

    const stage = stageById.get(slot.stageId);
    if (!stage) {
      pushConflict({
        type: 'STAGE_NOT_FOUND',
        slotIndex: index,
        competitionId: slot.competitionId,
        message: 'Selected stage is missing or not active for this scheduler run.',
      });
    } else {
      const comp = compById.get(slot.competitionId);
      if (comp && !doesStageMatchCompetitionMode(stage, comp)) {
        const modeLabel = comp.performanceMode === 'OFF_STAGE' ? 'Off-Stage' : 'On-Stage';
        pushConflict({
          type: 'STAGE_MODE_MISMATCH',
          slotIndex: index,
          competitionId: slot.competitionId,
          message: `Stage "${stage.name}" does not support ${modeLabel} events.`,
        });
      }
    }

    // Check against fixed existing schedules on the same date
    for (const existing of fixedExistingOnDate) {
      const exStart = parseScheduleTimeToMinutes(existing.startTime);
      const exEnd = parseScheduleTimeToMinutes(existing.endTime);
      if (!Number.isFinite(exStart) || !Number.isFinite(exEnd) || exEnd <= exStart) continue;

      if (existing.stageId && existing.stageId === slot.stageId) {
        if (intervalsOverlap(start, end, exStart - safeStageBuffer, exEnd + safeStageBuffer)) {
          pushConflict({
            type: 'STAGE_OVERLAP',
            slotIndex: index,
            competitionId: slot.competitionId,
            otherCompetitionId: existing.competitionId,
            message: `Overlaps existing "${existing.competitionName}" (${existing.startTime}–${existing.endTime}) on stage "${stage?.name || slot.stageName}".`,
          });
        }
      } else if (!allowParallelAcrossStages && intervalsOverlap(start, end, exStart, exEnd)) {
        pushConflict({
          type: 'SEQUENTIAL_VIOLATION',
          slotIndex: index,
          competitionId: slot.competitionId,
          otherCompetitionId: existing.competitionId,
          message: `Parallel stages disabled: overlaps existing "${existing.competitionName}" (${existing.startTime}–${existing.endTime}).`,
        });
      }

      const pA = participantsByComp.get(slot.competitionId);
      const pB = participantsByComp.get(existing.competitionId);
      if (pA && pB && intervalsOverlap(start, end, exStart - safeParticipantBuffer, exEnd + safeParticipantBuffer)) {
        let sharedCount = 0;
        for (const pid of pA) {
          if (pB.has(pid)) sharedCount += 1;
        }
        if (sharedCount > 0) {
          pushConflict({
            type: 'PARTICIPANT_CLASH',
            slotIndex: index,
            competitionId: slot.competitionId,
            otherCompetitionId: existing.competitionId,
            message: `${sharedCount} participant(s) also registered in existing "${existing.competitionName}" (${existing.startTime}–${existing.endTime}).`,
          });
        }
      }

      if (avoidJudgeOverlap) {
        const jA = judgesByComp.get(slot.competitionId);
        const jB = judgesByComp.get(existing.competitionId);
        if (jA && jB && intervalsOverlap(start, end, exStart, exEnd)) {
          let sharedJudge = false;
          for (const jid of jA) {
            if (jB.has(jid)) {
              sharedJudge = true;
              break;
            }
          }
          if (sharedJudge) {
            pushConflict({
              type: 'JUDGE_CLASH',
              slotIndex: index,
              competitionId: slot.competitionId,
              otherCompetitionId: existing.competitionId,
              message: `Assigned judge overlaps existing "${existing.competitionName}" (${existing.startTime}–${existing.endTime}).`,
            });
          }
        }
      }
    }
  });

  // Check pairs of preview slots
  for (let i = 0; i < parsedSlots.length; i += 1) {
    const a = parsedSlots[i];
    if (!Number.isFinite(a.start) || !Number.isFinite(a.end) || a.end <= a.start) continue;

    for (let j = i + 1; j < parsedSlots.length; j += 1) {
      const b = parsedSlots[j];
      if (!Number.isFinite(b.start) || !Number.isFinite(b.end) || b.end <= b.start) continue;

      if (a.slot.stageId && a.slot.stageId === b.slot.stageId) {
        if (intervalsOverlap(a.start, a.end, b.start - safeStageBuffer, b.end + safeStageBuffer)) {
          const stageName = stageById.get(a.slot.stageId)?.name || a.slot.stageName;
          pushConflict({
            type: 'STAGE_OVERLAP',
            slotIndex: i,
            competitionId: a.slot.competitionId,
            otherCompetitionId: b.slot.competitionId,
            message: `Stage overlap with "${b.slot.competitionName}" on "${stageName}" (includes ${safeStageBuffer}m buffer).`,
          });
          pushConflict({
            type: 'STAGE_OVERLAP',
            slotIndex: j,
            competitionId: b.slot.competitionId,
            otherCompetitionId: a.slot.competitionId,
            message: `Stage overlap with "${a.slot.competitionName}" on "${stageName}" (includes ${safeStageBuffer}m buffer).`,
          });
        }
      } else if (!allowParallelAcrossStages && intervalsOverlap(a.start, a.end, b.start, b.end)) {
        pushConflict({
          type: 'SEQUENTIAL_VIOLATION',
          slotIndex: i,
          competitionId: a.slot.competitionId,
          otherCompetitionId: b.slot.competitionId,
          message: `Parallel stages disabled: overlaps "${b.slot.competitionName}".`,
        });
        pushConflict({
          type: 'SEQUENTIAL_VIOLATION',
          slotIndex: j,
          competitionId: b.slot.competitionId,
          otherCompetitionId: a.slot.competitionId,
          message: `Parallel stages disabled: overlaps "${a.slot.competitionName}".`,
        });
      }

      const pA = participantsByComp.get(a.slot.competitionId);
      const pB = participantsByComp.get(b.slot.competitionId);
      if (pA && pB && intervalsOverlap(a.start, a.end, b.start - safeParticipantBuffer, b.end + safeParticipantBuffer)) {
        let sharedCount = 0;
        for (const pid of pA) {
          if (pB.has(pid)) sharedCount += 1;
        }
        if (sharedCount > 0) {
          pushConflict({
            type: 'PARTICIPANT_CLASH',
            slotIndex: i,
            competitionId: a.slot.competitionId,
            otherCompetitionId: b.slot.competitionId,
            message: `${sharedCount} participant(s) clash with "${b.slot.competitionName}" (includes ${safeParticipantBuffer}m buffer).`,
          });
          pushConflict({
            type: 'PARTICIPANT_CLASH',
            slotIndex: j,
            competitionId: b.slot.competitionId,
            otherCompetitionId: a.slot.competitionId,
            message: `${sharedCount} participant(s) clash with "${a.slot.competitionName}" (includes ${safeParticipantBuffer}m buffer).`,
          });
        }
      }

      if (avoidJudgeOverlap) {
        const jA = judgesByComp.get(a.slot.competitionId);
        const jB = judgesByComp.get(b.slot.competitionId);
        if (jA && jB && intervalsOverlap(a.start, a.end, b.start, b.end)) {
          let sharedJudge = false;
          for (const jid of jA) {
            if (jB.has(jid)) {
              sharedJudge = true;
              break;
            }
          }
          if (sharedJudge) {
            pushConflict({
              type: 'JUDGE_CLASH',
              slotIndex: i,
              competitionId: a.slot.competitionId,
              otherCompetitionId: b.slot.competitionId,
              message: `Assigned judge clashes with "${b.slot.competitionName}".`,
            });
            pushConflict({
              type: 'JUDGE_CLASH',
              slotIndex: j,
              competitionId: b.slot.competitionId,
              otherCompetitionId: a.slot.competitionId,
              message: `Assigned judge clashes with "${a.slot.competitionName}".`,
            });
          }
        }
      }
    }
  }

  return {
    valid: conflicts.length === 0,
    conflicts,
    conflictsByIndex,
    conflictsByCompetitionId,
  };
}
