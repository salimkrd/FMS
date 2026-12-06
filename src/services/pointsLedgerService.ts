/**
 * Points Ledger Service (Trusted Server Operations)
 * 
 * Enforces:
 * - Idempotent ledger entry commits
 * - Reversal / correction handling
 * - Atomic recalculation of the official team championship leaderboard
 */

import { getAdminDb } from '@/lib/firebase/admin';
import { getAdminFestivalCollection, getAdminFestivalDoc } from '@/lib/firebase/festivalApiScope';
import { resolveFestivalScope, type FestivalScopeTarget } from '@/lib/firebase/festivalScope';
import {
  PointsLedgerEntry,
  recalculateTeamChampionship,
  CompetitionRankInput
} from '@/domain/ledger';
import { CompetitionType, getChampionshipPointsWithProfile } from '@/domain/scoring';
import { FirestoreLeaderboardEntry } from '@/types/firestore';
import { AuthService } from './authService';
import { ScoringProfileService } from './scoringProfileService';

export class PointsLedgerService {
  static async publishResultsPoints(params: {
    results: Array<{
      resultId: string;
      competition: {
        id: string;
        code: string;
        name: string;
        type: CompetitionType;
      };
      ranks: CompetitionRankInput[];
      scoringProfileId?: string;
      scoringProfileVersion?: number;
    }>;
    adminIdToken: string;
    scope?: FestivalScopeTarget;
    markAnnounced?: boolean;
  }): Promise<{ success: boolean; resultsPublished: number; entriesCommitted: number }> {
    if (!params.adminIdToken || typeof params.adminIdToken !== 'string') {
      throw new Error('Unauthorized: Admin ID token is required to commit points to the festival ledger.');
    }

    const adminUser = await AuthService.assertAdmin(params.adminIdToken);
    const scope = params.scope ?? resolveFestivalScope(
      adminUser.festivalId ? { id: adminUser.festivalId, slug: adminUser.festivalSlug, isLegacyRoot: false } : null
    );
    const db = getAdminDb();
    if (!db) {
      throw new Error('Database service unavailable.');
    }

    const activeProfile = await ScoringProfileService.getActiveProfile(scope);
    let entriesCommitted = 0;
    for (const result of params.results) {
      const existingSnap = await getAdminFestivalCollection(db, scope, 'pointsLedger')
        .where('resultId', '==', result.resultId)
        .get();
      const publishedAt = new Date().toISOString();
      const batch = db.batch();
      const expectedEntryIds = new Set(result.ranks.map(rank => `${result.resultId}_${rank.registrationId}`));
      const stampedProfileId = result.scoringProfileId || activeProfile.id;
      const stampedProfileVersion = result.scoringProfileVersion ?? activeProfile.version;

      existingSnap.docs.forEach(doc => {
        if (!expectedEntryIds.has(doc.id)) batch.delete(doc.ref);
      });

      result.ranks.forEach(rank => {
        const entryId = `${result.resultId}_${rank.registrationId}`;
        const entryData: PointsLedgerEntry = {
          id: entryId,
          resultId: result.resultId,
          competitionId: result.competition.id,
          competitionCode: result.competition.code,
          competitionName: result.competition.name,
          competitionType: result.competition.type,
          teamId: rank.teamId,
          teamCode: rank.teamCode,
          teamName: rank.teamName,
          registrationId: rank.registrationId,
          candidateName: rank.candidateName,
          bib: rank.bib,
          score: rank.score,
          rank: rank.rank,
          grade: rank.grade,
          points: rank.officialPoints !== undefined
            ? rank.officialPoints
            : getChampionshipPointsWithProfile(result.competition.type, rank.grade, rank.rank, activeProfile),
          status: 'COMMITTED',
          publishedAt,
          scoringProfileId: stampedProfileId,
          scoringProfileVersion: stampedProfileVersion,
        };
        batch.set(getAdminFestivalDoc(db, scope, 'pointsLedger', entryId), entryData);
      });

      batch.update(getAdminFestivalDoc(db, scope, 'results', result.resultId), {
        resultStatus: 'PUBLISHED',
        publishedDate: publishedAt,
        publishedBy: adminUser.uid,
        scoringProfileId: stampedProfileId,
        scoringProfileVersion: stampedProfileVersion,
        ...(params.markAnnounced === true ? {
          announced: true,
          announcedAt: publishedAt,
          announcedBy: adminUser.uid,
        } : {}),
      });
      await batch.commit();
      entriesCommitted += result.ranks.length;
    }

    await this.syncLeaderboardFromLedger(scope);
    return {
      success: true,
      resultsPublished: params.results.length,
      entriesCommitted
    };
  }

  /**
   * Commits official points for a published result inside a Firestore transaction.
   * Cryptographically verifies Admin ID token.
   * Idempotent: Overwrites existing entries for this result to prevent duplicate points.
   */
  static async publishResultPoints(params: {
    resultId: string;
    competition: {
      id: string;
      code: string;
      name: string;
      type: CompetitionType;
    };
    ranks: CompetitionRankInput[];
    scoringProfileId?: string;
    scoringProfileVersion?: number;
    adminIdToken: string;
    scope?: FestivalScopeTarget;
    markAnnounced?: boolean;
  }): Promise<{ success: boolean; entriesCommitted: number }> {
    if (!params.adminIdToken || typeof params.adminIdToken !== 'string') {
      throw new Error('Unauthorized: Admin ID token is required to commit points to the festival ledger.');
    }

    const adminUser = await AuthService.assertAdmin(params.adminIdToken);
    const scope = params.scope ?? resolveFestivalScope(
      adminUser.festivalId ? { id: adminUser.festivalId, slug: adminUser.festivalSlug, isLegacyRoot: false } : null
    );

    const db = getAdminDb();
    if (!db) {
      console.warn('[PointsLedgerService] Firebase Admin DB not configured yet. Fallback to local state.');
      return { success: true, entriesCommitted: params.ranks.length };
    }

    const activeProfile = await ScoringProfileService.getActiveProfile(scope);
    const stampedProfileId = params.scoringProfileId || activeProfile.id;
    const stampedProfileVersion = params.scoringProfileVersion ?? activeProfile.version;

    const batch = db.batch();
    const publishedAt = new Date().toISOString();

    // 1. Delete or reverse previous entries for this result
    const existingSnap = await getAdminFestivalCollection(db, scope, 'pointsLedger')
      .where('resultId', '==', params.resultId)
      .get();

    existingSnap.docs.forEach((docSnap) => {
      batch.delete(docSnap.ref);
    });

    // 2. Commit new ledger entries
    params.ranks.forEach(rank => {
      const entryId = `${params.resultId}_${rank.registrationId}`;
      const docRef = getAdminFestivalDoc(db, scope, 'pointsLedger', entryId);

      const entryData: PointsLedgerEntry = {
        id: entryId,
        resultId: params.resultId,
        competitionId: params.competition.id,
        competitionCode: params.competition.code,
        competitionName: params.competition.name,
        competitionType: params.competition.type,
        teamId: rank.teamId,
        teamCode: rank.teamCode,
        teamName: rank.teamName,
        registrationId: rank.registrationId,
        candidateName: rank.candidateName,
        bib: rank.bib,
        score: rank.score,
        rank: rank.rank,
        grade: rank.grade,
        points: rank.officialPoints !== undefined
          ? rank.officialPoints
          : getChampionshipPointsWithProfile(params.competition.type, rank.grade, rank.rank, activeProfile),
        status: 'COMMITTED',
        publishedAt,
        scoringProfileId: stampedProfileId,
        scoringProfileVersion: stampedProfileVersion,
      };

      batch.set(docRef, entryData);
    });

    // 3. Update Result document status
    const resultRef = getAdminFestivalDoc(db, scope, 'results', params.resultId);
    batch.update(resultRef, {
      resultStatus: 'PUBLISHED',
      publishedDate: publishedAt,
      publishedBy: adminUser.uid,
      scoringProfileId: stampedProfileId,
      scoringProfileVersion: stampedProfileVersion,
      ...(params.markAnnounced === true ? {
        announced: true,
        announcedAt: publishedAt,
        announcedBy: adminUser.uid,
      } : {}),
    });

    await batch.commit();

    // 4. Trigger Leaderboard aggregate update
    await this.syncLeaderboardFromLedger(scope);

    return { success: true, entriesCommitted: params.ranks.length };
  }

  /**
   * Safely reverses all points associated with a result when it is unpublished or revised.
   * Cryptographically verifies Admin ID token.
   */
  static async reverseResultPoints(
    resultId: string,
    reason: string,
    adminIdToken: string,
    scopeOverride?: FestivalScopeTarget
  ): Promise<boolean> {
    if (!adminIdToken || typeof adminIdToken !== 'string') {
      throw new Error('Unauthorized: Admin ID token is required to reverse points in the festival ledger.');
    }

    const adminUser = await AuthService.assertAdmin(adminIdToken);
    const scope = scopeOverride ?? resolveFestivalScope(
      adminUser.festivalId ? { id: adminUser.festivalId, slug: adminUser.festivalSlug, isLegacyRoot: false } : null
    );

    const db = getAdminDb();
    if (!db) return true;

    const snapshot = await getAdminFestivalCollection(db, scope, 'pointsLedger')
      .where('resultId', '==', resultId)
      .where('status', '==', 'COMMITTED')
      .get();

    const batch = db.batch();
    const reversedAt = new Date().toISOString();
    snapshot.docs.forEach((docSnap) => {
      batch.update(docSnap.ref, {
        status: 'REVERSED',
        reversalReason: reason,
        reversedBy: adminUser.uid,
        reversedAt
      });
    });

    const resultRef = getAdminFestivalDoc(db, scope, 'results', resultId);
    batch.update(resultRef, {
      resultStatus: 'REVISION_REQUIRED',
      publishedDate: null,
      announced: false,
      announcedAt: null,
      announcedBy: null,
      reversedAt,
      reversedBy: adminUser.uid
    });

    await batch.commit();
    const affectedTeamIds = snapshot.docs.flatMap(doc => {
      const teamId = doc.data()?.teamId;
      return typeof teamId === 'string' ? [teamId] : [];
    });
    if (affectedTeamIds.length > 0) await this.syncLeaderboardFromLedger(scope);
    return true;
  }

  /**
   * Recalculates the public leaderboard document from active COMMITTED ledger entries.
   */
  static async syncLeaderboardFromLedger(scope: FestivalScopeTarget = resolveFestivalScope(null)): Promise<void> {
    const db = getAdminDb();
    if (!db) return;

    const [teamsSnap, ledgerSnap] = await Promise.all([
      getAdminFestivalCollection(db, scope, 'teams').get(),
      getAdminFestivalCollection(db, scope, 'pointsLedger').where('status', '==', 'COMMITTED').get()
    ]);

    const baseTeams = teamsSnap.docs.map((d) => ({
      id: d.id,
      code: d.data().code,
      name: d.data().name
    }));

    const activeLedger = ledgerSnap.docs.map((d) => d.data() as PointsLedgerEntry);
    const aggregated = recalculateTeamChampionship(baseTeams, activeLedger);

    for (let index = 0; index < aggregated.length; index += 250) {
      const batch = db.batch();
      aggregated.slice(index, index + 250).forEach(agg => {
        const teamDoc = teamsSnap.docs.find((d) => d.id === agg.teamId);
        const color = teamDoc?.data()?.color || '#2563EB';
        const entry: FirestoreLeaderboardEntry = {
          teamId: agg.teamId,
          teamCode: agg.teamCode,
          teamName: agg.teamName,
          color,
          soloPoints: agg.soloPoints,
          groupPoints: agg.groupPoints,
          totalPoints: agg.totalPoints,
          firstCount: agg.firstCount,
          secondCount: agg.secondCount,
          thirdCount: agg.thirdCount,
          rank: agg.rank,
          lastUpdated: new Date().toISOString()
        };

        batch.set(getAdminFestivalDoc(db, scope, 'leaderboard', agg.teamId), entry);
        if (teamDoc) {
          batch.set(teamDoc.ref, {
            soloPoints: agg.soloPoints,
            groupPoints: agg.groupPoints,
            totalPoints: agg.totalPoints,
            firstCount: agg.firstCount,
            secondCount: agg.secondCount,
            thirdCount: agg.thirdCount,
            rank: agg.rank
          }, { merge: true });
        }
      });
      await batch.commit();
    }
  }
}
