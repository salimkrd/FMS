'use client';

import React, { useMemo, useState } from 'react';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { PublicPageDisabledState } from '@/components/layout/PublicPageDisabledState';
import { useFest } from '@/context/FestContext';
import { isPublicPageVisible } from '@/domain/publicI18n';
import { formatPublicFestivalDates } from '@/components/layout/PublicIcon';
import { CalendarDays, ChevronDown, ChevronUp, MapPin, Radio } from 'lucide-react';

type ScheduleTab = 'stages' | 'programs' | 'competitions';

const STAGE_ACCENTS = [
  '#E6B450',
  '#4D8F63',
  '#C63D2F',
  '#60A5FA',
  '#C084FC',
  '#F59E0B',
  '#10B981',
  '#FB7185',
] as const;

export default function PublicSchedulePage() {
  const { stages, schedules, competitions, categories, theme } = useFest();
  const [activeTab, setActiveTab] = useState<ScheduleTab>('stages');

  // Competitions filter state
  const [dayFilter, setDayFilter] = useState('ALL');
  const [stageFilter, setStageFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [showCompleted, setShowCompleted] = useState(true);
  const [unscheduledOpen, setUnscheduledOpen] = useState(false);

  const formattedDates = formatPublicFestivalDates(theme.festivalStartDate, theme.festivalEndDate);

  const sortedSchedules = useMemo(
    () =>
      [...schedules].sort((a, b) =>
        `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)
      ),
    [schedules]
  );

  const schedulesByDate = useMemo(() => {
    const groups = new Map<string, typeof sortedSchedules>();
    for (const slot of sortedSchedules) {
      const key = slot.date || 'TBA';
      const arr = groups.get(key) || [];
      arr.push(slot);
      groups.set(key, arr);
    }
    return Array.from(groups.entries());
  }, [sortedSchedules]);

  const availableDays = useMemo(() => {
    const set = new Set<string>();
    for (const c of competitions) {
      if (c.date) set.add(c.date);
    }
    for (const s of schedules) {
      if (s.date) set.add(s.date);
    }
    return Array.from(set).sort();
  }, [competitions, schedules]);

  const { scheduledCompetitions, unscheduledCompetitions } = useMemo(() => {
    const slotByCompetitionId = new Map<string, (typeof schedules)[number]>();
    for (const slot of sortedSchedules) {
      if (slot.competitionId && !slotByCompetitionId.has(slot.competitionId)) {
        slotByCompetitionId.set(slot.competitionId, slot);
      }
    }

    const scheduled: Array<{
      id: string;
      name: string;
      categoryId: string;
      categoryName: string;
      date: string;
      timeSlot: string;
      stageId: string;
      stageName: string;
      scheduleStatus: string;
    }> = [];
    const unscheduled: typeof competitions = [];
    const seenCompetitionIds = new Set<string>();

    for (const comp of competitions) {
      seenCompetitionIds.add(comp.id);
      const slot = slotByCompetitionId.get(comp.id);
      const date = slot?.date || comp.date || '';
      const timeSlot = slot
        ? `${slot.startTime}${slot.endTime ? ` – ${slot.endTime}` : ''}`
        : comp.timeSlot || '';
      const stageId = slot?.stageId || comp.stageId || '';
      const stageName = slot?.stageName || comp.stageName || '';
      const scheduleStatus = slot?.status || comp.scheduleStatus || 'SCHEDULED';

      if (date || timeSlot || stageName) {
        scheduled.push({
          id: comp.id,
          name: comp.name,
          categoryId: comp.categoryId,
          categoryName: comp.categoryName,
          date,
          timeSlot,
          stageId,
          stageName,
          scheduleStatus,
        });
      } else {
        unscheduled.push(comp);
      }
    }

    for (const slot of sortedSchedules) {
      if (slot.competitionId && seenCompetitionIds.has(slot.competitionId)) continue;
      scheduled.push({
        id: slot.id,
        name: slot.competitionName,
        categoryId: '',
        categoryName: slot.categoryName || '',
        date: slot.date || '',
        timeSlot: `${slot.startTime}${slot.endTime ? ` – ${slot.endTime}` : ''}`,
        stageId: slot.stageId || '',
        stageName: slot.stageName || '',
        scheduleStatus: slot.status || 'SCHEDULED',
      });
    }

    scheduled.sort((a, b) =>
      `${a.date} ${a.timeSlot}`.localeCompare(`${b.date} ${b.timeSlot}`) || a.name.localeCompare(b.name)
    );

    return { scheduledCompetitions: scheduled, unscheduledCompetitions: unscheduled };
  }, [competitions, sortedSchedules]);

  const filteredCompetitions = useMemo(() => {
    return scheduledCompetitions.filter(c => {
      if (!showCompleted && c.scheduleStatus === 'COMPLETED') return false;
      if (dayFilter !== 'ALL' && c.date !== dayFilter) return false;
      if (stageFilter !== 'ALL' && c.stageId !== stageFilter && c.stageName !== stageFilter) return false;
      if (categoryFilter !== 'ALL' && c.categoryId !== categoryFilter && c.categoryName !== categoryFilter) return false;
      return true;
    });
  }, [scheduledCompetitions, showCompleted, dayFilter, stageFilter, categoryFilter]);

  const statusBadgeClass = (status?: string) => {
    if (status === 'LIVE') return 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/35';
    if (status === 'COMPLETED') return 'bg-[rgba(var(--fest-text-rgb,244,239,230),0.08)] text-[var(--fest-text-muted,#BDB4A6)] border border-[rgba(var(--fest-text-rgb,244,239,230),0.12)]';
    if (status === 'DELAYED') return 'bg-amber-500/20 text-amber-400 border border-amber-500/35';
    return 'bg-[rgba(var(--fest-text-rgb,244,239,230),0.06)] text-[var(--fest-card-text,var(--fest-text,#F4EFE6))] border border-[rgba(var(--fest-text-rgb,244,239,230),0.15)]';
  };

  if (!isPublicPageVisible(theme, 'schedule')) {
    return (
      <PublicLayout>
        <PublicPageDisabledState
          title="Programme Schedule Unavailable"
          description="The public schedule page is currently hidden by the festival administrator."
        />
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <div className="public-page-stack relative max-w-6xl mx-auto space-y-8 py-4 sm:py-8">
        {/* Editorial Header */}
        <header className="space-y-3 border-b border-[rgba(var(--fest-text-rgb,244,239,230),0.12)] pb-7">
          <span className="fest-kicker block">Schedule</span>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[var(--fest-section-heading,var(--fest-text,#F4EFE6))]">
            Programme
          </h1>
          <p className="text-sm text-[var(--fest-text-muted,#BDB4A6)]">
            {formattedDates}
            {theme.location?.trim() || theme.institutionName?.trim()
              ? ` · ${theme.location?.trim() || theme.institutionName?.trim()}`
              : ''}
          </p>
        </header>

        {/* Segmented Tab Switcher */}
        <div className="space-y-4">
          <div
            role="tablist"
            aria-label="Schedule views"
            className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1.35fr)] sm:grid-cols-3 gap-1 rounded-xl border border-[var(--fest-container-border,rgba(255,255,255,0.12))] bg-[var(--fest-card,#272320)] p-1"
          >
            {(
              [
                ['stages', 'Stages'],
                ['programs', 'Programs'],
                ['competitions', 'Competitions'],
              ] as const
            ).map(([tabKey, label]) => {
              const active = activeTab === tabKey;
              return (
                <button
                  key={tabKey}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tabKey)}
                  className={`min-w-0 flex items-center justify-center text-center leading-tight py-2.5 px-1.5 sm:px-3 rounded-lg text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.03em] sm:tracking-[0.14em] transition-all cursor-pointer ${
                    active
                      ? 'text-[var(--fest-on-secondary,#FFFDF8)] shadow-md'
                      : 'text-[var(--fest-text-muted,#BDB4A6)] hover:text-[var(--fest-card-text,var(--fest-text,#F4EFE6))]'
                  }`}
                  style={active ? { backgroundColor: 'var(--fest-secondary, #C63D2F)' } : undefined}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 rounded-lg border border-[var(--fest-container-border,rgba(255,255,255,0.12))] bg-[var(--fest-card,#272320)] px-3.5 sm:px-4 py-2.5 text-xs text-[var(--fest-text-muted,#BDB4A6)]">
            <span className="inline-flex items-center gap-2 font-medium">
              <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" aria-hidden="true" />
              <span>All stage times update live</span>
            </span>
            <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--fest-card-text,var(--fest-text,#F4EFE6))] opacity-80">
              {stages.length} stages · {competitions.length} events
            </span>
          </div>
        </div>

        {/* TAB 1: STAGES */}
        {activeTab === 'stages' && (
          <section className="space-y-4">
            {stages.length === 0 ? (
              <div className="rounded-xl border border-[var(--fest-container-border,rgba(255,255,255,0.12))] bg-[var(--fest-card,#272320)] p-10 text-center text-sm text-[var(--fest-text-muted,#BDB4A6)]">
                Stage venues will appear here once configured.
              </div>
            ) : (
              stages.map((stage, idx) => {
                const accent = STAGE_ACCENTS[idx % STAGE_ACCENTS.length];
                const detail = theme.stageDescriptions?.[stage.id];
                return (
                  <article
                    key={stage.id}
                    className="rounded-xl border border-[var(--fest-container-border,rgba(255,255,255,0.12))] bg-[var(--fest-card,#272320)] text-[var(--fest-card-text,var(--fest-text,#F4EFE6))] p-5 sm:p-6 border-l-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md"
                    style={{ borderLeftColor: accent }}
                  >
                    <div className="flex items-start gap-4 min-w-0">
                      <span
                        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-extrabold tabular-nums"
                        style={{
                          backgroundColor: `${accent}22`,
                          color: accent,
                          border: `1px solid ${accent}55`,
                        }}
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-lg font-bold text-[var(--fest-card-text,var(--fest-text,#F4EFE6))]">{stage.name}</h2>
                          {detail?.subtitle && (
                            <span className="text-xs font-medium text-[var(--fest-text-muted,#BDB4A6)]">· {detail.subtitle}</span>
                          )}
                        </div>
                        {stage.venue && (
                          <p className="text-xs text-[var(--fest-text-muted,#BDB4A6)] inline-flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: accent }} aria-hidden="true" />
                            <span>{stage.venue}</span>
                          </p>
                        )}
                        {detail?.description && (
                          <p className="text-xs text-[var(--fest-text-muted,#BDB4A6)] leading-relaxed pt-1">{detail.description}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {stage.currentEvent && (
                        <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3 py-1 text-[11px] font-bold text-emerald-400">
                          Now: {stage.currentEvent}
                        </span>
                      )}
                      {stage.capacity > 0 && (
                        <span className="rounded-full border border-[rgba(var(--fest-text-rgb,244,239,230),0.15)] bg-[rgba(var(--fest-text-rgb,244,239,230),0.06)] px-3 py-1 text-[11px] font-mono text-[var(--fest-text-muted,#BDB4A6)]">
                          Cap {stage.capacity}
                        </span>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </section>
        )}

        {/* TAB 2: PROGRAMS (SCHEDULE SLOTS) */}
        {activeTab === 'programs' && (
          <section className="space-y-8">
            {schedulesByDate.length === 0 ? (
              <div className="rounded-xl border border-[var(--fest-container-border,rgba(255,255,255,0.12))] bg-[var(--fest-card,#272320)] p-10 text-center text-sm text-[var(--fest-text-muted,#BDB4A6)]">
                Scheduled programme slots will appear here once published.
              </div>
            ) : (
              schedulesByDate.map(([dateLabel, items]) => (
                <div key={dateLabel} className="space-y-3">
                  <h2 className="fest-kicker flex items-center gap-2">
                    <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{dateLabel}</span>
                  </h2>
                  <div className="space-y-3">
                    {items.map((slot, idx) => {
                      const accent = STAGE_ACCENTS[idx % STAGE_ACCENTS.length];
                      return (
                        <article
                          key={slot.id}
                          className="rounded-xl border border-[var(--fest-container-border,rgba(255,255,255,0.12))] bg-[var(--fest-card,#272320)] text-[var(--fest-card-text,var(--fest-text,#F4EFE6))] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className="rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                                style={{ backgroundColor: `${accent}22`, color: accent }}
                              >
                                {slot.stageName}
                              </span>
                              <span className="text-xs text-[var(--fest-text-muted,#BDB4A6)]">
                                {slot.categoryName} · {slot.type === 'GROUP' ? 'Group' : 'Individual'}
                              </span>
                            </div>
                            <h3 className="text-base font-bold text-[var(--fest-card-text,var(--fest-text,#F4EFE6))]">{slot.competitionName}</h3>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                            <span className="font-mono text-xs font-bold text-[var(--fest-card-text,var(--fest-text,#F4EFE6))]">
                              {slot.startTime}{slot.endTime ? ` – ${slot.endTime}` : ''}
                            </span>
                            <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${statusBadgeClass(slot.status)}`}>
                              {slot.status}
                            </span>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </section>
        )}

        {/* TAB 3: COMPETITIONS TIMETABLE */}
        {activeTab === 'competitions' && (
          <section className="space-y-6">
            {/* 3-Column Filter Card */}
            <div className="rounded-xl border border-[var(--fest-container-border,rgba(255,255,255,0.12))] bg-[var(--fest-card,#272320)] p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--fest-text-muted,#BDB4A6)] mb-1.5" htmlFor="sched-day">
                    Day
                  </label>
                  <select
                    id="sched-day"
                    value={dayFilter}
                    onChange={e => setDayFilter(e.target.value)}
                    className="w-full h-10 rounded-lg border border-[rgba(var(--fest-text-rgb,244,239,230),0.16)] bg-[var(--fest-surface,#1E1B19)] px-3 text-xs text-[var(--fest-text,#F4EFE6)] focus:border-[var(--fest-accent,#E6B450)] focus:outline-none cursor-pointer"
                  >
                    <option value="ALL">All days</option>
                    {availableDays.map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--fest-text-muted,#BDB4A6)] mb-1.5" htmlFor="sched-stage">
                    Stage
                  </label>
                  <select
                    id="sched-stage"
                    value={stageFilter}
                    onChange={e => setStageFilter(e.target.value)}
                    className="w-full h-10 rounded-lg border border-[rgba(var(--fest-text-rgb,244,239,230),0.16)] bg-[var(--fest-surface,#1E1B19)] px-3 text-xs text-[var(--fest-text,#F4EFE6)] focus:border-[var(--fest-accent,#E6B450)] focus:outline-none cursor-pointer"
                  >
                    <option value="ALL">All stages</option>
                    {stages.map(st => (
                      <option key={st.id} value={st.id}>{st.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--fest-text-muted,#BDB4A6)] mb-1.5" htmlFor="sched-cat">
                    Category
                  </label>
                  <select
                    id="sched-cat"
                    value={categoryFilter}
                    onChange={e => setCategoryFilter(e.target.value)}
                    className="w-full h-10 rounded-lg border border-[rgba(var(--fest-text-rgb,244,239,230),0.16)] bg-[var(--fest-surface,#1E1B19)] px-3 text-xs text-[var(--fest-text,#F4EFE6)] focus:border-[var(--fest-accent,#E6B450)] focus:outline-none cursor-pointer"
                  >
                    <option value="ALL">All categories</option>
                    {categories.map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[rgba(var(--fest-text-rgb,244,239,230),0.1)] text-xs text-[var(--fest-text-muted,#BDB4A6)]">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showCompleted}
                    onChange={e => setShowCompleted(e.target.checked)}
                    className="h-4 w-4 accent-[var(--fest-accent,#E6B450)]"
                  />
                  <span>Show completed</span>
                </label>
                <span>
                  Showing <strong className="text-[var(--fest-card-text,var(--fest-text,#F4EFE6))]">{filteredCompetitions.length}</strong> of {scheduledCompetitions.length}
                </span>
              </div>
            </div>

            {/* Filtered Competition Timetable List */}
            {filteredCompetitions.length === 0 ? (
              <div className="rounded-xl border border-[var(--fest-container-border,rgba(255,255,255,0.12))] bg-[var(--fest-card,#272320)] p-10 text-center text-sm text-[var(--fest-text-muted,#BDB4A6)]">
                No scheduled competitions match the selected filters.
              </div>
            ) : (
              <div className="rounded-xl border border-[var(--fest-container-border,rgba(255,255,255,0.12))] bg-[var(--fest-card,#272320)] divide-y divide-[rgba(var(--fest-text-rgb,244,239,230),0.1)] overflow-hidden">
                {filteredCompetitions.map(comp => (
                  <article
                    key={comp.id}
                    className="px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-bold" style={{ color: 'var(--fest-accent, #E6B450)' }}>
                          {comp.date || 'TBA'}{comp.timeSlot ? ` · ${comp.timeSlot}` : ''}
                        </span>
                        <span className="text-[var(--fest-text-muted,#BDB4A6)]">· {comp.categoryName}</span>
                      </div>
                      <h3 className="text-sm sm:text-base font-bold text-[var(--fest-card-text,var(--fest-text,#F4EFE6))]">{comp.name}</h3>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                      {comp.stageName && (
                        <span className="rounded-full bg-emerald-500/15 border border-emerald-500/25 px-3 py-1 text-[11px] font-bold text-emerald-400">
                          {comp.stageName}
                        </span>
                      )}
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${statusBadgeClass(comp.scheduleStatus || 'SCHEDULED')}`}>
                        {comp.scheduleStatus || 'SCHEDULED'}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {/* Collapsible Not Yet Scheduled Accordion */}
            {unscheduledCompetitions.length > 0 && (
              <div className="rounded-xl border border-[var(--fest-container-border,rgba(255,255,255,0.12))] bg-[var(--fest-card,#272320)] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setUnscheduledOpen(prev => !prev)}
                  className="w-full flex items-center justify-between px-5 py-3.5 text-xs font-bold uppercase tracking-[0.16em] text-[var(--fest-text-muted,#BDB4A6)] hover:text-[var(--fest-card-text,var(--fest-text,#F4EFE6))] cursor-pointer"
                >
                  <span>Not yet scheduled ({unscheduledCompetitions.length})</span>
                  {unscheduledOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {unscheduledOpen && (
                  <div className="border-t border-[rgba(var(--fest-text-rgb,244,239,230),0.1)] divide-y divide-[rgba(var(--fest-text-rgb,244,239,230),0.06)]">
                    {unscheduledCompetitions.map(comp => (
                      <div key={comp.id} className="px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[var(--fest-card-text,var(--fest-text,#F4EFE6))] min-w-0">{comp.name}</span>
                        <span className="text-[var(--fest-text-muted,#BDB4A6)] shrink-0">{comp.categoryName}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </div>
    </PublicLayout>
  );
}
