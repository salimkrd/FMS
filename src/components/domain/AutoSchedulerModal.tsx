'use client';

import React, { useMemo, useState } from 'react';
import { auth } from '@/lib/firebase/client';
import { useFest } from '@/context/FestContext';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import {
  doesStageMatchCompetitionMode,
  findCompetitionsMissingDuration,
  generateConflictFreeSchedule,
  normalizeStageMode,
} from '@/domain/autoScheduler';
import type { CompetitionPerformanceMode, ScheduleSlot } from '@/types/fest';
import { AlertTriangle, CalendarClock, CheckCircle2, Sparkles, Clock } from 'lucide-react';

interface AutoSchedulerModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultDate: string;
  onCompleted: (message: string) => void;
}

export function AutoSchedulerModal({
  isOpen,
  onClose,
  defaultDate,
  onCompleted,
}: AutoSchedulerModalProps) {
  const {
    competitions,
    stages,
    registrations,
    schedules,
    scopedHeaders,
    addSchedule,
    deleteSchedule,
  } = useFest();
  const isDemoClient =
    process.env.NEXT_PUBLIC_DEMO_MODE === 'true' && !auth?.currentUser;

  const [date, setDate] = useState(defaultDate);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('12:00');
  const [bufferMinutes, setBufferMinutes] = useState(0);
  const [modeFilter, setModeFilter] = useState<'ALL' | CompetitionPerformanceMode>('ALL');
  const [replaceExisting, setReplaceExisting] = useState(false);

  const [selectedStageIds, setSelectedStageIds] = useState<string[]>(() =>
    stages.filter(s => s.audioVisualStatus !== 'MAINTENANCE').map(s => s.id)
  );
  const [selectedCompetitionIds, setSelectedCompetitionIds] = useState<string[]>(() => {
    const scheduledIds = new Set(schedules.map(slot => slot.competitionId));
    return competitions.filter(c => !scheduledIds.has(c.id)).map(c => c.id);
  });

  const [durationOverrides, setDurationOverrides] = useState<Record<string, string>>({});
  const [useFallbackDuration, setUseFallbackDuration] = useState(false);
  const [fallbackDurationMinutes, setFallbackDurationMinutes] = useState('60');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const filteredStages = useMemo(() => {
    return stages.filter(stage => {
      if (modeFilter === 'ALL') return true;
      const mode = normalizeStageMode(stage.stageMode);
      return mode === 'BOTH' || mode === modeFilter;
    });
  }, [stages, modeFilter]);

  const filteredCompetitions = useMemo(() => {
    return competitions.filter(comp => {
      if (modeFilter === 'ALL') return true;
      return !comp.performanceMode || comp.performanceMode === modeFilter;
    });
  }, [competitions, modeFilter]);

  const selectedStages = useMemo(
    () => stages.filter(s => selectedStageIds.includes(s.id)),
    [stages, selectedStageIds]
  );

  const selectedCompetitions = useMemo(
    () => competitions.filter(c => selectedCompetitionIds.includes(c.id)),
    [competitions, selectedCompetitionIds]
  );

  const numericOverrides = useMemo(() => {
    const map: Record<string, number> = {};
    for (const [id, raw] of Object.entries(durationOverrides)) {
      const val = Number(raw);
      if (Number.isFinite(val) && val >= 5) {
        map[id] = Math.round(val);
      }
    }
    return map;
  }, [durationOverrides]);

  const missingDurationList = useMemo(
    () => findCompetitionsMissingDuration(selectedCompetitions, numericOverrides),
    [selectedCompetitions, numericOverrides]
  );

  const resolvedFallback = useMemo(() => {
    if (!useFallbackDuration) return undefined;
    const parsed = Number(fallbackDurationMinutes);
    return Number.isFinite(parsed) && parsed >= 5 ? Math.round(parsed) : undefined;
  }, [useFallbackDuration, fallbackDurationMinutes]);

  const previewResult = useMemo(() => {
    if (!date || selectedStages.length === 0 || selectedCompetitions.length === 0) {
      return null;
    }
    try {
      return generateConflictFreeSchedule({
        date,
        startTime,
        endTime,
        competitions: selectedCompetitions,
        stages: selectedStages,
        registrations,
        existingSchedules: schedules,
        durationOverrides: numericOverrides,
        fallbackDurationMinutes: resolvedFallback,
        bufferMinutes,
        replaceExistingForSelected: replaceExisting,
      });
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Invalid schedule window.' };
    }
  }, [
    date,
    startTime,
    endTime,
    selectedCompetitions,
    selectedStages,
    registrations,
    schedules,
    numericOverrides,
    resolvedFallback,
    bufferMinutes,
    replaceExisting,
  ]);

  const toggleStage = (id: string) => {
    setSelectedStageIds(prev => (prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]));
  };

  const toggleCompetition = (id: string) => {
    setSelectedCompetitionIds(prev => (prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]));
  };

  const handleSelectUnscheduled = () => {
    const scheduledIds = new Set(schedules.map(slot => slot.competitionId));
    setSelectedCompetitionIds(
      filteredCompetitions.filter(c => !scheduledIds.has(c.id)).map(c => c.id)
    );
  };

  const handleApplySchedule = async () => {
    setError('');
    if (selectedStages.length === 0) {
      setError('Select at least one stage.');
      return;
    }
    if (selectedCompetitions.length === 0) {
      setError('Select at least one competition.');
      return;
    }
    if (missingDurationList.length > 0 && !resolvedFallback) {
      setError(
        `Enter durationMinutes for ${missingDurationList.map(c => c.competitionName).join(', ')} or enable "Use default duration" below.`
      );
      return;
    }
    if (previewResult && 'error' in previewResult) {
      setError(previewResult.error);
      return;
    }
    if (!previewResult || previewResult.slots.length === 0) {
      setError('No conflict-free slots could be generated within the selected time window and stages.');
      return;
    }

    setSubmitting(true);
    try {
      if (isDemoClient) {
        if (replaceExisting) {
          for (const oldId of previewResult.replacedSlotIds) {
            await deleteSchedule(oldId);
          }
        }
        for (const draft of previewResult.slots) {
          const payload: Omit<ScheduleSlot, 'id'> = {
            competitionId: draft.competitionId,
            competitionName: draft.competitionName,
            categoryName: draft.categoryName,
            type: draft.type,
            stageId: draft.stageId,
            stageName: draft.stageName,
            date: draft.date,
            startTime: draft.startTime,
            endTime: draft.endTime,
            status: 'SCHEDULED',
          };
          await addSchedule(payload);
        }
        onCompleted(`Auto-scheduled ${previewResult.slots.length} conflict-free slot(s) for ${date}.`);
        onClose();
        return;
      }

      const token = await auth?.currentUser?.getIdToken();
      if (!token) {
        throw new Error('Administrator sign-in is required to run Auto Scheduler.');
      }

      const res = await fetch('/api/admin/schedules/auto-schedule', {
        method: 'POST',
        headers: scopedHeaders({
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        }),
        body: JSON.stringify({
          date,
          startTime,
          endTime,
          stageIds: selectedStageIds,
          competitionIds: selectedCompetitionIds,
          durationOverrides: numericOverrides,
          fallbackDurationMinutes: resolvedFallback,
          bufferMinutes,
          replaceExistingForSelected: replaceExisting,
          dryRun: false,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Auto Scheduler failed (HTTP ${res.status}).`);
      }

      const createdCount = Array.isArray(data.createdSchedules) ? data.createdSchedules.length : previewResult.slots.length;
      const unscheduledCount = Array.isArray(data.unscheduled) ? data.unscheduled.length : 0;
      const summary =
        unscheduledCount > 0
          ? `Auto-scheduled ${createdCount} slot(s) for ${date} (${unscheduledCount} skipped/unplaced).`
          : `Auto-scheduled ${createdCount} conflict-free slot(s) for ${date}.`;
      onCompleted(summary);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to apply auto schedule.');
    } finally {
      setSubmitting(false);
    }
  };

  const validPreview = previewResult && !('error' in previewResult) ? previewResult : null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => { if (!submitting) onClose(); }}
      title="Conflict-Free Auto Scheduler"
      description="Generate non-overlapping timetables across stages while preventing solo or group participant clashes."
      maxWidth="2xl"
      footer={
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs text-slate-500">
            {validPreview
              ? `${validPreview.slots.length} slot(s) ready · ${validPreview.unscheduled.length} unplaced`
              : 'Configure window, stages, and competitions to preview'}
          </span>
          <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row">
            <Button type="button" variant="outline" size="md" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              leftIcon={<Sparkles className="h-4 w-4" />}
              onClick={handleApplySchedule}
              isLoading={submitting}
              disabled={submitting || !validPreview || validPreview.slots.length === 0 || (missingDurationList.length > 0 && !resolvedFallback)}
            >
              Generate &amp; Save ({validPreview?.slots.length || 0})
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        {/* Day, Time Window, Mode & Buffer */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
          <Input label="Festival Date" type="date" value={date} onChange={e => setDate(e.target.value)} required />
          <Input label="Window Start" type="time" value={startTime} onChange={e => setStartTime(e.target.value)} required />
          <Input label="Window End" type="time" value={endTime} onChange={e => setEndTime(e.target.value)} required />
          <Select
            label="Mode Filter"
            value={modeFilter}
            onChange={e => setModeFilter(e.target.value as 'ALL' | CompetitionPerformanceMode)}
            options={[
              { value: 'ALL', label: 'All (Stage & Off-Stage)' },
              { value: 'STAGE', label: 'On-Stage Only' },
              { value: 'OFF_STAGE', label: 'Off-Stage Only' },
            ]}
          />
          <Select
            label="Gap Buffer"
            value={String(bufferMinutes)}
            onChange={e => setBufferMinutes(Number(e.target.value))}
            options={[
              { value: '0', label: '0 min (Back-to-back)' },
              { value: '5', label: '5 min gap' },
              { value: '10', label: '10 min gap' },
              { value: '15', label: '15 min gap' },
            ]}
          />
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={replaceExisting}
            onChange={e => setReplaceExisting(e.target.checked)}
            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          Replace existing SCHEDULED slots on {date} for the selected competitions (LIVE / COMPLETED slots are never altered)
        </label>

        {/* Non-blocking Missing Duration Warning */}
        {missingDurationList.length > 0 && (
          <div
            role="status"
            data-testid="missing-duration-warning"
            className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 space-y-3"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-amber-950">
                  {missingDurationList.length} selected competition{missingDurationList.length === 1 ? '' : 's'} lack durationMinutes
                </p>
                <p className="mt-0.5 text-[11px] leading-4 text-amber-900">
                  Fill durations below or confirm a default duration before generating slots:
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {missingDurationList.map(item => (
                <div key={item.competitionId} className="flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-white px-2.5 py-1.5">
                  <span className="truncate text-xs font-medium text-slate-800" title={item.competitionName}>
                    {item.competitionCode ? `${item.competitionCode} · ` : ''}{item.competitionName}
                  </span>
                  <input
                    type="number"
                    min={5}
                    max={720}
                    placeholder="min"
                    aria-label={`Duration minutes for ${item.competitionName}`}
                    value={durationOverrides[item.competitionId] || ''}
                    onChange={e => setDurationOverrides(prev => ({ ...prev, [item.competitionId]: e.target.value }))}
                    className="w-20 rounded-md border border-slate-300 px-2 py-1 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-amber-200 pt-2.5">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-amber-950 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useFallbackDuration}
                  onChange={e => setUseFallbackDuration(e.target.checked)}
                  className="rounded border-amber-400 text-amber-600 focus:ring-amber-500"
                />
                Use default duration for remaining competitions:
              </label>
              <input
                type="number"
                min={5}
                max={720}
                value={fallbackDurationMinutes}
                onChange={e => setFallbackDurationMinutes(e.target.value)}
                disabled={!useFallbackDuration}
                className="w-20 rounded-md border border-amber-300 bg-white px-2 py-1 text-xs font-semibold text-slate-900 disabled:opacity-50"
              />
              <span className="text-[11px] text-amber-900">minutes</span>
            </div>
          </div>
        )}

        {/* Stages & Competitions Two-Column Picker */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Stages */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                Available Stages ({selectedStages.length}/{filteredStages.length})
              </h3>
              <button
                type="button"
                onClick={() =>
                  setSelectedStageIds(
                    selectedStageIds.length === filteredStages.length ? [] : filteredStages.map(s => s.id)
                  )
                }
                className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
              >
                {selectedStageIds.length === filteredStages.length ? 'Clear all' : 'Select all'}
              </button>
            </div>
            <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
              {filteredStages.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">No stages match the selected mode.</p>
              ) : (
                filteredStages.map(stage => {
                  const checked = selectedStageIds.includes(stage.id);
                  const mode = normalizeStageMode(stage.stageMode);
                  return (
                    <label
                      key={stage.id}
                      className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs cursor-pointer transition ${
                        checked ? 'border-blue-500 bg-white shadow-xs' : 'border-slate-200 bg-white/60 text-slate-600'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleStage(stage.id)}
                        className="rounded border-slate-300 text-blue-600"
                      />
                      <span className="font-semibold text-slate-900 truncate">{stage.name}</span>
                      <Badge
                        size="sm"
                        variant={mode === 'OFF_STAGE' ? 'warning' : mode === 'STAGE' ? 'info' : 'default'}
                        className="ml-auto shrink-0"
                      >
                        {mode === 'STAGE' ? 'Stage' : mode === 'OFF_STAGE' ? 'Off-Stage' : 'Both'}
                      </Badge>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          {/* Competitions */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                Competitions ({selectedCompetitions.length}/{filteredCompetitions.length})
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSelectUnscheduled}
                  className="text-[11px] font-semibold text-indigo-600 hover:underline cursor-pointer"
                >
                  Unscheduled
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedCompetitionIds(
                      selectedCompetitionIds.length === filteredCompetitions.length
                        ? []
                        : filteredCompetitions.map(c => c.id)
                    )
                  }
                  className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  {selectedCompetitionIds.length === filteredCompetitions.length ? 'Clear' : 'All'}
                </button>
              </div>
            </div>
            <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
              {filteredCompetitions.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">No competitions match the selected mode.</p>
              ) : (
                filteredCompetitions.map(comp => {
                  const checked = selectedCompetitionIds.includes(comp.id);
                  const hasStageMatch = selectedStages.some(s => doesStageMatchCompetitionMode(s, comp));
                  return (
                    <label
                      key={comp.id}
                      className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs cursor-pointer transition ${
                        checked ? 'border-blue-500 bg-white shadow-xs' : 'border-slate-200 bg-white/60 text-slate-600'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCompetition(comp.id)}
                        className="rounded border-slate-300 text-blue-600"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-slate-900">
                          {comp.code} · {comp.name}
                        </p>
                        <p className="truncate text-[10px] text-slate-500">
                          {comp.categoryName} · {comp.performanceMode === 'OFF_STAGE' ? 'Off-Stage' : 'Stage'}
                          {!hasStageMatch && checked ? ' · No compatible stage selected' : ''}
                        </p>
                      </div>
                      <span className="shrink-0 inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                        <Clock className="h-3 w-3" />
                        {comp.durationMinutes ? `${comp.durationMinutes}m` : 'Unset'}
                      </span>
                    </label>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Conflict-Free Timetable Preview */}
        {validPreview && (
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-blue-600" />
                <span className="text-xs font-bold text-slate-900">
                  Conflict-Free Preview ({validPreview.slots.length} slot{validPreview.slots.length === 1 ? '' : 's'})
                </span>
              </div>
              {validPreview.slots.length > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Zero participant overlaps
                </span>
              )}
            </div>

            {validPreview.slots.length === 0 ? (
              <p className="px-3.5 py-4 text-xs text-slate-500 text-center">
                No slots generated yet. Check durations, compatible stages, or expand the time window.
              </p>
            ) : (
              <div className="max-h-48 overflow-y-auto divide-y divide-slate-100">
                {validPreview.slots.map(slot => (
                  <div key={`${slot.competitionId}-${slot.stageId}-${slot.startMinutes}`} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 text-xs">
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-900">{slot.competitionCode} · {slot.competitionName}</span>
                      <span className="ml-2 text-slate-500">({slot.categoryName})</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="rounded-md bg-blue-50 px-2 py-0.5 font-medium text-blue-700">{slot.stageName}</span>
                      <span className="font-mono font-semibold text-slate-700">{slot.startTime} – {slot.endTime}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {validPreview.unscheduled.length > 0 && (
              <div className="border-t border-amber-200 bg-amber-50/60 px-3.5 py-2.5 space-y-1">
                <p className="text-[11px] font-bold text-amber-950">Unplaced Competitions ({validPreview.unscheduled.length})</p>
                {validPreview.unscheduled.map(item => (
                  <p key={item.competitionId} className="text-[11px] text-amber-900">
                    • <span className="font-semibold">{item.competitionName}</span>: {item.detail}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
