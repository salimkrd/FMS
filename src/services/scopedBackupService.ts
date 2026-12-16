/**
 * Scoped Festival & Platform Backup / Restore Service.
 *
 * Exports and restores strictly within a festival's isolated path:
 * - Isolated festivals: /festivals/{festivalId}/{collection}
 * - Legacy root: /{collection}
 * Never mixes cross-client data and requires explicit target festivalId confirmation on restore.
 */

import { getAdminDb } from '@/lib/firebase/admin';
import { getAdminFestivalCollection, getAdminFestivalDoc } from '@/lib/firebase/festivalApiScope';
import type { FestivalCollectionName, FestivalScopeTarget } from '@/lib/firebase/festivalScope';
import { FestivalService } from './festivalService';

export const BACKUP_SCHEMA_VERSION = 2;

export const BACKUP_FESTIVAL_COLLECTIONS = [
  'categories',
  'teams',
  'participants',
  'competitions',
  'registrations',
  'stages',
  'schedules',
  'judges',
  'judgeAssignments',
  'markEntries',
  'greenRoomAssignments',
  'greenRoomReports',
  'greenRoomCounters',
  'results',
  'pointsLedger',
  'leaderboard',
  'galleryImages',
  'resultPosters',
  'resultPosterDrafts',
  'settings',
] as const satisfies readonly FestivalCollectionName[];

export interface ScopedBackupDocument {
  id: string;
  data: Record<string, unknown>;
}

export interface ScopedFestivalBackupPackage {
  schemaVersion: number;
  festivalId: string;
  festivalSlug?: string;
  isLegacyRoot: boolean;
  exportedAt: string;
  exportedBy: string;
  counts: Record<string, number>;
  collections: Record<string, ScopedBackupDocument[]>;
}

export class ScopedBackupService {
  private static getScoringProfilesCollection(
    db: FirebaseFirestore.Firestore,
    scope: FestivalScopeTarget
  ) {
    return scope.isLegacyRoot
      ? db.collection('scoringProfiles')
      : db.collection(`festivals/${scope.festivalId}/scoringProfiles`);
  }

  static async exportFestivalBackup(
    scope: FestivalScopeTarget,
    exportedBy: string
  ): Promise<ScopedFestivalBackupPackage> {
    const db = getAdminDb();
    if (!db) throw new Error('Database service unavailable.');

    const collections: Record<string, ScopedBackupDocument[]> = {};
    const counts: Record<string, number> = {};

    await Promise.all(
      BACKUP_FESTIVAL_COLLECTIONS.map(async (colName) => {
        const snap = await getAdminFestivalCollection(db, scope, colName).get();
        const docs = snap.docs.map((docSnap) => ({
          id: docSnap.id,
          data: docSnap.data() as Record<string, unknown>,
        }));
        collections[colName] = docs;
        counts[colName] = docs.length;
      })
    );

    const profilesSnap = await this.getScoringProfilesCollection(db, scope).get();
    collections.scoringProfiles = profilesSnap.docs.map((docSnap) => ({
      id: docSnap.id,
      data: docSnap.data() as Record<string, unknown>,
    }));
    counts.scoringProfiles = collections.scoringProfiles.length;

    return {
      schemaVersion: BACKUP_SCHEMA_VERSION,
      festivalId: scope.festivalId,
      festivalSlug: scope.slug,
      isLegacyRoot: scope.isLegacyRoot,
      exportedAt: new Date().toISOString(),
      exportedBy,
      counts,
      collections,
    };
  }

  static async restoreFestivalBackup(params: {
    scope: FestivalScopeTarget;
    backup: ScopedFestivalBackupPackage;
    confirmFestivalId: string;
    restoredBy: string;
  }): Promise<{ success: boolean; restoredCounts: Record<string, number> }> {
    const { scope, backup, confirmFestivalId, restoredBy } = params;
    if (!backup || typeof backup !== 'object' || backup.schemaVersion !== BACKUP_SCHEMA_VERSION) {
      throw new Error('Validation Error: Unsupported or malformed festival backup schema.');
    }
    if (!confirmFestivalId || confirmFestivalId.trim() !== scope.festivalId) {
      throw new Error(
        `Validation Error: Confirmation festivalId mismatch. Expected "${scope.festivalId}".`
      );
    }
    if (backup.festivalId && backup.festivalId !== scope.festivalId) {
      throw new Error(
        `Validation Error: Backup belongs to festival "${backup.festivalId}", not target "${scope.festivalId}".`
      );
    }
    if (!backup.collections || typeof backup.collections !== 'object') {
      throw new Error('Validation Error: Backup package has no collections map.');
    }

    const db = getAdminDb();
    if (!db) throw new Error('Database service unavailable.');

    const allowedStandard = new Set<string>(BACKUP_FESTIVAL_COLLECTIONS);
    const writes: Array<{ ref: FirebaseFirestore.DocumentReference; data: Record<string, unknown> }> = [];
    const restoredCounts: Record<string, number> = {};

    for (const [colName, docs] of Object.entries(backup.collections)) {
      if (colName !== 'scoringProfiles' && !allowedStandard.has(colName)) {
        continue;
      }
      if (!Array.isArray(docs)) continue;

      let count = 0;
      for (const entry of docs) {
        if (!entry || typeof entry !== 'object') continue;
        const cleanId = typeof entry.id === 'string' ? entry.id.trim() : '';
        if (!cleanId || cleanId.includes('/')) {
          throw new Error(`Validation Error: Invalid document ID "${String(entry.id)}" in ${colName}.`);
        }
        const docData =
          entry.data && typeof entry.data === 'object' ? (entry.data as Record<string, unknown>) : {};
        const ref =
          colName === 'scoringProfiles'
            ? this.getScoringProfilesCollection(db, scope).doc(cleanId)
            : getAdminFestivalDoc(db, scope, colName as FestivalCollectionName, cleanId);
        writes.push({ ref, data: docData });
        count += 1;
      }
      restoredCounts[colName] = count;
    }

    const CHUNK_SIZE = 400;
    for (let i = 0; i < writes.length; i += CHUNK_SIZE) {
      const batch = db.batch();
      const slice = writes.slice(i, i + CHUNK_SIZE);
      for (const op of slice) {
        batch.set(op.ref, op.data, { merge: true });
      }
      await batch.commit();
    }

    await getAdminFestivalCollection(db, scope, 'auditLogs').add({
      action: 'FESTIVAL_BACKUP_RESTORE',
      actorUid: restoredBy,
      festivalId: scope.festivalId,
      restoredCounts,
      createdAt: new Date().toISOString(),
    });

    return { success: true, restoredCounts };
  }

  static async exportPlatformRegistry(exportedBy: string) {
    const db = getAdminDb();
    if (!db) throw new Error('Database service unavailable.');

    const festivals = await FestivalService.listFestivals();
    const slugsSnap = await db.collection('festivalSlugs').get();
    const slugs = slugsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }));

    return {
      schemaVersion: BACKUP_SCHEMA_VERSION,
      kind: 'PLATFORM_REGISTRY_BACKUP',
      exportedAt: new Date().toISOString(),
      exportedBy,
      counts: {
        festivals: festivals.length,
        festivalSlugs: slugs.length,
      },
      festivals,
      festivalSlugs: slugs,
    };
  }
}
