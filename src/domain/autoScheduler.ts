import type {
  Competition,
  Registration,
  ScheduleSlot,
  Stage,
  StageMode,
} from '@/types/fest';

export interface AutoScheduleInput {
  date: string;
  startTime: string; // HH:MM or hh:mm AM/PM
  endTime: string;   // HH:MM or hh:mm AM/PM
  competitions: Competition[];
  stages: Stage[];
  registrations: Registration[];
  existingSchedules: ScheduleSlot[];
  durationOverrides?: Record<string, number>;
  fallbackDurationMinutes?: number;
  bufferMinutes?: number;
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

export function generateConflictFreeSchedule(input: AutoScheduleInput): AutoScheduleResult {
  const {
    date,
    startTime,
    endTime,
    competitions,
    stages,
    registrations,
    existingSchedules,
    durationOverrides,
    fallbackDurationMinutes,
    bufferMinutes = 0,
    replaceExistingForSelected = false,
  } = input;

  const warnings: string[] = [];
  const windowStart = parseScheduleTimeToMinutes(startTime);
  const windowEnd = parseScheduleTimeToMinutes(endTime);
  if (!date || !Number.isFinite(windowStart) || !Number.isFinite(windowEnd) || windowEnd <= windowStart) {
    throw new Error('Validation Error: Select a valid schedule date and time window (end time after start time).');
  }

  const safeBuffer = Number.isFinite(bufferMinutes) && bufferMinutes > 0 ? Math.round(bufferMinutes) : 0;
  const validFallback =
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
  const participantBusy = new Map<string, BusyInterval[]>();

  for (const slot of fixedExistingOnDate) {
    const s = parseScheduleTimeToMinutes(slot.startTime);
    const e = parseScheduleTimeToMinutes(slot.endTime);
    if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) continue;
    if (slot.stageId) {
      addInterval(stageBusy, slot.stageId, { start: s, end: e });
      stageSlotCount.set(slot.stageId, (stageSlotCount.get(slot.stageId) || 0) + 1);
    }
    const compParticipants = participantsByComp.get(slot.competitionId);
    if (compParticipants) {
      for (const pid of compParticipants) {
        addInterval(participantBusy, pid, { start: s, end: e });
      }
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

    // Collect all candidate start times: windowStart plus ends (+ buffer) of relevant stages and participants
    const candidateStartsSet = new Set<number>([windowStart]);
    for (const stage of compatibleStages) {
      for (const busy of stageBusy.get(stage.id) || []) {
        const nextStart = busy.end + safeBuffer;
        if (nextStart >= windowStart && nextStart + resolvedDuration <= windowEnd) {
          candidateStartsSet.add(nextStart);
        }
      }
    }
    for (const pid of compParticipants) {
      for (const busy of participantBusy.get(pid) || []) {
        const nextStart = busy.end;
        if (nextStart >= windowStart && nextStart + resolvedDuration <= windowEnd) {
          candidateStartsSet.add(nextStart);
        }
      }
    }

    const candidateStarts = Array.from(candidateStartsSet)
      .filter(s => s >= windowStart && s + resolvedDuration <= windowEnd)
      .sort((a, b) => a - b);

    let chosenStage: Stage | null = null;
    let chosenStart = -1;

    for (const candidateStart of candidateStarts) {
      const candidateEnd = candidateStart + resolvedDuration;

      // 1. Verify zero participant overlap across all registered solo & group members
      let hasParticipantConflict = false;
      for (const pid of compParticipants) {
        const pIntervals = participantBusy.get(pid);
        if (!pIntervals) continue;
        if (pIntervals.some(interval => intervalsOverlap(candidateStart, candidateEnd, interval.start, interval.end))) {
          hasParticipantConflict = true;
          break;
        }
      }
      if (hasParticipantConflict) continue;

      // 2. Pick a free compatible stage (preferring comp.stageId if explicitly assigned, else least loaded stage)
      const freeStages = compatibleStages.filter(stage => {
        const sIntervals = stageBusy.get(stage.id) || [];
        return !sIntervals.some(interval =>
          intervalsOverlap(
            candidateStart,
            candidateEnd,
            interval.start - safeBuffer,
            interval.end + safeBuffer
          )
        );
      });

      if (freeStages.length > 0) {
        freeStages.sort((a, b) => {
          if (comp.stageId && a.id === comp.stageId && b.id !== comp.stageId) return -1;
          if (comp.stageId && b.id === comp.stageId && a.id !== comp.stageId) return 1;
          const loadDiff = (stageSlotCount.get(a.id) || 0) - (stageSlotCount.get(b.id) || 0);
          if (loadDiff !== 0) return loadDiff;
          return a.name.localeCompare(b.name);
        });
        chosenStage = freeStages[0];
        chosenStart = candidateStart;
        break;
      }
    }

    if (!chosenStage || chosenStart < 0) {
      unscheduled.push({
        competitionId: comp.id,
        competitionCode: comp.code || '',
        competitionName: comp.name || '',
        reason: 'TIME_WINDOW_OR_CONFLICT_EXHAUSTED',
        detail: `Could not fit a ${resolvedDuration}-minute conflict-free slot within ${startTime}–${endTime}.`,
      });
      continue;
    }

    const chosenEnd = chosenStart + resolvedDuration;
    addInterval(stageBusy, chosenStage.id, { start: chosenStart, end: chosenEnd });
    stageSlotCount.set(chosenStage.id, (stageSlotCount.get(chosenStage.id) || 0) + 1);
    for (const pid of compParticipants) {
      addInterval(participantBusy, pid, { start: chosenStart, end: chosenEnd });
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
