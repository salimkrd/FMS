import {
  doesCompetitionMatchLimitScope,
  normalizeMaxEntriesPerTeamInput,
  type CompetitionLimitScope,
} from '@/domain/competitionQuota';
import { getAdminDb } from '@/lib/firebase/admin';
import { getAdminFestivalCollection, getAdminFestivalDoc } from '@/lib/firebase/festivalApiScope';
import { resolveFestivalScope, type FestivalScopeTarget } from '@/lib/firebase/festivalScope';
import { AuthService } from '@/services/authService';
import { ThemeService } from '@/services/themeService';

export interface ApplyCompetitionLimitResult {
  success: true;
  updatedCount: number;
  maxEntriesPerTeam: number;
  targetType: CompetitionLimitScope;
  defaultUpdated: boolean;
}

const VALID_SCOPES: readonly CompetitionLimitScope[] = ['ALL', 'SOLO', 'GROUP'];

function normalizeScopeInput(value: unknown): CompetitionLimitScope {
  if (value === undefined || value === null || value === '') return 'ALL';
  if (typeof value === 'string' && VALID_SCOPES.includes(value as CompetitionLimitScope)) {
    return value as CompetitionLimitScope;
  }
  throw new Error('Validation Error: Invalid competition target scope. Choose ALL, SOLO, or GROUP.');
}

export class CompetitionLimitService {
  /**
   * Updates `maxEntriesPerTeam` across all matching competitions for the active
   * festival in Firestore batches and stores the festival default when `targetType === 'ALL'`.
   */
  static async applyBulkPerTeamLimit(
    adminIdToken: string,
    input: {
      maxEntriesPerTeam: unknown;
      targetType?: unknown;
    },
    scopeOverride?: FestivalScopeTarget
  ): Promise<ApplyCompetitionLimitResult> {
    const admin = await AuthService.assertAdmin(adminIdToken);
    const scope = scopeOverride ?? resolveFestivalScope(
      admin.festivalId ? { id: admin.festivalId, slug: admin.festivalSlug, isLegacyRoot: false } : null
    );

    const maxEntriesPerTeam = normalizeMaxEntriesPerTeamInput(input.maxEntriesPerTeam);
    const targetType = normalizeScopeInput(input.targetType);

    const db = getAdminDb();
    if (!db) {
      throw new Error('Database service unavailable.');
    }

    const compSnapshot = await getAdminFestivalCollection(db, scope, 'competitions').get();
    const matchingDocs = compSnapshot.docs.filter(doc =>
      doesCompetitionMatchLimitScope(String(doc.data().type || 'SOLO'), targetType)
    );

    const now = new Date().toISOString();
    const batchSize = 450;

    if (matchingDocs.length === 0) {
      if (targetType === 'ALL') {
        await getAdminFestivalDoc(db, scope, 'settings', 'publicTheme').set(
          {
            defaultMaxEntriesPerTeam: maxEntriesPerTeam,
            updatedAt: now,
            updatedBy: admin.uid,
          },
          { merge: true }
        );
      }
    } else {
      for (let offset = 0; offset < matchingDocs.length; offset += batchSize) {
        const chunk = matchingDocs.slice(offset, offset + batchSize);
        const isLastChunk = offset + batchSize >= matchingDocs.length;
        const batch = db.batch();
        for (const compDoc of chunk) {
          batch.update(compDoc.ref, {
            maxEntriesPerTeam,
            updatedAt: now,
          });
        }
        if (isLastChunk && targetType === 'ALL') {
          batch.set(
            getAdminFestivalDoc(db, scope, 'settings', 'publicTheme'),
            {
              defaultMaxEntriesPerTeam: maxEntriesPerTeam,
              updatedAt: now,
              updatedBy: admin.uid,
            },
            { merge: true }
          );
        }
        await batch.commit();
      }
    }

    if (targetType === 'ALL') {
      ThemeService.invalidatePublishedThemeCache(scope);
    }

    return {
      success: true,
      updatedCount: matchingDocs.length,
      maxEntriesPerTeam,
      targetType,
      defaultUpdated: targetType === 'ALL',
    };
  }
}
