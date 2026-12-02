/**
 * Scoring Profile Service (Festival-Scoped Mark & Point System Library)
 *
 * Manages per-festival scoring profiles under:
 * - /festivals/{festivalId}/settings/scoringProfile (active scoring profile)
 * - /festivals/{festivalId}/scoringProfiles/{profileId} (library of custom profiles)
 */

import { getAdminDb } from '@/lib/firebase/admin';
import { getAdminFestivalCollection, getAdminFestivalDoc } from '@/lib/firebase/festivalApiScope';
import { resolveFestivalScope, type FestivalScopeTarget } from '@/lib/firebase/festivalScope';
import {
  PLATFORM_CONFIG_SCHEMA_VERSION,
  validateScoringProfile,
  type ScoringProfileSettings,
} from '@/domain/platformConfig';
import { SAHITHYOLSAV_LEGACY_SCORING_PROFILE } from '@/domain/scoring';
import { AuthService } from './authService';

export class ScoringProfileService {
  /**
   * Fetches the active ScoringProfileSettings for a festival scope.
   * Defaults cleanly to SAHITHYOLSAV_LEGACY_SCORING_PROFILE when unconfigured.
   */
  static async getActiveProfile(
    scope: FestivalScopeTarget = resolveFestivalScope(null)
  ): Promise<ScoringProfileSettings> {
    const db = getAdminDb();
    if (!db) return SAHITHYOLSAV_LEGACY_SCORING_PROFILE;

    const snap = await getAdminFestivalDoc(db, scope, 'settings', 'scoringProfile').get();
    if (!snap.exists) return SAHITHYOLSAV_LEGACY_SCORING_PROFILE;

    try {
      return validateScoringProfile(snap.data() as ScoringProfileSettings);
    } catch {
      return SAHITHYOLSAV_LEGACY_SCORING_PROFILE;
    }
  }

  /**
   * Lists all saved scoring profiles in the festival library alongside the active profile.
   */
  static async listProfiles(
    scope: FestivalScopeTarget = resolveFestivalScope(null)
  ): Promise<{
    activeProfileId: string;
    activeProfile: ScoringProfileSettings;
    profiles: ScoringProfileSettings[];
  }> {
    const db = getAdminDb();
    const activeProfile = await this.getActiveProfile(scope);
    if (!db) {
      return {
        activeProfileId: activeProfile.id,
        activeProfile,
        profiles: [SAHITHYOLSAV_LEGACY_SCORING_PROFILE],
      };
    }

    const snap = await getAdminFestivalCollection(db, scope, 'scoringProfiles').get();
    const byId = new Map<string, ScoringProfileSettings>();
    byId.set(SAHITHYOLSAV_LEGACY_SCORING_PROFILE.id, SAHITHYOLSAV_LEGACY_SCORING_PROFILE);

    for (const docSnap of snap.docs) {
      try {
        const validated = validateScoringProfile({
          ...(docSnap.data() as ScoringProfileSettings),
          id: docSnap.id,
        });
        byId.set(validated.id, validated);
      } catch {
        // Ignore malformed legacy docs
      }
    }

    if (!byId.has(activeProfile.id)) {
      byId.set(activeProfile.id, activeProfile);
    }

    return {
      activeProfileId: activeProfile.id,
      activeProfile,
      profiles: Array.from(byId.values()),
    };
  }

  /**
   * Saves (or updates with version bump) a custom scoring profile into the festival library.
   * Optionally activates it immediately for future confirmations & publications.
   */
  static async saveProfile(
    adminIdToken: string,
    profileInput: Omit<ScoringProfileSettings, 'schemaVersion' | 'version'> & {
      schemaVersion?: number;
      version?: number;
    },
    activate: boolean = true,
    scopeOverride?: FestivalScopeTarget
  ): Promise<ScoringProfileSettings> {
    const adminUser = await AuthService.assertAdmin(adminIdToken);
    const scope = scopeOverride ?? resolveFestivalScope(
      adminUser.festivalId ? { id: adminUser.festivalId, slug: adminUser.festivalSlug, isLegacyRoot: false } : null
    );

    const db = getAdminDb();
    if (!db) throw new Error('Database service unavailable.');

    const cleanId = profileInput.id
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64);
    if (!cleanId) {
      throw new Error('Scoring profile ID must contain alphanumeric characters.');
    }

    const existingSnap = await getAdminFestivalDoc(db, scope, 'scoringProfiles', cleanId).get();
    const existingVersion = existingSnap.exists ? Number(existingSnap.data()?.version || 0) : 0;
    const now = new Date().toISOString();

    const candidate: ScoringProfileSettings = {
      ...profileInput,
      schemaVersion: PLATFORM_CONFIG_SCHEMA_VERSION,
      id: cleanId,
      name: profileInput.name.trim(),
      version: Math.max(1, existingSnap.exists ? existingVersion + 1 : Number(profileInput.version || 1)),
      isLegacyPreset: cleanId === SAHITHYOLSAV_LEGACY_SCORING_PROFILE.id,
      updatedAt: now,
      updatedBy: adminUser.uid,
    };

    const validated = validateScoringProfile(candidate);
    const batch = db.batch();
    batch.set(getAdminFestivalDoc(db, scope, 'scoringProfiles', validated.id), validated);
    if (activate) {
      batch.set(getAdminFestivalDoc(db, scope, 'settings', 'scoringProfile'), validated);
    }
    await batch.commit();

    return validated;
  }

  /**
   * Switches the active festival scoring profile without retroactively changing past published results.
   */
  static async activateProfile(
    adminIdToken: string,
    profileId: string,
    scopeOverride?: FestivalScopeTarget
  ): Promise<ScoringProfileSettings> {
    const adminUser = await AuthService.assertAdmin(adminIdToken);
    const scope = scopeOverride ?? resolveFestivalScope(
      adminUser.festivalId ? { id: adminUser.festivalId, slug: adminUser.festivalSlug, isLegacyRoot: false } : null
    );

    const db = getAdminDb();
    if (!db) throw new Error('Database service unavailable.');

    const cleanId = profileId.trim();
    if (!cleanId) throw new Error('Profile ID is required.');

    let target: ScoringProfileSettings | null = null;
    if (cleanId === SAHITHYOLSAV_LEGACY_SCORING_PROFILE.id) {
      target = {
        ...SAHITHYOLSAV_LEGACY_SCORING_PROFILE,
        updatedAt: new Date().toISOString(),
        updatedBy: adminUser.uid,
      };
    } else {
      const snap = await getAdminFestivalDoc(db, scope, 'scoringProfiles', cleanId).get();
      if (!snap.exists) {
        throw new Error(`Scoring profile "${cleanId}" was not found in this festival library.`);
      }
      target = validateScoringProfile({
        ...(snap.data() as ScoringProfileSettings),
        id: snap.id,
        updatedAt: new Date().toISOString(),
        updatedBy: adminUser.uid,
      });
    }

    await getAdminFestivalDoc(db, scope, 'settings', 'scoringProfile').set(target);
    return target;
  }
}
