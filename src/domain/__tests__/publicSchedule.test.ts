import { describe, expect, it } from 'vitest';
import { buildPublicScheduleView } from '@/domain/publicSchedule';
import type { Competition, ScheduleSlot, Stage } from '@/types/fest';

const makeStage = (overrides: Partial<Stage> = {}): Stage => ({
  id: 'stg-1',
  code: 'STG-01',
  name: 'Main Auditorium',
  venue: 'Central Academic Block',
  capacity: 600,
  managerName: 'Dr. Haris',
  managerPhone: '9847000111',
  audioVisualStatus: 'OPERATIONAL',
  ...overrides,
});

const makeCompetition = (overrides: Partial<Competition> = {}): Competition => ({
  id: 'cmp-1',
  code: 'SR-01',
  name: 'English Elocution',
  categoryId: 'cat-sen',
  categoryName: 'Senior',
  type: 'SOLO',
  stageId: 'stg-1',
  stageName: 'Main Auditorium',
  date: '2026-12-13',
  timeSlot: '09:30 AM',
  durationMinutes: 60,
  entriesCount: 4,
  maxEntriesPerTeam: 2,
  assignedJudges: [],
  status: 'SCHEDULED',
  scheduleStatus: 'LIVE',
  criteria: [],
  ...overrides,
});

describe('buildPublicScheduleView', () => {
  it('populates Programs, Competitions, and Stage summaries even when schedule info lives only on competitions', () => {
    const view = buildPublicScheduleView({
      stages: [makeStage()],
      schedules: [],
      competitions: [
        makeCompetition(),
        makeCompetition({
          id: 'cmp-2',
          code: 'GN-01',
          name: 'Duff Muttu',
          type: 'GROUP',
          date: '2026-12-14',
          timeSlot: '02:00 PM',
          scheduleStatus: 'SCHEDULED',
        }),
        makeCompetition({
          id: 'cmp-3',
          code: 'SR-99',
          name: 'Unscheduled Essay',
          stageId: '',
          stageName: '',
          date: '',
          timeSlot: '',
        }),
      ],
    });

    expect(view.scheduledCompetitions).toHaveLength(2);
    expect(view.unscheduledCompetitions.map(c => c.id)).toEqual(['cmp-3']);
    expect(view.programsByDate).toHaveLength(2);
    expect(view.programsByDate[0][0]).toBe('2026-12-13');
    expect(view.programsByDate[0][1][0].name).toBe('English Elocution');
    expect(view.programsByDate[1][0]).toBe('2026-12-14');
    expect(view.programsByDate[1][1][0].type).toBe('GROUP');

    const stageSummary = view.stageSummaryById.get('stg-1');
    expect(stageSummary).toEqual({
      scheduledCount: 2,
      liveEventName: 'English Elocution',
      nextEventName: 'Duff Muttu',
    });
  });

  it('prefers explicit schedule slots without duplicating the same competition', () => {
    const explicitSlot: ScheduleSlot = {
      id: 'slot-1',
      competitionId: 'cmp-1',
      competitionName: 'English Elocution',
      categoryName: 'Senior',
      type: 'SOLO',
      stageId: 'stg-1',
      stageName: 'Main Auditorium',
      date: '2026-12-13',
      startTime: '10:00 AM',
      endTime: '11:30 AM',
      status: 'LIVE',
    };

    const view = buildPublicScheduleView({
      stages: [makeStage()],
      schedules: [explicitSlot],
      competitions: [makeCompetition()],
    });

    expect(view.scheduledCompetitions).toHaveLength(1);
    expect(view.scheduledCompetitions[0].timeSlot).toBe('10:00 AM – 11:30 AM');
    expect(view.programsByDate).toHaveLength(1);
    expect(view.programsByDate[0][1][0].timeSlot).toBe('10:00 AM – 11:30 AM');
  });

  it('sorts 12-hour AM/PM times chronologically rather than lexicographically', () => {
    const view = buildPublicScheduleView({
      stages: [makeStage()],
      schedules: [],
      competitions: [
        makeCompetition({ id: 'pm', name: 'Afternoon Event', timeSlot: '02:00 PM' }),
        makeCompetition({ id: 'am', name: 'Morning Event', timeSlot: '09:30 AM' }),
        makeCompetition({ id: 'noon', name: 'Noon Event', timeSlot: '12:15 PM' }),
      ],
    });

    expect(view.programsByDate[0][1].map(item => item.name)).toEqual([
      'Morning Event',
      'Noon Event',
      'Afternoon Event',
    ]);
  });
});
