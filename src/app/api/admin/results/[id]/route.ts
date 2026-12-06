import { NextRequest, NextResponse } from 'next/server';
import { AuthService } from '@/services/authService';
import { PointsLedgerService } from '@/services/pointsLedgerService';
import { JudgeService } from '@/services/judgeService';
import { ScoringProfileService } from '@/services/scoringProfileService';
import { getAdminDb, syncWorkloadIdentityToken } from '@/lib/firebase/admin';
import { getAdminFestivalCollection, getAdminFestivalDoc, resolveApiFestivalScope } from '@/lib/firebase/festivalApiScope';
import {
  calculateGradeFromPercentageWithProfile,
  getChampionshipPointsWithProfile,
  Grade,
} from '@/domain/scoring';
import {
  recoverResultRankIntegrity,
  type RegistrationIdentityRecord,
  type GreenRoomAssignmentIdentityRecord
} from '@/domain/resultRankIntegrity';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await syncWorkloadIdentityToken();
    const authorization = req.headers.get('authorization') || '';
    const adminIdToken = authorization.startsWith('Bearer ')
      ? authorization.slice(7).trim()
      : '';
    if (!adminIdToken) {
      return NextResponse.json({ error: 'Unauthorized: Missing administrator authentication token.' }, { status: 401 });
    }

    const adminUser = await AuthService.assertAdmin(adminIdToken);
    const scope = resolveApiFestivalScope(req, adminUser);
    const db = getAdminDb();
    if (!db) {
      return NextResponse.json({ error: 'Database service unavailable.' }, { status: 503 });
    }

    const { id } = await params;
    const body = await req.json();
    const resultRef = getAdminFestivalDoc(db, scope, 'results', id);
    const resultSnapshot = await resultRef.get();
    if (!resultSnapshot.exists) {
      return NextResponse.json({ error: 'Result not found.' }, { status: 404 });
    }

    const result = resultSnapshot.data()!;
    if (body.action === 'CONFIRM') {
      if (!['READY_FOR_REVIEW', 'REVISION_REQUIRED'].includes(result.resultStatus)) {
        return NextResponse.json({ error: 'Validation Error: Result is not eligible for rank confirmation.' }, { status: 400 });
      }
      if (result.marksStatus !== 'COMPLETE') {
        return NextResponse.json({ error: 'Validation Error: Submitted marks must be complete before confirmation.' }, { status: 400 });
      }
      if (!Array.isArray(body.ranks) || body.ranks.length === 0) {
        return NextResponse.json({ error: 'Validation Error: Result ranks must be an array.' }, { status: 400 });
      }

      const competitionSnapshot = await getAdminFestivalDoc(db, scope, 'competitions', result.competitionId).get();
      if (!competitionSnapshot.exists) {
        return NextResponse.json({ error: 'Validation Error: Competition no longer exists.' }, { status: 400 });
      }
      const maxMarks = 100;
      const rawRanks = body.ranks as Array<Record<string, unknown>>;
      if (rawRanks.some(rank =>
        !rank ||
        typeof rank !== 'object' ||
        typeof rank.registrationId !== 'string' ||
        !rank.registrationId.trim() ||
        typeof rank.score !== 'number' ||
        !Number.isFinite(rank.score) ||
        rank.score < 0 ||
        rank.score > maxMarks ||
        !([1, 2, 3, null].includes(rank.rank as number | null))
      )) {
        throw new Error('Validation Error: Result ranks contain invalid registration, mark or position data.');
      }

      const [sourceSnapshots, targetRegistrationsSnapshot, greenRoomAssignmentsSnapshot] = await Promise.all([
        Promise.all(rawRanks.map(rank =>
          getAdminFestivalDoc(db, scope, 'registrations', String(rank.registrationId)).get()
        )),
        getAdminFestivalCollection(db, scope, 'registrations')
          .where('competitionId', '==', result.competitionId)
          .get(),
        getAdminFestivalCollection(db, scope, 'greenRoomAssignments')
          .where('competitionId', '==', result.competitionId)
          .get()
      ]);
      const targetRegistrations = targetRegistrationsSnapshot.docs.map(document => ({
        ...document.data(),
        id: document.id
      } as RegistrationIdentityRecord));
      const greenRoomAssignments = greenRoomAssignmentsSnapshot.docs.map(document => ({
        ...document.data(),
        id: document.id
      } as GreenRoomAssignmentIdentityRecord));

      const currentCompetition = competitionSnapshot.data()!;
      const foreignCompetitionIds = Array.from(new Set(
        sourceSnapshots
          .filter(snapshot => snapshot.exists && snapshot.data()?.competitionId !== result.competitionId)
          .map(snapshot => String(snapshot.data()?.competitionId || ''))
          .filter(Boolean)
      ));
      const foreignCompetitionSnapshots = await Promise.all(
        foreignCompetitionIds.map(competitionId => getAdminFestivalDoc(db, scope, 'competitions', competitionId).get())
      );
      const normalizeIdentity = (value: unknown) =>
        String(value ?? '').trim().toLocaleLowerCase().replace(/\s+/g, ' ');
      const duplicateCompetitionIds = new Set<string>();
      foreignCompetitionSnapshots.forEach(snapshot => {
        if (!snapshot.exists) return;
        const candidate = snapshot.data()!;
        const isExactDuplicate =
          normalizeIdentity(candidate.code) === normalizeIdentity(currentCompetition.code) &&
          normalizeIdentity(candidate.name) === normalizeIdentity(currentCompetition.name) &&
          normalizeIdentity(candidate.categoryId) === normalizeIdentity(currentCompetition.categoryId) &&
          normalizeIdentity(candidate.type) === normalizeIdentity(currentCompetition.type);
        if (isExactDuplicate) duplicateCompetitionIds.add(snapshot.id);
      });

      const { ranks: recoveredRanks, remappedRegistrations, recoveredFromGreenRoomAssignments, duplicateRowsRemoved } = recoverResultRankIntegrity({
        competitionId: result.competitionId,
        ranks: rawRanks.map(rank => ({
          rank: rank.rank as 1 | 2 | 3 | null,
          registrationId: String(rank.registrationId),
          bib: typeof rank.bib === 'string' ? rank.bib : '',
          candidateName: typeof rank.candidateName === 'string' ? rank.candidateName : '',
          teamId: typeof rank.teamId === 'string' ? rank.teamId : '',
          teamCode: typeof rank.teamCode === 'string' ? rank.teamCode : '',
          teamName: typeof rank.teamName === 'string' ? rank.teamName : '',
          teamColor: typeof rank.teamColor === 'string' ? rank.teamColor : '#2563EB',
          score: rank.score as number,
          grade: typeof rank.grade === 'string' ? rank.grade as Grade : 'NO_GRADE',
          officialPoints: 0,
          totalEarnedPoints: 0,
          codeLetter: typeof rank.codeLetter === 'string' ? rank.codeLetter : undefined
        })),
        sourceRegistrations: sourceSnapshots.map(snapshot => snapshot.exists
          ? { ...snapshot.data(), id: snapshot.id } as RegistrationIdentityRecord
          : undefined),
        targetRegistrations,
        duplicateCompetitionIds,
        greenRoomAssignments
      });

      const activeProfile = await ScoringProfileService.getActiveProfile(scope);
      const ranks = recoveredRanks.map(rank => {
        const percentage = (rank.score / maxMarks) * 100;
        const grade = calculateGradeFromPercentageWithProfile(percentage, activeProfile);
        const position = rank.rank;
        const points = getChampionshipPointsWithProfile(result.type, grade as Grade, position, activeProfile);
        return {
          ...rank,
          grade,
          officialPoints: points,
          totalEarnedPoints: points
        };
      });

      await resultRef.update({
        ranks,
        scoringProfileId: activeProfile.id,
        scoringProfileVersion: activeProfile.version,
        resultStatus: 'READY_TO_PUBLISH',
        marksStatus: 'COMPLETE',
        ...(remappedRegistrations.length > 0 ||
          recoveredFromGreenRoomAssignments.length > 0 ||
          duplicateRowsRemoved > 0 ? {
          integrityRecovery: {
            remappedRegistrations,
            recoveredFromGreenRoomAssignments,
            duplicateRowsRemoved,
            recoveredAt: new Date().toISOString()
          }
        } : {}),
        updatedAt: new Date().toISOString()
      });
      return NextResponse.json({
        success: true,
        ranks,
        recoveredFromGreenRoomAssignments
      }, { status: 200 });
    }

    if (body.action === 'PUBLISH') {
      if (result.resultStatus !== 'READY_TO_PUBLISH') {
        return NextResponse.json({ error: 'Validation Error: Result is not ready for publication.' }, { status: 400 });
      }
      const markAnnounced = body.markAnnounced === true;
      const resultRanks = Array.isArray(result.ranks) ? result.ranks : [];
      const outcome = await PointsLedgerService.publishResultPoints({
        resultId: id,
        competition: {
          id: result.competitionId,
          code: result.competitionCode,
          name: result.competitionName,
          type: result.type
        },
        ranks: resultRanks,
        scoringProfileId: typeof result.scoringProfileId === 'string' ? result.scoringProfileId : undefined,
        scoringProfileVersion: typeof result.scoringProfileVersion === 'number' ? result.scoringProfileVersion : undefined,
        adminIdToken,
        scope,
        markAnnounced
      });
      return NextResponse.json(outcome, { status: 200 });
    }

    if (body.action === 'ANNOUNCE') {
      if (!['READY_TO_PUBLISH', 'PUBLISHED'].includes(result.resultStatus)) {
        return NextResponse.json(
          { error: 'Validation Error: Result must be confirmed before it can be marked as announced.' },
          { status: 400 }
        );
      }
      const announcedAt = new Date().toISOString();
      await resultRef.update({
        announced: true,
        announcedAt,
        announcedBy: adminUser.uid,
        updatedAt: announcedAt
      });
      return NextResponse.json({
        success: true,
        announced: true,
        announcedAt,
        announcedBy: adminUser.uid
      }, { status: 200 });
    }

    if (body.action === 'UNANNOUNCE') {
      const updatedAt = new Date().toISOString();
      await resultRef.update({
        announced: false,
        announcedAt: null,
        announcedBy: null,
        updatedAt
      });
      return NextResponse.json({
        success: true,
        announced: false,
        announcedAt: null,
        announcedBy: null
      }, { status: 200 });
    }

    if (body.action === 'UNPUBLISH') {
      if (result.resultStatus !== 'PUBLISHED') {
        return NextResponse.json({ error: 'Validation Error: Only published results can be unpublished.' }, { status: 400 });
      }
      const success = await PointsLedgerService.reverseResultPoints(
        id,
        typeof body.reason === 'string' && body.reason.trim()
          ? body.reason.trim()
          : 'Administrative review',
        adminIdToken,
        scope
      );
      let resultRecalculated = false;
      if (success && typeof result.competitionId === 'string' && result.competitionId) {
        await JudgeService.refreshResultForCompetition(result.competitionId, scope);
        const refreshedResult = await resultRef.get();
        resultRecalculated = refreshedResult.exists &&
          refreshedResult.data()?.resultStatus === 'READY_FOR_REVIEW';
      }
      return NextResponse.json({ success, resultRecalculated }, { status: 200 });
    }

    return NextResponse.json(
      { error: 'Validation Error: action must be CONFIRM, PUBLISH, UNPUBLISH, ANNOUNCE, or UNANNOUNCE.' },
      { status: 400 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Internal Server Error';
    const status = message.toLowerCase().includes('unauthorized') ? 401 :
      message.toLowerCase().includes('validation error') ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
