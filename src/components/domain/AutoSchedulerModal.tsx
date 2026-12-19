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
  calculateTimeWindowsCapacityMinutes,
  doesStageMatchCompetitionMode,
  findCompetitionsMissingDuration,
  formatMinutesToStoredTime,
  formatStoredTimeTo24Hour,
  generateConflictFreeSchedule,
  normalizeStageMode,
  parseScheduleTimeToMinutes,
  validatePreviewSlotConflicts,
  type AutoScheduleTimeWindow,
  type GeneratedScheduleSlotDraft,
  type MissingDurationBehavior,
  type UnscheduledCompetitionItem,
} from '@/domain/autoScheduler';
import type { CompetitionPerformanceMode, ScheduleSlot } from '@/types/fest';
import { AlertTriangle, ArrowLeft, CalendarClock, CheckCircle2, Clock, Plus, RotateCcw, Search, Sparkles, Trash2, X } from 'lucide-react';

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
    categories,
    stages,
    registrations,
    markEntries,
    schedules,
    scopedHeaders,
    addSchedule,
    deleteSchedule,
    updateCompetition,
  } = useFest();
  const isDemoClient =
    process.env.NEXT_PUBLIC_DEMO_MODE === 'true' && !auth?.currentUser;

  const [date, setDate] = useState(defaultDate);
  const [timeWindows, setTimeWindows] = useState<AutoScheduleTimeWindow[]>([
    { startTime: '09:00', endTime: '12:00' },
  ]);
  const [stageBufferMinutes, setStageBufferMinutes] = useState(5);
  const [participantBufferMinutes, setParticipantBufferMinutes] = useState(10);
  const [modeFilter, setModeFilter] = useState<'ALL' | CompetitionPerformanceMode>('ALL');
  const [replaceExisting, setReplaceExisting] = useState(false);

  // Explicit scheduler rules
  const [allowParallelAcrossStages, setAllowParallelAcrossStages] = useState(true);
  const [avoidBackToBackSameCategory, setAvoidBackToBackSameCategory] = useState(false);
  const [protectEmptyOpenCategoryOverlap, setProtectEmptyOpenCategoryOverlap] = useState(true);
  const [avoidJudgeOverlap, setAvoidJudgeOverlap] = useState(true);

  // Competition picker filters
  const [compSearch, setCompSearch] = useState('');
  const [compCategoryFilter, setCompCategoryFilter] = useState('ALL');

  const [selectedStageIds, setSelectedStageIds] = useState<string[]>(() =>
    stages.filter(s => s.audioVisualStatus !== 'MAINTENANCE').map(s => s.id)
  );
  const [selectedCompetitionIds, setSelectedCompetitionIds] = useState<string[]>(() => {
    const scheduledIds = new Set(schedules.map(slot => slot.competitionId));
    return competitions.filter(c => !scheduledIds.has(c.id)).map(c => c.id);
  });

  const [durationOverrides, setDurationOverrides] = useState<Record<string, string>>({});
  const [missingDurationBehavior, setMissingDurationBehavior] = useState<MissingDurationBehavior>('WARN_SKIP');
  const [fallbackDurationMinutes, setFallbackDurationMinutes] = useState('60');
  const [step, setStep] = useState<'CONFIG' | 'PREVIEW'>('CONFIG');
  const [editableSlots, setEditableSlots] = useState<GeneratedScheduleSlotDraft[]>([]);
  const [unscheduledItems, setUnscheduledItems] = useState<UnscheduledCompetitionItem[]>([]);
  const [replacedSlotIds, setReplacedSlotIds] = useState<string[]>([]);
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
    const term = compSearch.trim().toLowerCase();
    return competitions.filter(comp => {
      if (modeFilter !== 'ALL' && comp.performanceMode && comp.performanceMode !== modeFilter) {
        return false;
      }
      if (compCategoryFilter !== 'ALL' && comp.categoryId !== compCategoryFilter) {
        return false;
      }
      if (term) {
        const hay = `${comp.code || ''} ${comp.name || ''} ${comp.categoryName || ''}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [competitions, modeFilter, compCategoryFilter, compSearch]);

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
      if (Number.isFinite(val) && val > 0) {
        map[id] = Math.round(val);
      }
    }
    return map;
  }, [durationOverrides]);

  const durationUpdatesToPersist = useMemo(() => {
    const updates: Record<string, number> = {};
    for (const comp of competitions) {
      const entered = numericOverrides[comp.id];
      if (typeof entered === 'number' && entered > 0 && comp.durationMinutes !== entered) {
        updates[comp.id] = entered;
      }
    }
    return updates;
  }, [competitions, numericOverrides]);

  const missingDurationList = useMemo(
    () => findCompetitionsMissingDuration(selectedCompetitions, numericOverrides),
    [selectedCompetitions, numericOverrides]
  );

  const summaryCounters = useMemo(() => {
    let enteredMinutesTotal = 0;
    for (const comp of selectedCompetitions) {
      const dur = numericOverrides[comp.id] ?? comp.durationMinutes;
      if (typeof dur === 'number' && Number.isFinite(dur) && dur > 0) {
        enteredMinutesTotal += Math.round(dur);
      }
    }
    const perStageCapacity = calculateTimeWindowsCapacityMinutes(timeWindows);
    const totalCapacity = perStageCapacity * selectedStages.length;
    return {
      selectedCount: selectedCompetitions.length,
      enteredMinutesTotal,
      missingCount: missingDurationList.length,
      perStageCapacity,
      totalCapacity,
    };
  }, [selectedCompetitions, numericOverrides, missingDurationList.length, timeWindows, selectedStages.length]);

  const resolvedFallback = useMemo(() => {
    if (missingDurationBehavior !== 'USE_FALLBACK') return undefined;
    const parsed = Number(fallbackDurationMinutes);
    return Number.isFinite(parsed) && parsed >= 5 ? Math.round(parsed) : undefined;
  }, [missingDurationBehavior, fallbackDurationMinutes]);

  const previewValidation = useMemo(() => {
    return validatePreviewSlotConflicts({
      date,
      slots: editableSlots,
      timeWindows,
      competitions,
      stages,
      registrations,
      judgeAssignments: markEntries,
      existingSchedules: schedules,
      stageBufferMinutes,
      participantBufferMinutes,
      allowParallelAcrossStages,
      avoidJudgeOverlap,
      replaceExistingForSelected: replaceExisting,
    });
  }, [
    date,
    editableSlots,
    timeWindows,
    competitions,
    stages,
    registrations,
    markEntries,
    schedules,
    stageBufferMinutes,
    participantBufferMinutes,
    allowParallelAcrossStages,
    avoidJudgeOverlap,
    replaceExisting,
  ]);

  const addTimeWindow = () => {
    setTimeWindows(prev => {
      const last = prev[prev.length - 1];
      const nextStart = last?.endTime === '12:00' ? '14:00' : '14:00';
      return [...prev, { startTime: nextStart, endTime: '17:00' }];
    });
  };

  const updateTimeWindow = (index: number, field: keyof AutoScheduleTimeWindow, value: string) => {
    setTimeWindows(prev => prev.map((win, idx) => (idx === index ? { ...win, [field]: value } : win)));
  };

  const removeTimeWindow = (index: number) => {
    setTimeWindows(prev => (prev.length > 1 ? prev.filter((_, idx) => idx !== index) : prev));
  };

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

  const handleGeneratePreview = () => {
    setError('');
    if (!date) {
      setError('Select a valid schedule date.');
      return;
    }
    if (selectedStages.length === 0) {
      setError('Select at least one stage.');
      return;
    }
    if (selectedCompetitions.length === 0) {
      setError('Select at least one competition.');
      return;
    }
    if (missingDurationList.length > 0 && missingDurationBehavior === 'USE_FALLBACK' && !resolvedFallback) {
      setError('Enter a valid fallback duration (at least 5 minutes) or switch Missing Duration Behavior to "Warn & Skip".');
      return;
    }

    try {
      const generated = generateConflictFreeSchedule({
        date,
        timeWindows,
        competitions: selectedCompetitions,
        categories,
        stages: selectedStages,
        registrations,
        judgeAssignments: markEntries,
        existingSchedules: schedules,
        durationOverrides: numericOverrides,
        fallbackDurationMinutes: resolvedFallback,
        missingDurationBehavior,
        stageBufferMinutes,
        participantBufferMinutes,
        allowParallelAcrossStages,
        avoidBackToBackSameCategory,
        protectEmptyOpenCategoryOverlap,
        avoidJudgeOverlap,
        replaceExistingForSelected: replaceExisting,
      });
      setEditableSlots(generated.slots);
      setUnscheduledItems(generated.unscheduled);
      setReplacedSlotIds(generated.replacedSlotIds);
      setStep('PREVIEW');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate preview.');
    }
  };

  const updatePreviewSlotStage = (index: number, nextStageId: string) => {
    const nextStage = stages.find(s => s.id === nextStageId);
    if (!nextStage) return;
    setEditableSlots(prev =>
      prev.map((slot, idx) =>
        idx === index
          ? { ...slot, stageId: nextStage.id, stageName: nextStage.name }
          : slot
      )
    );
  };

  const updatePreviewSlotTime = (index: number, field: 'startTime' | 'endTime', time24: string) => {
    if (!time24) return;
    const nextMinutes = parseScheduleTimeToMinutes(time24);
    if (!Number.isFinite(nextMinutes)) return;
    setEditableSlots(prev =>
      prev.map((slot, idx) => {
        if (idx !== index) return slot;
        const nextStartMinutes = field === 'startTime' ? nextMinutes : slot.startMinutes;
        const nextEndMinutes = field === 'endTime' ? nextMinutes : slot.endMinutes;
        return {
          ...slot,
          startTime: field === 'startTime' ? formatMinutesToStoredTime(nextMinutes) : slot.startTime,
          endTime: field === 'endTime' ? formatMinutesToStoredTime(nextMinutes) : slot.endTime,
          startMinutes: nextStartMinutes,
          endMinutes: nextEndMinutes,
          durationMinutes: Math.max(0, nextEndMinutes - nextStartMinutes),
        };
      })
    );
  };

  const removePreviewSlot = (index: number) => {
    setEditableSlots(prev => prev.filter((_, idx) => idx !== index));
  };

  const handleClose = () => {
    if (submitting) return;
    setStep('CONFIG');
    setError('');
    onClose();
  };

  const handleApplySchedule = async () => {
    setError('');
    if (editableSlots.length === 0) {
      setError('No schedule slots to save. Re-run Auto Scheduler or adjust your selections.');
      return;
    }
    if (!previewValidation.valid) {
      setError(previewValidation.conflicts[0]?.message || 'Resolve preview conflicts before saving.');
      return;
    }

    setSubmitting(true);
    try {
      if (isDemoClient) {
        for (const [compId, durationMinutes] of Object.entries(durationUpdatesToPersist)) {
          await updateCompetition(compId, { durationMinutes });
        }
        if (replaceExisting) {
          const activeCompSet = new Set(editableSlots.map(s => s.competitionId));
          const toDelete = schedules
            .filter(s => s.date === date && activeCompSet.has(s.competitionId) && s.status === 'SCHEDULED')
            .map(s => s.id);
          const deleteIds = Array.from(new Set([...replacedSlotIds, ...toDelete]));
          for (const oldId of deleteIds) {
            await deleteSchedule(oldId);
          }
        }
        for (const draft of editableSlots) {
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
        setStep('CONFIG');
        onCompleted(`Auto-scheduled ${editableSlots.length} conflict-free slot(s) for ${date}.`);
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
          startTime: timeWindows[0]?.startTime || '09:00',
          endTime: timeWindows[0]?.endTime || '12:00',
          timeWindows,
          stageIds: selectedStageIds,
          competitionIds: selectedCompetitionIds,
          durationOverrides: numericOverrides,
          durationUpdates: durationUpdatesToPersist,
          slots: editableSlots,
          fallbackDurationMinutes: resolvedFallback,
          missingDurationBehavior,
          stageBufferMinutes,
          participantBufferMinutes,
          allowParallelAcrossStages,
          avoidBackToBackSameCategory,
          protectEmptyOpenCategoryOverlap,
          avoidJudgeOverlap,
          replaceExistingForSelected: replaceExisting,
          dryRun: false,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Auto Scheduler failed (HTTP ${res.status}).`);
      }

      const createdCount = Array.isArray(data.createdSchedules) ? data.createdSchedules.length : editableSlots.length;
      const unscheduledCount = unscheduledItems.length;
      const summary =
        unscheduledCount > 0
          ? `Auto-scheduled ${createdCount} slot(s) for ${date} (${unscheduledCount} skipped/unplaced).`
          : `Auto-scheduled ${createdCount} conflict-free slot(s) for ${date}.`;
      setStep('CONFIG');
      onCompleted(summary);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to apply auto schedule.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Conflict-Free Auto Scheduler"
      description={
        step === 'CONFIG'
          ? 'Step 1 of 2 · Configure windows, rules, stages, and competition durations.'
          : 'Step 2 of 2 · Review generated slots, adjust stage/times manually if needed, and confirm.'
      }
      maxWidth="2xl"
      footer={
        step === 'CONFIG' ? (
          <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs text-slate-600" data-testid="scheduler-capacity-summary">
              {summaryCounters.selectedCount} selected · {summaryCounters.enteredMinutesTotal}m entered ·{' '}
              {summaryCounters.missingCount} missing · {summaryCounters.perStageCapacity}m/stage ({summaryCounters.totalCapacity}m total)
            </span>
            <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row">
              <Button type="button" variant="outline" size="md" onClick={handleClose} disabled={submitting}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                size="md"
                leftIcon={<Sparkles className="h-4 w-4" />}
                onClick={handleGeneratePreview}
                disabled={
                  selectedStages.length === 0 ||
                  selectedCompetitions.length === 0 ||
                  summaryCounters.perStageCapacity <= 0 ||
                  (missingDurationList.length > 0 && missingDurationBehavior === 'USE_FALLBACK' && !resolvedFallback)
                }
              >
                Generate Preview ({selectedCompetitions.length})
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs text-slate-600">
              {previewValidation.valid
                ? `${editableSlots.length} slot(s) validated · Zero conflicts`
                : `${previewValidation.conflicts.length} conflict warning(s) must be resolved`}
            </span>
            <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row">
              <Button
                type="button"
                variant="outline"
                size="md"
                leftIcon={<ArrowLeft className="h-4 w-4" />}
                onClick={() => {
                  setError('');
                  setStep('CONFIG');
                }}
                disabled={submitting}
              >
                Edit selection &amp; windows
              </Button>
              <Button
                type="button"
                variant="primary"
                size="md"
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
                onClick={handleApplySchedule}
                isLoading={submitting}
                disabled={submitting || editableSlots.length === 0 || !previewValidation.valid}
              >
                Confirm &amp; Save ({editableSlots.length})
              </Button>
            </div>
          </div>
        )
      }
    >
      <div className="space-y-5">
        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        {step === 'CONFIG' && (
          <>

        {/* Day, Buffers, Mode & Multiple Time Windows */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <Input label="Festival Date" type="date" value={date} onChange={e => setDate(e.target.value)} required />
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
          <Input
            label="Stage Buffer (min)"
            type="number"
            min={0}
            max={120}
            value={String(stageBufferMinutes)}
            onChange={e => setStageBufferMinutes(Math.max(0, Number(e.target.value) || 0))}
          />
          <Input
            label="Participant Buffer (min)"
            type="number"
            min={0}
            max={120}
            value={String(participantBufferMinutes)}
            onChange={e => setParticipantBufferMinutes(Math.max(0, Number(e.target.value) || 0))}
          />
        </div>

        {/* Multiple Time Windows */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-700">
              Time Windows on {date} ({timeWindows.length})
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={addTimeWindow}
            >
              Add Time Window
            </Button>
          </div>
          <div className="space-y-2">
            {timeWindows.map((win, idx) => (
              <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto] items-end">
                <Input
                  label={`Window ${idx + 1} Start`}
                  type="time"
                  value={win.startTime}
                  onChange={e => updateTimeWindow(idx, 'startTime', e.target.value)}
                  required
                />
                <Input
                  label={`Window ${idx + 1} End`}
                  type="time"
                  value={win.endTime}
                  onChange={e => updateTimeWindow(idx, 'endTime', e.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => removeTimeWindow(idx)}
                  disabled={timeWindows.length <= 1}
                  aria-label={`Remove time window ${idx + 1}`}
                  className="h-10 px-2.5 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-red-600 hover:border-red-200 disabled:opacity-40 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Explicit Scheduling Rules */}
        <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
          <span className="text-xs font-bold uppercase tracking-wide text-slate-700 block">
            Conflict &amp; Placement Rules
          </span>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs text-slate-700">
            <label className="inline-flex items-center gap-2 font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={allowParallelAcrossStages}
                onChange={e => setAllowParallelAcrossStages(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              Allow parallel across stages
            </label>
            <label className="inline-flex items-center gap-2 font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={avoidBackToBackSameCategory}
                onChange={e => setAvoidBackToBackSameCategory(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              Avoid back-to-back in same category
            </label>
            <label className="inline-flex items-center gap-2 font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={protectEmptyOpenCategoryOverlap}
                onChange={e => setProtectEmptyOpenCategoryOverlap(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              Protect empty open-category overlap
            </label>
            <label className="inline-flex items-center gap-2 font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={avoidJudgeOverlap}
                onChange={e => setAvoidJudgeOverlap(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              Avoid judge overlap
            </label>
            <label className="inline-flex items-center gap-2 font-medium cursor-pointer sm:col-span-2">
              <input
                type="checkbox"
                checked={replaceExisting}
                onChange={e => setReplaceExisting(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              Replace existing SCHEDULED slots on {date} for selected competitions (LIVE / COMPLETED preserved)
            </label>
          </div>
        </div>

        {/* Missing Duration Behavior & Inline Warning */}
        {missingDurationList.length > 0 && (
          <div
            role="status"
            data-testid="missing-duration-warning"
            className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 space-y-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-amber-950">
                    {missingDurationList.length} selected competition{missingDurationList.length === 1 ? '' : 's'} lack durationMinutes
                  </p>
                  <p className="mt-0.5 text-[11px] leading-4 text-amber-900">
                    Choose Missing Duration Behavior or enter per-competition durations below:
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <select
                  aria-label="Missing Duration Behavior"
                  value={missingDurationBehavior}
                  onChange={e => setMissingDurationBehavior(e.target.value as MissingDurationBehavior)}
                  className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-amber-950 focus:border-blue-500 focus:outline-none"
                >
                  <option value="WARN_SKIP">Warn &amp; Skip</option>
                  <option value="USE_FALLBACK">Use Fallback Duration</option>
                </select>
                {missingDurationBehavior === 'USE_FALLBACK' && (
                  <div className="inline-flex items-center gap-1.5">
                    <input
                      type="number"
                      min={5}
                      max={720}
                      aria-label="Fallback duration minutes"
                      value={fallbackDurationMinutes}
                      onChange={e => setFallbackDurationMinutes(e.target.value)}
                      className="w-16 rounded-md border border-amber-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-900"
                    />
                    <span className="text-[11px] font-medium text-amber-900">min</span>
                  </div>
                )}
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
                      filteredCompetitions.every(c => selectedCompetitionIds.includes(c.id))
                        ? selectedCompetitionIds.filter(id => !filteredCompetitions.some(c => c.id === id))
                        : Array.from(new Set([...selectedCompetitionIds, ...filteredCompetitions.map(c => c.id)]))
                    )
                  }
                  className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  {filteredCompetitions.length > 0 && filteredCompetitions.every(c => selectedCompetitionIds.includes(c.id)) ? 'Clear' : 'All'}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  aria-label="Search competitions in auto scheduler"
                  placeholder="Search code or name..."
                  value={compSearch}
                  onChange={e => setCompSearch(e.target.value)}
                  className="h-8 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-2.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <select
                aria-label="Filter competitions by category in auto scheduler"
                value={compCategoryFilter}
                onChange={e => setCompCategoryFilter(e.target.value)}
                className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
              >
                <option value="ALL">All Categories</option>
                {categories.map(cat => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
            </div>
            <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
              {filteredCompetitions.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">No competitions match the selected mode.</p>
              ) : (
                filteredCompetitions.map(comp => {
                  const checked = selectedCompetitionIds.includes(comp.id);
                  const hasStageMatch = selectedStages.some(s => doesStageMatchCompetitionMode(s, comp));
                  const effectiveRawDuration =
                    durationOverrides[comp.id] !== undefined
                      ? durationOverrides[comp.id]
                      : comp.durationMinutes && comp.durationMinutes > 0
                        ? String(comp.durationMinutes)
                        : '';
                  const isMissingDur = !effectiveRawDuration || Number(effectiveRawDuration) <= 0;
                  return (
                    <div
                      key={comp.id}
                      className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs transition ${
                        checked ? 'border-blue-500 bg-white shadow-xs' : 'border-slate-200 bg-white/60 text-slate-600'
                      }`}
                    >
                      <label className="flex min-w-0 flex-1 items-center gap-2 cursor-pointer">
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
                      </label>
                      {isMissingDur && (
                        <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                          Time not set
                        </span>
                      )}
                      <div className="flex items-center gap-1 shrink-0">
                        <Clock className="h-3 w-3 text-slate-400" />
                        <input
                          type="number"
                          min={5}
                          max={720}
                          placeholder="min"
                          aria-label={`Inline duration minutes for ${comp.name}`}
                          value={effectiveRawDuration}
                          onChange={e =>
                            setDurationOverrides(prev => ({
                              ...prev,
                              [comp.id]: e.target.value,
                            }))
                          }
                          className="w-16 rounded-md border border-slate-300 bg-white px-1.5 py-1 text-right font-mono text-[11px] font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
                        />
                        <span className="text-[10px] text-slate-500">m</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2 text-[11px] text-slate-600">
              <span>
                Selected: <strong className="text-slate-900">{summaryCounters.selectedCount}</strong> · Entered:{' '}
                <strong className="text-slate-900">{summaryCounters.enteredMinutesTotal}m</strong> · Missing:{' '}
                <strong className={summaryCounters.missingCount > 0 ? 'text-amber-700' : 'text-slate-900'}>
                  {summaryCounters.missingCount}
                </strong>
              </span>
              <span>
                Capacity: <strong className="text-slate-900">{summaryCounters.perStageCapacity}m/stage</strong> ({summaryCounters.totalCapacity}m total)
              </span>
            </div>
          </div>
        </div>
          </>
        )}

        {step === 'PREVIEW' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
                  onClick={() => {
                    setError('');
                    setStep('CONFIG');
                  }}
                >
                  ← Edit selection &amp; windows
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                  onClick={handleGeneratePreview}
                >
                  Re-run Auto Scheduler
                </Button>
              </div>
              {previewValidation.valid && editableSlots.length > 0 ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Zero conflicts · Ready to save
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
                  <AlertTriangle className="h-3.5 w-3.5" /> {previewValidation.conflicts.length} conflict(s) detected
                </span>
              )}
            </div>

            {!previewValidation.valid && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 space-y-1">
                <p className="text-xs font-bold text-red-900">
                  Resolve {previewValidation.conflicts.length} conflict(s) before saving:
                </p>
                {previewValidation.conflicts.slice(0, 4).map((c, i) => (
                  <p key={`${c.type}-${c.slotIndex}-${i}`} className="text-[11px] text-red-800">
                    • {c.message}
                  </p>
                ))}
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <div className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-blue-600" />
                  <span className="text-xs font-bold text-slate-900">
                    Preview &amp; Manual Adjustment ({editableSlots.length} slot{editableSlots.length === 1 ? '' : 's'})
                  </span>
                </div>
                <span className="text-[11px] text-slate-500">{date}</span>
              </div>

              {editableSlots.length === 0 ? (
                <p className="px-3.5 py-6 text-xs text-slate-500 text-center">
                  No slots in preview. Adjust windows, durations, or re-run the Auto Scheduler.
                </p>
              ) : (
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                  {editableSlots.map((slot, idx) => {
                    const rowConflicts = previewValidation.conflictsByIndex[idx] || [];
                    const comp = competitions.find(c => c.id === slot.competitionId);
                    const sortedStageOptions = [...stages].sort((a, b) => {
                      const aMatch = comp ? doesStageMatchCompetitionMode(a, comp) : true;
                      const bMatch = comp ? doesStageMatchCompetitionMode(b, comp) : true;
                      if (aMatch !== bMatch) return aMatch ? -1 : 1;
                      return a.name.localeCompare(b.name);
                    });

                    return (
                      <div
                        key={`${slot.competitionId}-${idx}`}
                        className={`px-3.5 py-2.5 space-y-1.5 ${rowConflicts.length > 0 ? 'bg-red-50/70' : ''}`}
                      >
                        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {slot.competitionCode ? `${slot.competitionCode} · ` : ''}{slot.competitionName}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {slot.categoryName} · {slot.durationMinutes} min
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <select
                              aria-label={`Stage for ${slot.competitionName}`}
                              value={slot.stageId}
                              onChange={e => updatePreviewSlotStage(idx, e.target.value)}
                              className="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none"
                            >
                              {sortedStageOptions.map(st => {
                                const compat = comp ? doesStageMatchCompetitionMode(st, comp) : true;
                                return (
                                  <option key={st.id} value={st.id}>
                                    {st.name}{!compat ? ' (mode mismatch)' : ''}
                                  </option>
                                );
                              })}
                            </select>
                            <input
                              type="time"
                              aria-label={`Start time for ${slot.competitionName}`}
                              value={formatStoredTimeTo24Hour(slot.startTime)}
                              onChange={e => updatePreviewSlotTime(idx, 'startTime', e.target.value)}
                              className="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs font-mono font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
                            />
                            <span className="text-xs text-slate-400">–</span>
                            <input
                              type="time"
                              aria-label={`End time for ${slot.competitionName}`}
                              value={formatStoredTimeTo24Hour(slot.endTime)}
                              onChange={e => updatePreviewSlotTime(idx, 'endTime', e.target.value)}
                              className="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs font-mono font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => removePreviewSlot(idx)}
                              aria-label={`Remove ${slot.competitionName} slot`}
                              className="h-8 w-8 inline-flex items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:border-red-200 hover:text-red-600 cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {rowConflicts.length > 0 && (
                          <div className="space-y-0.5 pl-1">
                            {rowConflicts.map((c, cIdx) => (
                              <p key={`${c.type}-${cIdx}`} className="text-[11px] font-medium text-red-700">
                                ⚠ {c.message}
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {unscheduledItems.length > 0 && (
                <div className="border-t border-amber-200 bg-amber-50/60 px-3.5 py-2.5 space-y-1">
                  <p className="text-[11px] font-bold text-amber-950">Unplaced Competitions ({unscheduledItems.length})</p>
                  {unscheduledItems.map(item => (
                    <p key={item.competitionId} className="text-[11px] text-amber-900">
                      • <span className="font-semibold">{item.competitionName}</span>: {item.detail}
                    </p>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
