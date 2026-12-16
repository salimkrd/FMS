/**
 * Theme Service
 * Enforces admin-only writes on public festival branding.
 * Public visitors receive read-only theme parameters.
 */

import { getAdminDb } from '@/lib/firebase/admin';
import { getAdminFestivalCollection, getAdminFestivalDoc } from '@/lib/firebase/festivalApiScope';
import { resolveFestivalScope, type FestivalScopeTarget } from '@/lib/firebase/festivalScope';
import { TtlCache } from '@/lib/cache/ttlCache';
import { PublicThemeSettings } from '@/types/fest';
import { AuthService } from './authService';

const THEME_CACHE_TTL_MS = 30_000;
const publishedThemeCache = new TtlCache<PublicThemeSettings | null>(64);

function themeCacheKey(scope: FestivalScopeTarget): string {
  return scope.isLegacyRoot ? 'default' : scope.festivalId;
}

export class ThemeService {
  static invalidatePublishedThemeCache(scope?: FestivalScopeTarget | null): void {
    if (!scope) {
      publishedThemeCache.clear();
      return;
    }
    publishedThemeCache.invalidate(themeCacheKey(scope));
  }
  static async listStages(
    scope: FestivalScopeTarget = resolveFestivalScope(null)
  ): Promise<Array<{ id: string; code: string; name: string; venue: string; stageMode: 'STAGE' | 'OFF_STAGE' | 'BOTH' }>> {
    const db = getAdminDb();
    if (!db) return [];

    const snap = await getAdminFestivalCollection(db, scope, 'stages').get().catch(() => null);
    if (!snap) return [];

    return snap.docs
      .map(d => {
        const data = d.data() || {};
        const rawMode = String(data.stageMode || '').trim().toUpperCase();
        const stageMode =
          rawMode === 'STAGE' || rawMode === 'OFF_STAGE' || rawMode === 'BOTH'
            ? (rawMode as 'STAGE' | 'OFF_STAGE' | 'BOTH')
            : 'BOTH';
        return {
          id: d.id,
          code: String(data.code || ''),
          name: String(data.name || ''),
          venue: String(data.venue || ''),
          stageMode,
        };
      })
      .filter(s => Boolean(s.name))
      .sort((a, b) => a.code.localeCompare(b.code) || a.name.localeCompare(b.name));
  }
  /**
   * Public operation: Fetches the published festival theme settings.
   */
  static async getPublishedTheme(
    scope: FestivalScopeTarget = resolveFestivalScope(null)
  ): Promise<PublicThemeSettings | null> {
    const db = getAdminDb();
    if (!db) return null;

    return publishedThemeCache.getOrLoad(
      themeCacheKey(scope),
      async () => {
        const doc = await getAdminFestivalDoc(db, scope, 'settings', 'publicTheme').get();
        if (!doc.exists) return null;
        return doc.data() as PublicThemeSettings;
      },
      THEME_CACHE_TTL_MS
    );
  }

  /**
   * Admin-only operation: Saves and publishes theme updates.
   * Cryptographically verifies Admin ID token before permitting changes.
   * Client-supplied user IDs cannot authorize this operation.
   */
  static async updateTheme(
    newTheme: Partial<PublicThemeSettings>,
    adminIdToken: string,
    scopeOverride?: FestivalScopeTarget
  ): Promise<boolean> {
    if (!adminIdToken || typeof adminIdToken !== 'string') {
      throw new Error('Unauthorized: Valid Admin ID token is required to modify festival theme.');
    }

    const adminUser = await AuthService.assertAdmin(adminIdToken);
    const scope = scopeOverride ?? resolveFestivalScope(
      adminUser.festivalId ? { id: adminUser.festivalId, slug: adminUser.festivalSlug, isLegacyRoot: false } : null
    );

    const db = getAdminDb();
    if (!db) return true;

    await getAdminFestivalDoc(db, scope, 'settings', 'publicTheme').set(
      {
        ...newTheme,
        updatedAt: new Date().toISOString(),
        updatedBy: adminUser.uid
      },
      { merge: true }
    );
    this.invalidatePublishedThemeCache(scope);

    return true;
  }
}
