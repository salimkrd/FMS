import type { Competition, CompetitionType, ScheduleSlot, Stage } from '@/types/fest';

export interface PublicScheduledEntry {
  id: string;
  competitionId?: string;
  name: string;
  categoryId: string;
  categoryName: string;
  type: CompetitionType;
  date: string;
  timeSlot: string;
  stageId: string;
  stageName: string;
  scheduleStatus: string;
}

export interface PublicStageSummary {
  scheduledCount: number;
  liveEventName?: string;
  nextEventName?: string;
}

function formatSlotTime(slot: Pick<ScheduleSlot, 'startTime' | 'endTime'>): string {
  const start = String(slot.startTime || '').trim();
  const end = String(slot.endTime || '').trim();
  if (!start) return end;
  return end ? `${start} – ${end}` : start;
}

function parseTimeSortMinutes(timeText: string): number {
  const match = /(\d{1,2}):(\d{2})\s*(AM|PM)?/i.exec(timeText.trim());
  if (!match) return Number.MAX_SAFE_INTEGER;
  let hours = Number(match[1]);
  const mins = Number(match[2]);
  const meridiem = (match[3] || '').toUpperCase();
  if (meridiem === 'PM' && hours < 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;
  return hours * 60 + mins;
}

/**
 * Normalizes public schedule entries across `schedules` and `competitions` so
 * Stages, Programs, and Competitions tabs stay consistent even when schedule
 * metadata lives only on competition records or only in `schedules`.
 */
export function buildPublicScheduleView(params: {
  stages: Stage[];
  schedules: ScheduleSlot[];
  competitions: Competition[];
}): {
  scheduledCompetitions: PublicScheduledEntry[];
  unscheduledCompetitions: Competition[];
  programsByDate: Array<[string, PublicScheduledEntry[]]>;
  stageSummaryById: Map<string, PublicStageSummary>;
} {
  const sortedSlots = [...params.schedules].sort(
    (a, b) =>
      (a.date || '9999-99-99').localeCompare(b.date || '9999-99-99') ||
      parseTimeSortMinutes(a.startTime || '') - parseTimeSortMinutes(b.startTime || '')
  );

  const slotsByCompetitionId = new Map<string, ScheduleSlot[]>();
  for (const slot of sortedSlots) {
    if (!slot.competitionId) continue;
    const list = slotsByCompetitionId.get(slot.competitionId) || [];
    list.push(slot);
    slotsByCompetitionId.set(slot.competitionId, list);
  }

  const scheduledCompetitions: PublicScheduledEntry[] = [];
  const unscheduledCompetitions: Competition[] = [];
  const seenCompetitionIds = new Set<string>();

  for (const comp of params.competitions) {
    seenCompetitionIds.add(comp.id);
    const matchingSlots = slotsByCompetitionId.get(comp.id) || [];

    if (matchingSlots.length > 0) {
      for (const slot of matchingSlots) {
        const date = slot.date || comp.date || '';
        const timeSlot = formatSlotTime(slot) || comp.timeSlot || '';
        const stageId = slot.stageId || comp.stageId || '';
        const stageName = slot.stageName || comp.stageName || '';
        const scheduleStatus = slot.status || comp.scheduleStatus || 'SCHEDULED';
        scheduledCompetitions.push({
          id: slot.id || comp.id,
          competitionId: comp.id,
          name: comp.name,
          categoryId: comp.categoryId,
          categoryName: comp.categoryName || slot.categoryName || '',
          type: comp.type || slot.type || 'SOLO',
          date,
          timeSlot,
          stageId,
          stageName,
          scheduleStatus,
        });
      }
      continue;
    }

    const date = comp.date || '';
    const timeSlot = comp.timeSlot || '';
    const stageId = comp.stageId || '';
    const stageName = comp.stageName || '';
    const scheduleStatus = comp.scheduleStatus || 'SCHEDULED';

    if (date || timeSlot || stageName) {
      scheduledCompetitions.push({
        id: comp.id,
        competitionId: comp.id,
        name: comp.name,
        categoryId: comp.categoryId,
        categoryName: comp.categoryName,
        type: comp.type || 'SOLO',
        date,
        timeSlot,
        stageId,
        stageName,
        scheduleStatus,
      });
    } else {
      unscheduledCompetitions.push(comp);
    }
  }

  for (const slot of sortedSlots) {
    if (slot.competitionId && seenCompetitionIds.has(slot.competitionId)) continue;
    scheduledCompetitions.push({
      id: slot.id,
      competitionId: slot.competitionId || undefined,
      name: slot.competitionName,
      categoryId: '',
      categoryName: slot.categoryName || '',
      type: slot.type || 'SOLO',
      date: slot.date || '',
      timeSlot: formatSlotTime(slot),
      stageId: slot.stageId || '',
      stageName: slot.stageName || '',
      scheduleStatus: slot.status || 'SCHEDULED',
    });
  }

  scheduledCompetitions.sort(
    (a, b) =>
      (a.date || '9999-99-99').localeCompare(b.date || '9999-99-99') ||
      parseTimeSortMinutes(a.timeSlot) - parseTimeSortMinutes(b.timeSlot) ||
      a.name.localeCompare(b.name)
  );

  const dateGroups = new Map<string, PublicScheduledEntry[]>();
  for (const entry of scheduledCompetitions) {
    const key = entry.date || 'TBA';
    const list = dateGroups.get(key) || [];
    list.push(entry);
    dateGroups.set(key, list);
  }

  const stageSummaryById = new Map<string, PublicStageSummary>();
  for (const stage of params.stages) {
    const stageEvents = scheduledCompetitions.filter(
      item =>
        (item.stageId && item.stageId === stage.id) ||
        (!item.stageId && item.stageName && item.stageName === stage.name)
    );
    const live = stageEvents.find(item => item.scheduleStatus === 'LIVE');
    const upcoming = stageEvents.find(
      item => item.scheduleStatus === 'SCHEDULED' || item.scheduleStatus === 'DELAYED'
    );
    stageSummaryById.set(stage.id, {
      scheduledCount: stageEvents.length,
      liveEventName: stage.currentEvent || live?.name,
      nextEventName: stage.nextEvent || upcoming?.name,
    });
  }

  return {
    scheduledCompetitions,
    unscheduledCompetitions,
    programsByDate: Array.from(dateGroups.entries()),
    stageSummaryById,
  };
}
