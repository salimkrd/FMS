import { randomUUID } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb, syncWorkloadIdentityToken } from '@/lib/firebase/admin';
import { getAdminFestivalCollection, getAdminFestivalDoc, resolveApiFestivalScope } from '@/lib/firebase/festivalApiScope';
import { AuthService } from '@/services/authService';
import { handleApiError } from '@/lib/apiErrorHelper';
import { mapStoredCategory, mapStoredCompetition, mapStoredSchedule, mapStoredStage } from '@/domain/festMappers';
import {
  generateConflictFreeSchedule,
  type AutoScheduleJudgeAssignmentInput,
  type AutoScheduleTimeWindow,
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

    const now = new Date().toISOString();
    const committed = await db.runTransaction(async (transaction) => {
      const schedulesSnap = await transaction.get(
        getAdminFestivalCollection(db, scope, 'schedules').where('date', '==', date)
      );
      const existingSchedules = schedulesSnap.docs.map(d => mapStoredSchedule(d.id, d.data()));
      const result = generateConflictFreeSchedule({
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

      if (result.slots.length === 0) {
        return { ...result, createdSchedules: [] as Array<Record<string, unknown>> };
      }

      for (const oldSlotId of result.replacedSlotIds) {
        transaction.delete(getAdminFestivalDoc(db, scope, 'schedules', oldSlotId));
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
        },
        timestamp: now,
      });

      return { ...result, createdSchedules };
    });

    return NextResponse.json({ success: true, dryRun: false, ...committed }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
