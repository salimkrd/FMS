import { getAdminDb, syncWorkloadIdentityToken } from '@/lib/firebase/admin';
import { getAdminFestivalCollection } from '@/lib/firebase/festivalApiScope';
import { resolveFestivalScope, type FestivalScopeTarget } from '@/lib/firebase/festivalScope';
import {
  mapStoredCategory,
  mapStoredCompetition,
  mapStoredResult,
  mapStoredSchedule,
  mapStoredStage,
  mapStoredTeam,
} from '@/domain/festMappers';
import { PosterService, type ReleasedPoster } from '@/services/posterService';
import { ThemeService } from '@/services/themeService';
import type {
  Category,
  Competition,
  CompetitionResult,
  PublicThemeSettings,
  ScheduleSlot,
  Stage,
  Team,
} from '@/types/fest';

export interface PublicFestivalSnapshot {
  festivalId: string;
  generatedAt: string;
  theme: PublicThemeSettings | null;
  teams: Team[];
  categories: Category[];
  competitions: Competition[];
  stages: Stage[];
  schedules: ScheduleSlot[];
  results: CompetitionResult[];
  posters: ReleasedPoster[];
}

export class PublicSnapshotService {
  /**
   * Builds a single sanitized public festival payload intended to be shared across
   * unauthenticated visitors via Vercel Edge CDN (`s-maxage`) so public browsing
   * does not open N × 8 live Firestore listeners.
   */
  static async getSnapshot(
    scope: FestivalScopeTarget = resolveFestivalScope(null)
  ): Promise<PublicFestivalSnapshot> {
    await syncWorkloadIdentityToken().catch(() => {});
    const db = getAdminDb();
    if (!db) {
      throw new Error('Database service unavailable.');
    }

    const [
      theme,
      teamsSnap,
      categoriesSnap,
      competitionsSnap,
      stagesSnap,
      schedulesSnap,
      resultsSnap,
    ] = await Promise.all([
      ThemeService.getPublishedTheme(scope).catch(() => null),
      getAdminFestivalCollection(db, scope, 'teams').get(),
      getAdminFestivalCollection(db, scope, 'categories').get(),
      getAdminFestivalCollection(db, scope, 'competitions').get(),
      getAdminFestivalCollection(db, scope, 'stages').get(),
      getAdminFestivalCollection(db, scope, 'schedules').get(),
      getAdminFestivalCollection(db, scope, 'results')
        .where('resultStatus', '==', 'PUBLISHED')
        .get(),
    ]);

    const posters = await PosterService.listReleased(scope, resultsSnap.docs).catch(() => []);

    return {
      festivalId: scope.festivalId,
      generatedAt: new Date().toISOString(),
      theme,
      teams: teamsSnap.docs.map((d, idx) =>
        mapStoredTeam(d.id, d.data(), idx + 1, { sanitizePublic: true })
      ),
      categories: categoriesSnap.docs.map((d) => mapStoredCategory(d.id, d.data())),
      competitions: competitionsSnap.docs.map((d) => mapStoredCompetition(d.id, d.data())),
      stages: stagesSnap.docs.map((d) => mapStoredStage(d.id, d.data())),
      schedules: schedulesSnap.docs.map((d) => mapStoredSchedule(d.id, d.data())),
      results: resultsSnap.docs.map((d) => mapStoredResult(d.id, d.data())),
      posters,
    };
  }
}
