import { randomUUID } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb, syncWorkloadIdentityToken } from '@/lib/firebase/admin';
import { getAdminFestivalCollection, getAdminFestivalDoc, resolveApiFestivalScope } from '@/lib/firebase/festivalApiScope';
import { AuthService } from '@/services/authService';
import { handleApiError } from '@/lib/apiErrorHelper';
import { mapStoredCategory, mapStoredCompetition, mapStoredSchedule, mapStoredStage } from '@/domain/festMappers';
import {
  formatMinutesToStoredTime,
  generateConflictFreeSchedule,
  parseScheduleTimeToMinutes,
  validatePreviewSlotConflicts,
  type AutoScheduleJudgeAssignmentInput,
  type AutoScheduleTimeWindow,
  type GeneratedScheduleSlotDraft,
  type MissingDurationBehavior,
} from '@/domain/autoScheduler';
import type { Registration } from '@/types/fest';

export const runtime = 'nodejs';

function extractToken(req: NextRequest, body?: unknown): string {
  const authorization = req.headers.get('authorization') || '';
  if (authorization.startsWith('Bearer ')) {
    return authorization.slice(7).trim();
  }
  if (body && typeof body === 'object' && 'adminIdToken' in body) {
    const token = (body as { adminIdToken?: unknown }).adminIdToken;
    if (typeof token === 'string') return token.trim();
  }
  return '';
}

export async function POST(req: NextRequest) {
  try {
    await syncWorkloadIdentityToken();
    let body: Record<string, unknown> = {};
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Validation Error: Invalid JSON request body.' }, { status: 400 });
    }

    const token = extractToken(req, body);
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized: Missing administrator authentication token.' }, { status: 401 });
    }

    const adminUser = await AuthService.assertAdmin(token);
    const scope = resolveApiFestivalScope(req, adminUser);

    const db = getAdminDb();
    if (!db) {
      return NextResponse.json({ error: 'Database service unavailable.' }, { status: 503 });
    }

    const date = typeof body.date === 'string' ? body.date.trim() : '';
    const startTime = typeof body.startTime === 'string' ? body.startTime.trim() : '';
    const endTime = typeof body.endTime === 'string' ? body.endTime.trim() : '';
    const timeWindows: AutoScheduleTimeWindow[] | undefined = Array.isArray(body.timeWindows)
      ? body.timeWindows
          .map(item => {
            if (!item || typeof item !== 'object') return null;
            const r = item as Record<string, unknown>;
            const s = typeof r.startTime === 'string' ? r.startTime.trim() : '';
            const e = typeof r.endTime === 'string' ? r.endTime.trim() : '';
            return s && e ? { startTime: s, endTime: e } : null;
          })
          .filter((item): item is AutoScheduleTimeWindow => item !== null)
      : undefined;
    const stageIds = Array.isArray(body.stageIds)
      ? body.stageIds.map(v => String(v || '').trim()).filter(Boolean)
      : [];
    const competitionIds = Array.isArray(body.competitionIds)
      ? body.competitionIds.map(v => String(v || '').trim()).filter(Boolean)
      : [];
    const bufferMinutes = Number(body.bufferMinutes ?? 0);
    const stageBufferMinutes =
      body.stageBufferMinutes !== undefined && body.stageBufferMinutes !== null && body.stageBufferMinutes !== ''
        ? Number(body.stageBufferMinutes)
        : undefined;
    const participantBufferMinutes =
      body.participantBufferMinutes !== undefined && body.participantBufferMinutes !== null && body.participantBufferMinutes !== ''
        ? Number(body.participantBufferMinutes)
        : undefined;
    const allowParallelAcrossStages = body.allowParallelAcrossStages !== false;
    const avoidBackToBackSameCategory = Boolean(body.avoidBackToBackSameCategory);
    const protectEmptyOpenCategoryOverlap = body.protectEmptyOpenCategoryOverlap !== false;
    const avoidJudgeOverlap = body.avoidJudgeOverlap !== false;
    const missingDurationBehavior: MissingDurationBehavior =
      body.missingDurationBehavior === 'WARN_SKIP' ? 'WARN_SKIP' : 'USE_FALLBACK';
    const fallbackDurationMinutes =
      body.fallbackDurationMinutes !== undefined && body.fallbackDurationMinutes !== null && body.fallbackDurationMinutes !== ''
        ? Number(body.fallbackDurationMinutes)
        : undefined;
    const durationOverrides =
      body.durationOverrides && typeof body.durationOverrides === 'object' && !Array.isArray(body.durationOverrides)
        ? Object.fromEntries(
            Object.entries(body.durationOverrides as Record<string, unknown>)
              .map(([k, v]) => [k, Number(v)] as const)
              .filter(([, v]) => Number.isFinite(v) && v > 0)
          )
        : undefined;
    const durationUpdates =
      body.durationUpdates && typeof body.durationUpdates === 'object' && !Array.isArray(body.durationUpdates)
        ? Object.fromEntries(
            Object.entries(body.durationUpdates as Record<string, unknown>)
              .map(([k, v]) => [k, Number(v)] as const)
              .filter(([, v]) => Number.isFinite(v) && v > 0)
          )
        : undefined;
    const hasManualSlots = Array.isArray(body.slots);
    const replaceExistingForSelected = Boolean(body.replaceExistingForSelected);
    const dryRun = Boolean(body.dryRun);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ error: 'Validation Error: Valid schedule date (YYYY-MM-DD) is required.' }, { status: 400 });
    }
    if (stageIds.length === 0) {
      return NextResponse.json({ error: 'Validation Error: Select at least one stage.' }, { status: 400 });
    }
    if (competitionIds.length === 0) {
      return NextResponse.json({ error: 'Validation Error: Select at least one competition to schedule.' }, { status: 400 });
    }

    const [compsSnap, stagesSnap, regsSnap, catsSnap, judgeAssignSnap] = await Promise.all([
      getAdminFestivalCollection(db, scope, 'competitions').get(),
      getAdminFestivalCollection(db, scope, 'stages').get(),
      getAdminFestivalCollection(db, scope, 'registrations').get(),
      getAdminFestivalCollection(db, scope, 'categories').get(),
      getAdminFestivalCollection(db, scope, 'judgeAssignments').get(),
    ]);

    const allCompetitions = compsSnap.docs.map(d => mapStoredCompetition(d.id, d.data()));
    const allStages = stagesSnap.docs.map(d => mapStoredStage(d.id, d.data()));
    const allRegistrations = regsSnap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<Registration, 'id'>) }));
    const allCategories = catsSnap.docs.map(d => mapStoredCategory(d.id, d.data()));
    const allJudgeAssignments: AutoScheduleJudgeAssignmentInput[] = judgeAssignSnap.docs.map(d => {
      const data = d.data() || {};
      return {
        competitionId: String(data.competitionId || ''),
        judgeId: typeof data.judgeId === 'string' ? data.judgeId : undefined,
        judgeName: typeof data.judgeName === 'string' ? data.judgeName : undefined,
        judgePhone: typeof data.judgePhone === 'string' ? data.judgePhone : undefined,
        revoked: data.revoked === true,
        status: typeof data.status === 'string' ? data.status : undefined,
      };
    });

    const selectedStageSet = new Set(stageIds);
    const selectedCompSet = new Set(competitionIds);
    const selectedStages = allStages.filter(s => selectedStageSet.has(s.id));
    const selectedCompetitions = allCompetitions.filter(c => selectedCompSet.has(c.id));

    if (selectedStages.length === 0) {
      return NextResponse.json({ error: 'Validation Error: None of the selected stages were found.' }, { status: 400 });
    }
    if (selectedCompetitions.length === 0) {
      return NextResponse.json({ error: 'Validation Error: None of the selected competitions were found.' }, { status: 400 });
    }

    if (dryRun) {
      const schedulesSnap = await getAdminFestivalCollection(db, scope, 'schedules').where('date', '==', date).get();
      const existingSchedules = schedulesSnap.docs.map(d => mapStoredSchedule(d.id, d.data()));
      const preview = generateConflictFreeSchedule({
        date,
        startTime,
        endTime,
        timeWindows,
        competitions: selectedCompetitions,
        categories: allCategories,
        stages: selectedStages,
        registrations: allRegistrations,
        judgeAssignments: allJudgeAssignments,
        existingSchedules,
        durationOverrides,
        fallbackDurationMinutes,
        missingDurationBehavior,
        bufferMinutes,
        stageBufferMinutes,
        participantBufferMinutes,
        allowParallelAcrossStages,
        avoidBackToBackSameCategory,
        protectEmptyOpenCategoryOverlap,
        avoidJudgeOverlap,
        replaceExistingForSelected,
      });
      return NextResponse.json({ success: true, dryRun: true, ...preview }, { status: 200 });
    }

    const compById = new Map(allCompetitions.map(c => [c.id, c] as const));
    const stageById = new Map(allStages.map(s => [s.id, s] as const));

    let manualSlots: GeneratedScheduleSlotDraft[] | undefined;
    if (hasManualSlots) {
      const rawSlots = body.slots as unknown[];
      if (rawSlots.length === 0) {
        return NextResponse.json(
          { error: 'Validation Error: At least one schedule slot is required to save.' },
          { status: 400 }
        );
      }

      manualSlots = [];
      for (const item of rawSlots) {
        if (!item || typeof item !== 'object') {
          return NextResponse.json({ error: 'Validation Error: Invalid schedule slot entry.' }, { status: 400 });
        }
        const row = item as Record<string, unknown>;
        const compId = typeof row.competitionId === 'string' ? row.competitionId.trim() : '';
        const stageId = typeof row.stageId === 'string' ? row.stageId.trim() : '';
        const startRaw = typeof row.startTime === 'string' ? row.startTime.trim() : '';
        const endRaw = typeof row.endTime === 'string' ? row.endTime.trim() : '';
        const comp = compById.get(compId);
        const stage = stageById.get(stageId);
        if (!comp) {
          return NextResponse.json(
            { error: `Validation Error: Competition "${compId}" was not found in this festival.` },
            { status: 400 }
          );
        }
        if (!stage) {
          return NextResponse.json(
            { error: `Validation Error: Stage "${stageId}" was not found in this festival.` },
            { status: 400 }
          );
        }
        const startMins = parseScheduleTimeToMinutes(startRaw);
        const endMins = parseScheduleTimeToMinutes(endRaw);
        if (!Number.isFinite(startMins) || !Number.isFinite(endMins) || endMins <= startMins) {
          return NextResponse.json(
            { error: `Validation Error: Invalid time range for "${comp.name}".` },
            { status: 400 }
          );
        }
        manualSlots.push({
          competitionId: comp.id,
          competitionCode: comp.code || '',
          competitionName: comp.name || '',
          categoryName: comp.categoryName || '',
          type: comp.type,
          stageId: stage.id,
          stageName: stage.name,
          date,
          startTime: formatMinutesToStoredTime(startMins),
          endTime: formatMinutesToStoredTime(endMins),
          startMinutes: startMins,
          endMinutes: endMins,
          durationMinutes: endMins - startMins,
          status: 'SCHEDULED',
        });
      }
    }

    const now = new Date().toISOString();
    const durationsToPersist = durationUpdates ?? durationOverrides;
    const committed = await db.runTransaction(async (transaction) => {
      const schedulesSnap = await transaction.get(
        getAdminFestivalCollection(db, scope, 'schedules').where('date', '==', date)
      );
      const existingSchedules = schedulesSnap.docs.map(d => mapStoredSchedule(d.id, d.data()));

      let result;
      if (manualSlots) {
        const manualCompSet = new Set(manualSlots.map(s => s.competitionId));
        const validation = validatePreviewSlotConflicts({
          date,
          slots: manualSlots,
          startTime,
          endTime,
          timeWindows,
          competitions: allCompetitions.filter(c => manualCompSet.has(c.id)),
          stages: allStages,
          registrations: allRegistrations,
          judgeAssignments: allJudgeAssignments,
          existingSchedules,
          bufferMinutes,
          stageBufferMinutes,
          participantBufferMinutes,
          allowParallelAcrossStages,
          avoidJudgeOverlap,
          replaceExistingForSelected,
        });

        if (!validation.valid) {
          return {
            conflictError: validation.conflicts[0]?.message || 'Preview schedule has conflicts.',
            conflicts: validation.conflicts,
          };
        }

        const replacedSlotIds = replaceExistingForSelected
          ? existingSchedules
              .filter(s => s.date === date && manualCompSet.has(s.competitionId) && s.status === 'SCHEDULED')
              .map(s => s.id)
          : [];

        result = {
          slots: manualSlots,
          unscheduled: [],
          missingDurationCompetitions: [],
          replacedSlotIds,
          warnings: [],
        };
      } else {
        result = generateConflictFreeSchedule({
          date,
          startTime,
          endTime,
          timeWindows,
          competitions: selectedCompetitions,
          categories: allCategories,
          stages: selectedStages,
          registrations: allRegistrations,
          judgeAssignments: allJudgeAssignments,
          existingSchedules,
          durationOverrides,
          fallbackDurationMinutes,
          missingDurationBehavior,
          bufferMinutes,
          stageBufferMinutes,
          participantBufferMinutes,
          allowParallelAcrossStages,
          avoidBackToBackSameCategory,
          protectEmptyOpenCategoryOverlap,
          avoidJudgeOverlap,
          replaceExistingForSelected,
        });
      }

      if (result.slots.length === 0) {
        return { ...result, createdSchedules: [] as Array<Record<string, unknown>>, updatedDurationIds: [] as string[] };
      }

      for (const oldSlotId of result.replacedSlotIds) {
        transaction.delete(getAdminFestivalDoc(db, scope, 'schedules', oldSlotId));
      }

      const updatedDurationIds: string[] = [];
      if (durationsToPersist) {
        for (const [compId, rawDur] of Object.entries(durationsToPersist)) {
          const existingComp = compById.get(compId);
          if (!existingComp) continue;
          const nextDur = Math.round(rawDur);
          if (!Number.isFinite(nextDur) || nextDur <= 0) continue;
          if (existingComp.durationMinutes === nextDur) continue;
          transaction.set(
            getAdminFestivalDoc(db, scope, 'competitions', compId),
            { durationMinutes: nextDur, updatedAt: now },
            { merge: true }
          );
          updatedDurationIds.push(compId);
        }
      }

      const createdSchedules: Array<Record<string, unknown>> = [];
      for (const draft of result.slots) {
        const slotId = `sch-${randomUUID().slice(0, 12)}`;
        const docPayload = {
          id: slotId,
          competitionId: draft.competitionId,
          competitionName: draft.competitionName,
          categoryName: draft.categoryName,
          type: draft.type,
          stageId: draft.stageId,
          stageName: draft.stageName,
          date: draft.date,
          startTime: draft.startTime,
          endTime: draft.endTime,
          status: 'SCHEDULED' as const,
          createdAt: now,
          updatedAt: now,
        };
        transaction.set(getAdminFestivalDoc(db, scope, 'schedules', slotId), docPayload);
        createdSchedules.push(docPayload);
      }

      const auditId = `audit-${randomUUID()}`;
      transaction.set(getAdminFestivalDoc(db, scope, 'auditLogs', auditId), {
        id: auditId,
        action: 'AUTO_SCHEDULE_GENERATED',
        actorId: adminUser.uid,
        actorEmail: adminUser.email,
        actorRole: adminUser.role,
        targetCollection: 'schedules',
        targetDocId: date,
        details: {
          date,
          startTime,
          endTime,
          createdCount: createdSchedules.length,
          replacedCount: result.replacedSlotIds.length,
          unscheduledCount: result.unscheduled.length,
          updatedDurationCount: updatedDurationIds.length,
        },
        timestamp: now,
      });

      return { ...result, createdSchedules, updatedDurationIds };
    });

    if ('conflictError' in committed && committed.conflictError) {
      return NextResponse.json(
        { error: `Conflict Error: ${committed.conflictError}`, conflicts: committed.conflicts },
        { status: 409 }
      );
    }

    return NextResponse.json({ success: true, dryRun: false, ...committed }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
