/**
 * Multi-Client Festival Registry & Provisioning Service (Trusted Server Operations).
 *
 * Manages client festivals on a single domain:
 * - Atomic slug reservation (`/festivalSlugs/{slug}`) and festival creation (`/festivals/{festivalId}`).
 * - Isolated per-festival initial configuration under `/festivals/{festivalId}/settings/*`.
 * - Scoped Festival Admin provisioning with automatic rollback on partial failures.
 */

import { randomUUID } from 'node:crypto';
import { getAdminAuth, getAdminDb, syncWorkloadIdentityToken } from '@/lib/firebase/admin';
import {
  DEFAULT_FESTIVAL_TIMEZONE,
  DEFAULT_PUBLIC_SECTIONS,
  LEGACY_CHAMPIONSHIP_DIVISIONS,
  PLATFORM_CONFIG_SCHEMA_VERSION,
  isValidFestivalLocale,
  isValidTimezone,
  validateFestivalRecordInput,
  type FestivalConfigurationSettings,
  type FestivalProfileSettings,
  type ScoringProfileSettings,
} from '@/domain/platformConfig';
import { SAHITHYOLSAV_LEGACY_SCORING_PROFILE } from '@/domain/scoring';
import { EDITORIAL_2026_THEME_PATCH } from '@/domain/publicI18n';
import {
  FESTIVAL_COLLECTION_NAMES,
  LEGACY_ROOT_FESTIVAL_ID,
  getFestivalCollectionPath,
  getFestivalDocPath,
  isLegacyRootFestivalEnabled,
  resolveFestivalScope,
  type FestivalCollectionName,
} from '@/lib/firebase/festivalScope';
import { AuthService } from '@/services/authService';
import { TtlCache } from '@/lib/cache/ttlCache';
import { ThemeService } from '@/services/themeService';
import type {
  AuditLogEntry,
  FestivalAdminSummary,
  FestivalConsoleRecord,
  FestivalLocale,
  FestivalOperationalStats,
  FestivalProfileSummary,
  FestivalRecord,
  FestivalStaffMemberSummary,
  PublicThemeSettings,
} from '@/types/fest';
import type { FirestoreUser } from '@/types/firestore';

export interface CreateFestivalAdminInput {
  email: string;
  password: string;
  displayName?: string;
}

export interface CreateFestivalInput {
  slug: string;
  name: string;
  year: string;
  institutionName?: string;
  timezone?: string;
  defaultLocale?: FestivalLocale;
  enabledLocales?: FestivalLocale[];
  scoringPreset?: 'sahithyolsav-v1' | 'custom-blank';
  status?: 'DRAFT' | 'ACTIVE';
  adminAccount?: CreateFestivalAdminInput;
}

function buildNeutralBlankScoringProfile(): ScoringProfileSettings {
  return {
    ...SAHITHYOLSAV_LEGACY_SCORING_PROFILE,
    id: 'custom-v1',
    name: 'Custom Festival Scoring',
    version: 1,
    isLegacyPreset: false,
  };
}

const FESTIVAL_SLUG_CACHE_TTL_MS = 30_000;
const festivalBySlugCache = new TtlCache<FestivalRecord | null>(128);

export class FestivalService {
  static invalidateFestivalSlugCache(slug?: string): void {
    if (!slug) {
      festivalBySlugCache.clear();
      return;
    }
    festivalBySlugCache.invalidate(slug.trim().toLowerCase());
  }

  static async listFestivals(requesterIdToken?: string): Promise<FestivalRecord[]> {
    await syncWorkloadIdentityToken().catch(() => {});
    const db = getAdminDb();
    if (!db) return [];

    if (requesterIdToken) {
      await AuthService.assertSuperAdmin(requesterIdToken);
    }

    const snap = await db.collection('festivals').get();
    const allowLegacy = isLegacyRootFestivalEnabled();
    const list = snap.docs
      .map(doc => {
        const data = doc.data() as FestivalRecord;
        return { ...data, id: doc.id, themeBuilderEnabled: data.themeBuilderEnabled === true };
      })
      .filter(fest => allowLegacy || (!fest.isLegacyRoot && fest.id !== LEGACY_ROOT_FESTIVAL_ID));
    return list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }

  static async getFestivalBySlug(slug: string): Promise<FestivalRecord | null> {
    await syncWorkloadIdentityToken().catch(() => {});
    const db = getAdminDb();
    if (!db) return null;

    const cleanSlug = slug.trim().toLowerCase();
    if (!cleanSlug) return null;

    return festivalBySlugCache.getOrLoad(
      cleanSlug,
      async () => {
        const slugDoc = await db.collection('festivalSlugs').doc(cleanSlug).get();
        if (!slugDoc.exists) return null;

        const festivalId = String(slugDoc.data()?.festivalId || '');
        if (!festivalId) return null;

        const festDoc = await db.collection('festivals').doc(festivalId).get();
        if (!festDoc.exists) return null;

        return { ...(festDoc.data() as FestivalRecord), id: festDoc.id };
      },
      FESTIVAL_SLUG_CACHE_TTL_MS
    );
  }

  static async getPrimaryRootFestival(): Promise<FestivalRecord> {
    await syncWorkloadIdentityToken().catch(() => {});
    const db = getAdminDb();
    let name = 'Sahithyolsav 2025';
    let year = '2025';
    let updatedAt = new Date().toISOString();
    let adminEmail: string | undefined;
    let themeBuilderEnabled = false;

    if (db) {
      const [themeSnap, adminsSnap, controlsSnap] = await Promise.all([
        db.doc('settings/publicTheme').get().catch(() => null),
        db.collection('users').where('role', '==', 'ADMIN').get().catch(() => null),
        db.doc('settings/superAdminControls').get().catch(() => null),
      ]);

      if (controlsSnap?.exists) {
        themeBuilderEnabled = controlsSnap.data()?.themeBuilderEnabled === true;
      }

      if (themeSnap?.exists) {
        const themeData = themeSnap.data() as Partial<PublicThemeSettings> & { updatedAt?: string };
        if (themeData.festivalName?.trim()) name = themeData.festivalName.trim();
        if (themeData.year?.trim()) year = themeData.year.trim();
        if (themeData.updatedAt) updatedAt = themeData.updatedAt;
      }

      if (adminsSnap) {
        const rootAdmins = adminsSnap.docs
          .filter(d => {
            const u = d.data() as Partial<FirestoreUser>;
            return !u.festivalId || u.festivalId === LEGACY_ROOT_FESTIVAL_ID;
          })
          .sort((a, b) => {
            const ua = a.data() as Partial<FirestoreUser>;
            const ub = b.data() as Partial<FirestoreUser>;
            return (ub.createdAt || '').localeCompare(ua.createdAt || '');
          });
        const rootAdmin =
          rootAdmins.find(d => {
            const u = d.data() as Partial<FirestoreUser>;
            return !u.disabled && u.status !== 'DISABLED';
          }) || rootAdmins[0];
        const email = (rootAdmin?.data() as Partial<FirestoreUser> | undefined)?.email;
        if (email) adminEmail = email;
      }
    }

    return {
      id: LEGACY_ROOT_FESTIVAL_ID,
      slug: LEGACY_ROOT_FESTIVAL_ID,
      name,
      year,
      status: 'ACTIVE',
      isDefault: true,
      isLegacyRoot: true,
      themeBuilderEnabled,
      ...(adminEmail ? { adminEmail } : {}),
      createdAt: updatedAt,
      updatedAt,
    };
  }

  static async getFestivalById(festivalId: string): Promise<FestivalRecord | null> {
    await syncWorkloadIdentityToken().catch(() => {});
    const allowLegacy = isLegacyRootFestivalEnabled();
    if (festivalId === LEGACY_ROOT_FESTIVAL_ID && !allowLegacy) {
      return null;
    }

    const db = getAdminDb();
    if (!db) return festivalId === LEGACY_ROOT_FESTIVAL_ID && allowLegacy ? this.getPrimaryRootFestival() : null;

    const festDoc = await db.collection('festivals').doc(festivalId).get();
    if (!festDoc.exists) {
      if (festivalId === LEGACY_ROOT_FESTIVAL_ID && allowLegacy) {
        return this.getPrimaryRootFestival();
      }
      return null;
    }
    const data = festDoc.data() as FestivalRecord;
    if ((data.isLegacyRoot || festDoc.id === LEGACY_ROOT_FESTIVAL_ID) && !allowLegacy) {
      return null;
    }
    return { ...data, id: festDoc.id, themeBuilderEnabled: data.themeBuilderEnabled === true };
  }

  static async isThemeBuilderEnabledForScope(
    scope: ReturnType<typeof resolveFestivalScope>
  ): Promise<boolean> {
    await syncWorkloadIdentityToken().catch(() => {});
    const db = getAdminDb();
    if (!db) return false;

    const controlsSnap = await db
      .doc(getFestivalDocPath(scope, 'settings', 'superAdminControls'))
      .get()
      .catch(() => null);
    if (controlsSnap?.exists) {
      return controlsSnap.data()?.themeBuilderEnabled === true;
    }
    if (!scope.isLegacyRoot) {
      const festSnap = await db.collection('festivals').doc(scope.festivalId).get().catch(() => null);
      if (festSnap?.exists) {
        return festSnap.data()?.themeBuilderEnabled === true;
      }
    }
    return false;
  }

  static async createFestival(
    superAdminIdToken: string,
    input: CreateFestivalInput
  ): Promise<{ festival: FestivalRecord; admin?: { uid: string; email: string } }> {
    const superAdmin = await AuthService.assertSuperAdmin(superAdminIdToken);

    const auth = getAdminAuth();
    const db = getAdminDb();
    if (!auth || !db) {
      throw new Error('Service Unavailable: Firebase Admin SDK is not initialized.');
    }

    const { slug, name, year } = validateFestivalRecordInput({
      slug: input.slug,
      name: input.name,
      year: input.year,
    });

    const institutionName = (input.institutionName || name).trim().slice(0, 150);
    const timezone = input.timezone?.trim() || DEFAULT_FESTIVAL_TIMEZONE;
    if (!isValidTimezone(timezone)) {
      throw new Error('Invalid IANA timezone identifier.');
    }

    const defaultLocale: FestivalLocale = isValidFestivalLocale(input.defaultLocale) ? input.defaultLocale : 'en';
    const enabledLocales: FestivalLocale[] = (input.enabledLocales?.length ? input.enabledLocales : ['en', 'ml', 'ar'])
      .filter((loc): loc is FestivalLocale => isValidFestivalLocale(loc));
    if (!enabledLocales.includes(defaultLocale)) {
      enabledLocales.unshift(defaultLocale);
    }

    const adminEmail = input.adminAccount?.email?.trim().toLowerCase();
    const adminPassword = input.adminAccount?.password;
    const adminDisplayName = (input.adminAccount?.displayName || `${name} Admin`).trim().slice(0, 80);

    if (input.adminAccount) {
      if (!adminEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) {
        throw new Error('Valid Festival Admin email address is required.');
      }
      if (!adminPassword || adminPassword.length < 8) {
        throw new Error('Festival Admin password must be at least 8 characters.');
      }

      const existingAuth = await auth.getUserByEmail(adminEmail).catch(() => null);
      if (existingAuth) {
        throw new Error(`Conflict Error: An account with email "${adminEmail}" already exists.`);
      }
      const existingUserDoc = await db.collection('users').where('email', '==', adminEmail).limit(1).get();
      if (!existingUserDoc.empty) {
        throw new Error(`Conflict Error: A user profile with email "${adminEmail}" already exists.`);
      }
    }

    const festivalId = `fest-${slug}-${randomUUID().slice(0, 6)}`;
    const now = new Date().toISOString();
    const festivalRecord: FestivalRecord = {
      id: festivalId,
      slug,
      name,
      year,
      status: input.status === 'DRAFT' ? 'DRAFT' : 'ACTIVE',
      isDefault: false,
      isLegacyRoot: false,
      themeBuilderEnabled: false,
      ...(adminEmail ? { adminEmail } : {}),
      createdAt: now,
      updatedAt: now,
    };

    const slugRef = db.collection('festivalSlugs').doc(slug);
    const festRef = db.collection('festivals').doc(festivalId);

    // 1. Atomically reserve the unique slug and create the festival registry record
    await db.runTransaction(async (tx) => {
      const existingSlug = await tx.get(slugRef);
      if (existingSlug.exists) {
        throw new Error(`Conflict Error: Festival URL slug "/${slug}" is already taken.`);
      }
      tx.set(slugRef, {
        slug,
        festivalId,
        createdAt: now,
      });
      tx.set(festRef, festivalRecord);
    });

    let createdAdminUid: string | null = null;

    try {
      // 2. Seed isolated festival settings under /festivals/{festivalId}/settings/*
      const scope = resolveFestivalScope(festivalRecord);
      const profile: FestivalProfileSettings = {
        schemaVersion: PLATFORM_CONFIG_SCHEMA_VERSION,
        festivalId,
        slug,
        festivalName: name,
        institutionName,
        year,
        timezone,
        defaultLocale,
        enabledLocales,
        updatedAt: now,
        updatedBy: superAdmin.uid,
      };

      const publicTheme: PublicThemeSettings = {
        ...EDITORIAL_2026_THEME_PATCH,
        festivalName: name,
        institutionName,
        tagline: `${name} Official Portal`,
        year,
        timezone,
        headingFont: 'Poppins',
        bodyFont: 'Inter',
        fontFamily: 'Inter',
        heroBannerText: `Welcome to ${name}`,
        showHouseChampionshipLeaderboard: true,
        registrationLocked: false,
        defaultLocale,
        enabledLocales,
        publicSections: { ...DEFAULT_PUBLIC_SECTIONS },
      };

      const festConfig: FestivalConfigurationSettings = {
        schemaVersion: PLATFORM_CONFIG_SCHEMA_VERSION,
        timezone,
        defaultGroupSize: 5,
        defaultMaxEntriesPerTeam: 3,
        championshipDivisions: [...LEGACY_CHAMPIONSHIP_DIVISIONS],
        publicSections: { ...DEFAULT_PUBLIC_SECTIONS },
        updatedAt: now,
        updatedBy: superAdmin.uid,
      };

      const scoringProfile: ScoringProfileSettings =
        input.scoringPreset === 'custom-blank'
          ? buildNeutralBlankScoringProfile()
          : { ...SAHITHYOLSAV_LEGACY_SCORING_PROFILE, updatedAt: now, updatedBy: superAdmin.uid };

      const batch = db.batch();
      batch.set(db.doc(getFestivalDocPath(scope, 'settings', 'festivalProfile')), profile);
      batch.set(db.doc(getFestivalDocPath(scope, 'settings', 'publicTheme')), publicTheme);
      batch.set(db.doc(getFestivalDocPath(scope, 'settings', 'festivalConfiguration')), festConfig);
      batch.set(db.doc(getFestivalDocPath(scope, 'settings', 'scoringProfile')), scoringProfile);
      batch.set(db.doc(getFestivalDocPath(scope, 'settings', 'superAdminControls')), {
        themeBuilderEnabled: false,
        updatedAt: now,
        updatedBy: superAdmin.uid,
      });
      batch.set(
        db.collection(`festivals/${festivalId}/scoringProfiles`).doc(SAHITHYOLSAV_LEGACY_SCORING_PROFILE.id),
        SAHITHYOLSAV_LEGACY_SCORING_PROFILE
      );

      // 3. Provision scoped Festival Admin if supplied
      if (adminEmail && adminPassword) {
        const userRecord = await auth.createUser({
          email: adminEmail,
          password: adminPassword,
          displayName: adminDisplayName,
        });
        createdAdminUid = userRecord.uid;

        await auth.setCustomUserClaims(createdAdminUid, {
          role: 'ADMIN',
          festivalId,
          festivalSlug: slug,
        });

        const adminUserDoc: FirestoreUser = {
          id: createdAdminUid,
          email: adminEmail,
          displayName: adminDisplayName,
          role: 'ADMIN',
          isChiefAdmin: false,
          festivalId,
          festivalSlug: slug,
          status: 'ACTIVE',
          disabled: false,
          createdAt: now,
          updatedAt: now,
        };

        batch.set(db.collection('users').doc(createdAdminUid), adminUserDoc);
        batch.set(db.doc(getFestivalDocPath(scope, 'users', createdAdminUid)), adminUserDoc);
        batch.update(festRef, {
          adminUid: createdAdminUid,
          adminEmail,
          updatedAt: now,
        });
        festivalRecord.adminUid = createdAdminUid;
      }

      batch.set(db.collection('auditLogs').doc(), {
        action: 'CREATE_FESTIVAL',
        actorId: superAdmin.uid,
        actorEmail: superAdmin.email,
        actorRole: superAdmin.role,
        targetCollection: 'festivals',
        targetDocId: festivalId,
        details: {
          slug,
          name,
          year,
          adminEmail: adminEmail || null,
          scoringPreset: scoringProfile.id,
        },
        timestamp: now,
      });

      await batch.commit();
      this.invalidateFestivalSlugCache(slug);
      ThemeService.invalidatePublishedThemeCache(scope);

      return {
        festival: festivalRecord,
        ...(createdAdminUid && adminEmail ? { admin: { uid: createdAdminUid, email: adminEmail } } : {}),
      };
    } catch (err) {
      // Clean rollback of created Auth user and reserved festival docs if provisioning fails
      if (createdAdminUid) {
        await auth.deleteUser(createdAdminUid).catch(() => {});
      }
      await db.runTransaction(async (tx) => {
        const currentSlug = await tx.get(slugRef);
        if (currentSlug.exists && currentSlug.data()?.festivalId === festivalId) {
          tx.delete(slugRef);
        }
        tx.delete(festRef);
      }).catch(() => {});
      throw err;
    }
  }

  static async updateFestivalStatus(
    superAdminIdToken: string,
    festivalId: string,
    status: 'DRAFT' | 'ACTIVE' | 'ARCHIVED'
  ): Promise<FestivalRecord> {
    const superAdmin = await AuthService.assertSuperAdmin(superAdminIdToken);
    const db = getAdminDb();
    if (!db) throw new Error('Database service unavailable.');

    if (festivalId === LEGACY_ROOT_FESTIVAL_ID && status !== 'ACTIVE') {
      throw new Error('Primary root festival must remain ACTIVE.');
    }

    const festRef = db.collection('festivals').doc(festivalId);
    const snap = await festRef.get();
    if (!snap.exists) throw new Error('Festival not found.');

    const updatedAt = new Date().toISOString();
    await festRef.update({ status, updatedAt });
    this.invalidateFestivalSlugCache(String(snap.data()?.slug || ''));
    await db.collection('auditLogs').doc().set({
      action: 'UPDATE_FESTIVAL_STATUS',
      actorId: superAdmin.uid,
      actorEmail: superAdmin.email,
      actorRole: superAdmin.role,
      targetCollection: 'festivals',
      targetDocId: festivalId,
      details: { status },
      timestamp: updatedAt,
    });

    return { ...(snap.data() as FestivalRecord), id: snap.id, status, updatedAt };
  }

  private static async safeCount(
    queryRef: FirebaseFirestore.Query<FirebaseFirestore.DocumentData>
  ): Promise<number> {
    try {
      const agg = await queryRef.count().get();
      return agg.data().count;
    } catch {
      const snap = await queryRef.get().catch(() => null);
      return snap ? snap.size : 0;
    }
  }

  private static async getFestivalUsersForScope(
    db: FirebaseFirestore.Firestore,
    festival: FestivalRecord
  ): Promise<FirestoreUser[]> {
    if (festival.isLegacyRoot || festival.id === LEGACY_ROOT_FESTIVAL_ID) {
      const snap = await db.collection('users').get().catch(() => null);
      if (!snap) return [];
      return snap.docs
        .map(d => ({ ...(d.data() as FirestoreUser), id: d.id }))
        .filter(u => u.role !== 'SUPER_ADMIN' && (!u.festivalId || u.festivalId === LEGACY_ROOT_FESTIVAL_ID));
    }

    const scopedSnap = await db.collection(getFestivalCollectionPath(resolveFestivalScope(festival), 'users')).get().catch(() => null);
    if (scopedSnap && !scopedSnap.empty) {
      return scopedSnap.docs.map(d => ({ ...(d.data() as FirestoreUser), id: d.id }));
    }

    const rootSnap = await db.collection('users').where('festivalId', '==', festival.id).get().catch(() => null);
    if (!rootSnap) return [];
    return rootSnap.docs.map(d => ({ ...(d.data() as FirestoreUser), id: d.id }));
  }

  private static async buildFestivalConsoleSummary(
    db: FirebaseFirestore.Firestore,
    festival: FestivalRecord
  ): Promise<{
    stats: FestivalOperationalStats;
    adminInfo: FestivalAdminSummary;
    profile: FestivalProfileSummary;
  }> {
    const scope = resolveFestivalScope(festival);
    const col = (name: FestivalCollectionName) => db.collection(getFestivalCollectionPath(scope, name));

    const [
      categories,
      teams,
      participants,
      competitions,
      registrations,
      judges,
      results,
      publishedResults,
      profileSnap,
      themeSnap,
      scoringSnap,
      festUsers,
    ] = await Promise.all([
      this.safeCount(col('categories')),
      this.safeCount(col('teams')),
      this.safeCount(col('participants')),
      this.safeCount(col('competitions')),
      this.safeCount(col('registrations')),
      this.safeCount(col('judges')),
      this.safeCount(col('results')),
      this.safeCount(col('results').where('resultStatus', '==', 'PUBLISHED')),
      db.doc(getFestivalDocPath(scope, 'settings', 'festivalProfile')).get().catch(() => null),
      db.doc(getFestivalDocPath(scope, 'settings', 'publicTheme')).get().catch(() => null),
      db.doc(getFestivalDocPath(scope, 'settings', 'scoringProfile')).get().catch(() => null),
      this.getFestivalUsersForScope(db, festival),
    ]);

    const profileData = (profileSnap?.exists ? profileSnap.data() : undefined) as
      | Partial<FestivalProfileSettings>
      | undefined;
    const themeData = (themeSnap?.exists ? themeSnap.data() : undefined) as
      | Partial<PublicThemeSettings>
      | undefined;
    const scoringData = (scoringSnap?.exists ? scoringSnap.data() : undefined) as
      | Partial<ScoringProfileSettings>
      | undefined;

    const sortedAdminCandidates = festUsers
      .filter(u => u.role === 'ADMIN')
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

    const matchedAdmin =
      (festival.adminUid ? festUsers.find(u => u.id === festival.adminUid) : undefined) ||
      sortedAdminCandidates.find(u => !u.disabled && u.status !== 'DISABLED') ||
      sortedAdminCandidates[0];

    const teamManagerCount = festUsers.filter(u => u.role === 'TEAM_MANAGER').length;
    const staffCount = festUsers.filter(
      u => u.role === 'ADMIN' || u.role === 'TEAM_MANAGER' || u.role === 'GREEN_ROOM_STAFF'
    ).length;

    return {
      stats: {
        categories,
        teams,
        participants,
        competitions,
        registrations,
        judges,
        results,
        publishedResults,
      },
      adminInfo: {
        uid: matchedAdmin?.id || festival.adminUid,
        email: matchedAdmin?.email || festival.adminEmail,
        displayName: matchedAdmin?.displayName,
        status: matchedAdmin?.status,
        disabled: Boolean(matchedAdmin?.disabled || matchedAdmin?.status === 'DISABLED'),
        staffCount,
        teamManagerCount,
      },
      profile: {
        institutionName: profileData?.institutionName || themeData?.institutionName,
        timezone: profileData?.timezone || themeData?.timezone || DEFAULT_FESTIVAL_TIMEZONE,
        defaultLocale: profileData?.defaultLocale || themeData?.defaultLocale || 'en',
        enabledLocales: profileData?.enabledLocales || themeData?.enabledLocales || ['en', 'ml', 'ar'],
        scoringProfileId: scoringData?.id || 'sahithyolsav-v1',
        scoringProfileName: scoringData?.name || 'Sahithyolsav Standard',
      },
    };
  }

  static async listFestivalsWithSummary(requesterIdToken: string): Promise<{
    festivals: FestivalConsoleRecord[];
    primaryFestival: FestivalConsoleRecord | null;
  }> {
    await AuthService.assertSuperAdmin(requesterIdToken);
    const db = getAdminDb();
    const includePrimaryRoot = isLegacyRootFestivalEnabled();
    const [festivals, primaryRoot] = await Promise.all([
      this.listFestivals(requesterIdToken),
      includePrimaryRoot ? this.getPrimaryRootFestival() : Promise.resolve(null),
    ]);

    if (!db) {
      return { festivals, primaryFestival: primaryRoot };
    }

    const [enrichedPrimary, enrichedFestivals] = await Promise.all([
      primaryRoot
        ? this.buildFestivalConsoleSummary(db, primaryRoot).then((summary) => ({
            ...primaryRoot,
            ...summary,
          }))
        : Promise.resolve(null),
      Promise.all(
        festivals.map(async (fest) => {
          const summary = await this.buildFestivalConsoleSummary(db, fest);
          return { ...fest, ...summary };
        })
      ),
    ]);

    return {
      festivals: enrichedFestivals,
      primaryFestival: enrichedPrimary,
    };
  }

  static async getFestivalDetailForConsole(
    superAdminIdToken: string,
    festivalId: string
  ): Promise<{ festival: FestivalConsoleRecord; staff: FestivalStaffMemberSummary[] }> {
    await AuthService.assertSuperAdmin(superAdminIdToken);
    const db = getAdminDb();
    if (!db) throw new Error('Database service unavailable.');

    const base = await this.getFestivalById(festivalId);
    if (!base) throw new Error('Festival not found.');

    const [summary, festUsers] = await Promise.all([
      this.buildFestivalConsoleSummary(db, base),
      this.getFestivalUsersForScope(db, base),
    ]);

    const staff: FestivalStaffMemberSummary[] = festUsers
      .filter(
        (u): u is FirestoreUser & { role: 'ADMIN' | 'TEAM_MANAGER' | 'GREEN_ROOM_STAFF' } =>
          u.role === 'ADMIN' || u.role === 'TEAM_MANAGER' || u.role === 'GREEN_ROOM_STAFF'
      )
      .map((u) => ({
        uid: u.id,
        email: u.email,
        displayName: u.displayName,
        role: u.role,
        teamId: u.teamId,
        teamName: (u as FirestoreUser & { teamName?: string }).teamName,
        status: u.status || 'ACTIVE',
        disabled: Boolean(u.disabled || u.status === 'DISABLED'),
        createdAt: u.createdAt,
      }))
      .sort((a, b) => a.role.localeCompare(b.role) || a.email.localeCompare(b.email));

    return {
      festival: { ...base, ...summary },
      staff,
    };
  }

  static async updateFestivalProfile(
    superAdminIdToken: string,
    festivalId: string,
    updates: {
      status?: 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
      name?: string;
      year?: string;
      institutionName?: string;
      timezone?: string;
      defaultLocale?: FestivalLocale;
      enabledLocales?: FestivalLocale[];
      themeBuilderEnabled?: boolean;
    }
  ): Promise<FestivalRecord> {
    const superAdmin = await AuthService.assertSuperAdmin(superAdminIdToken);
    const db = getAdminDb();
    if (!db) throw new Error('Database service unavailable.');

    const isPrimaryRoot = festivalId === LEGACY_ROOT_FESTIVAL_ID;
    const base = await this.getFestivalById(festivalId);
    if (!base) throw new Error('Festival not found.');

    if (isPrimaryRoot && updates.status && updates.status !== 'ACTIVE') {
      throw new Error('Primary root festival must remain ACTIVE.');
    }

    const now = new Date().toISOString();
    const nextName = updates.name !== undefined ? updates.name.trim() : base.name;
    const nextYear = updates.year !== undefined ? updates.year.trim() : base.year;
    if (!nextName || nextName.length < 2) {
      throw new Error('Festival name must be at least 2 characters.');
    }
    if (!/^\d{4}$/.test(nextYear)) {
      throw new Error('Festival year must be a 4-digit year.');
    }

    const nextTimezone = updates.timezone?.trim();
    if (nextTimezone && !isValidTimezone(nextTimezone)) {
      throw new Error('Invalid IANA timezone identifier.');
    }

    const nextDefaultLocale = updates.defaultLocale;
    if (nextDefaultLocale && !isValidFestivalLocale(nextDefaultLocale)) {
      throw new Error('Unsupported default festival language.');
    }

    const nextEnabledLocales = updates.enabledLocales
      ? updates.enabledLocales.filter((loc): loc is FestivalLocale => isValidFestivalLocale(loc))
      : undefined;
    if (nextEnabledLocales && nextDefaultLocale && !nextEnabledLocales.includes(nextDefaultLocale)) {
      nextEnabledLocales.unshift(nextDefaultLocale);
    }

    const scope = resolveFestivalScope(base);
    const batch = db.batch();

    const nextStatus = !isPrimaryRoot && updates.status ? updates.status : base.status;
    const nextThemeBuilderEnabled =
      updates.themeBuilderEnabled !== undefined
        ? Boolean(updates.themeBuilderEnabled)
        : Boolean(base.themeBuilderEnabled);
    if (!isPrimaryRoot) {
      const festPatch: Record<string, unknown> = {
        name: nextName,
        year: nextYear,
        status: nextStatus,
        ...(updates.themeBuilderEnabled !== undefined
          ? { themeBuilderEnabled: nextThemeBuilderEnabled }
          : {}),
        updatedAt: now,
      };
      batch.update(db.collection('festivals').doc(festivalId), festPatch);
    }

    if (updates.themeBuilderEnabled !== undefined) {
      batch.set(
        db.doc(getFestivalDocPath(scope, 'settings', 'superAdminControls')),
        {
          themeBuilderEnabled: nextThemeBuilderEnabled,
          updatedAt: now,
          updatedBy: superAdmin.uid,
        },
        { merge: true }
      );
    }

    const themePatch: Record<string, unknown> = {
      festivalName: nextName,
      year: nextYear,
      updatedAt: now,
    };
    const profilePatch: Record<string, unknown> = {
      festivalName: nextName,
      year: nextYear,
      updatedAt: now,
      updatedBy: superAdmin.uid,
    };

    if (updates.institutionName !== undefined) {
      const inst = updates.institutionName.trim().slice(0, 150) || nextName;
      themePatch.institutionName = inst;
      profilePatch.institutionName = inst;
    }
    if (nextTimezone) {
      themePatch.timezone = nextTimezone;
      profilePatch.timezone = nextTimezone;
    }
    if (nextDefaultLocale) {
      themePatch.defaultLocale = nextDefaultLocale;
      profilePatch.defaultLocale = nextDefaultLocale;
    }
    if (nextEnabledLocales && nextEnabledLocales.length > 0) {
      themePatch.enabledLocales = nextEnabledLocales;
      profilePatch.enabledLocales = nextEnabledLocales;
    }

    batch.set(db.doc(getFestivalDocPath(scope, 'settings', 'publicTheme')), themePatch, { merge: true });
    if (!isPrimaryRoot) {
      batch.set(db.doc(getFestivalDocPath(scope, 'settings', 'festivalProfile')), profilePatch, { merge: true });
    } else {
      const rootProfileRef = db.doc(getFestivalDocPath(scope, 'settings', 'festivalProfile'));
      const rootProfileSnap = await rootProfileRef.get().catch(() => null);
      if (rootProfileSnap?.exists) {
        batch.set(rootProfileRef, profilePatch, { merge: true });
      }
    }

    batch.set(db.collection('auditLogs').doc(), {
      action: 'UPDATE_FESTIVAL_PROFILE',
      actorId: superAdmin.uid,
      actorEmail: superAdmin.email,
      actorRole: superAdmin.role,
      targetCollection: 'festivals',
      targetDocId: festivalId,
      details: {
        name: nextName,
        year: nextYear,
        status: nextStatus,
        ...(updates.institutionName !== undefined ? { institutionName: updates.institutionName.trim() } : {}),
        ...(nextTimezone ? { timezone: nextTimezone } : {}),
        ...(nextDefaultLocale ? { defaultLocale: nextDefaultLocale } : {}),
        ...(updates.themeBuilderEnabled !== undefined
          ? { themeBuilderEnabled: nextThemeBuilderEnabled }
          : {}),
      },
      timestamp: now,
    });

    await batch.commit();
    this.invalidateFestivalSlugCache(base.slug);
    ThemeService.invalidatePublishedThemeCache(scope);

    return {
      ...base,
      name: nextName,
      year: nextYear,
      status: nextStatus,
      themeBuilderEnabled: nextThemeBuilderEnabled,
      updatedAt: now,
    };
  }

  static async manageFestivalAdmin(
    superAdminIdToken: string,
    festivalId: string,
    payload:
      | { action: 'CREATE_OR_REPLACE'; email: string; password: string; displayName?: string }
      | { action: 'TOGGLE_STATUS'; disabled: boolean }
      | { action: 'RESET_PASSWORD'; password: string }
  ): Promise<{ success: boolean; adminUid?: string; adminEmail?: string; disabled?: boolean }> {
    const superAdmin = await AuthService.assertSuperAdmin(superAdminIdToken);
    const auth = getAdminAuth();
    const db = getAdminDb();
    if (!auth || !db) throw new Error('Service Unavailable: Firebase Admin SDK is not initialized.');

    const base = await this.getFestivalById(festivalId);
    if (!base) throw new Error('Festival not found.');

    const isPrimaryRoot = Boolean(base.isLegacyRoot || festivalId === LEGACY_ROOT_FESTIVAL_ID);
    const scope = resolveFestivalScope(base);
    const now = new Date().toISOString();

    if (payload.action === 'CREATE_OR_REPLACE') {
      const email = payload.email.trim().toLowerCase();
      const password = payload.password;
      const displayName = (payload.displayName || `${base.name} Admin`).trim().slice(0, 80);

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new Error('Valid Festival Admin email address is required.');
      }
      if (!password || password.length < 8) {
        throw new Error('Festival Admin password must be at least 8 characters.');
      }

      const existingAuth = await auth.getUserByEmail(email).catch(() => null);
      if (existingAuth) {
        throw new Error(`Conflict Error: An account with email "${email}" already exists.`);
      }
      const existingUserDoc = await db.collection('users').where('email', '==', email).limit(1).get();
      if (!existingUserDoc.empty) {
        throw new Error(`Conflict Error: A user profile with email "${email}" already exists.`);
      }

      const created = await auth.createUser({ email, password, displayName });
      const newUid = created.uid;

      try {
        const claims: Record<string, unknown> = { role: 'ADMIN' };
        if (!isPrimaryRoot) {
          claims.festivalId = festivalId;
          claims.festivalSlug = base.slug;
        }
        await auth.setCustomUserClaims(newUid, claims);

        const userDoc: FirestoreUser = {
          id: newUid,
          email,
          displayName,
          role: 'ADMIN',
          isChiefAdmin: false,
          ...(isPrimaryRoot ? {} : { festivalId, festivalSlug: base.slug }),
          status: 'ACTIVE',
          disabled: false,
          createdAt: now,
          updatedAt: now,
        };

        const batch = db.batch();
        batch.set(db.collection('users').doc(newUid), userDoc);
        if (!isPrimaryRoot) {
          batch.set(db.doc(getFestivalDocPath(scope, 'users', newUid)), userDoc);
          batch.update(db.collection('festivals').doc(festivalId), {
            adminUid: newUid,
            adminEmail: email,
            updatedAt: now,
          });
        }

        // Disable previous admin if replacing one on an isolated festival or primary root
        const festUsers = await this.getFestivalUsersForScope(db, base);
        const previousAdminUid =
          base.adminUid || festUsers.find(u => u.role === 'ADMIN' && u.id !== newUid)?.id;
        if (previousAdminUid && previousAdminUid !== newUid) {
          await auth.updateUser(previousAdminUid, { disabled: true }).catch(() => {});
          await auth.revokeRefreshTokens(previousAdminUid).catch(() => {});
          batch.set(
            db.collection('users').doc(previousAdminUid),
            { disabled: true, status: 'DISABLED', updatedAt: now },
            { merge: true }
          );
          if (!isPrimaryRoot) {
            batch.set(
              db.doc(getFestivalDocPath(scope, 'users', previousAdminUid)),
              { disabled: true, status: 'DISABLED', updatedAt: now },
              { merge: true }
            );
          }
        }

        batch.set(db.collection('auditLogs').doc(), {
          action: 'PROVISION_OR_REPLACE_FEST_ADMIN',
          actorId: superAdmin.uid,
          actorEmail: superAdmin.email,
          actorRole: superAdmin.role,
          targetCollection: 'festivals',
          targetDocId: festivalId,
          details: { newAdminEmail: email, replacedUid: previousAdminUid || null },
          timestamp: now,
        });

        await batch.commit();
        return { success: true, adminUid: newUid, adminEmail: email, disabled: false };
      } catch (err) {
        await auth.deleteUser(newUid).catch(() => {});
        throw err;
      }
    }

    const festUsers = await this.getFestivalUsersForScope(db, base);
    const targetAdmin =
      (base.adminUid ? festUsers.find(u => u.id === base.adminUid) : undefined) ||
      festUsers.find(u => u.role === 'ADMIN' && !u.disabled && u.status !== 'DISABLED') ||
      festUsers.find(u => u.role === 'ADMIN');

    if (!targetAdmin) {
      throw new Error('No Festival Admin account is assigned to this festival yet.');
    }

    if (payload.action === 'TOGGLE_STATUS') {
      const disabled = Boolean(payload.disabled);
      await auth.updateUser(targetAdmin.id, { disabled });
      if (disabled) {
        await auth.revokeRefreshTokens(targetAdmin.id).catch(() => {});
      }

      const patch = {
        disabled,
        status: disabled ? ('DISABLED' as const) : ('ACTIVE' as const),
        updatedAt: now,
      };
      const batch = db.batch();
      batch.set(db.collection('users').doc(targetAdmin.id), patch, { merge: true });
      if (!isPrimaryRoot) {
        batch.set(db.doc(getFestivalDocPath(scope, 'users', targetAdmin.id)), patch, { merge: true });
      }
      batch.set(db.collection('auditLogs').doc(), {
        action: disabled ? 'SUSPEND_FEST_ADMIN' : 'ENABLE_FEST_ADMIN',
        actorId: superAdmin.uid,
        actorEmail: superAdmin.email,
        actorRole: superAdmin.role,
        targetCollection: 'festivals',
        targetDocId: festivalId,
        details: { adminUid: targetAdmin.id, adminEmail: targetAdmin.email, disabled },
        timestamp: now,
      });
      await batch.commit();
      return { success: true, adminUid: targetAdmin.id, adminEmail: targetAdmin.email, disabled };
    }

    if (payload.action === 'RESET_PASSWORD') {
      if (!payload.password || payload.password.length < 8) {
        throw new Error('New password must be at least 8 characters.');
      }
      await auth.updateUser(targetAdmin.id, { password: payload.password });
      await auth.revokeRefreshTokens(targetAdmin.id).catch(() => {});
      await db.collection('auditLogs').doc().set({
        action: 'RESET_FEST_ADMIN_PASSWORD',
        actorId: superAdmin.uid,
        actorEmail: superAdmin.email,
        actorRole: superAdmin.role,
        targetCollection: 'festivals',
        targetDocId: festivalId,
        details: { adminUid: targetAdmin.id, adminEmail: targetAdmin.email },
        timestamp: now,
      });
      return { success: true, adminUid: targetAdmin.id, adminEmail: targetAdmin.email };
    }

    throw new Error('Unsupported admin management action.');
  }

  private static async deleteCollectionDocs(
    db: FirebaseFirestore.Firestore,
    collectionPath: string
  ): Promise<void> {
    const colRef = db.collection(collectionPath);
    while (true) {
      const snap = await colRef.limit(400).get();
      if (snap.empty) break;
      const batch = db.batch();
      for (const docSnap of snap.docs) {
        batch.delete(docSnap.ref);
      }
      await batch.commit();
      if (snap.size < 400) break;
    }
  }

  static async deleteFestival(
    superAdminIdToken: string,
    festivalId: string,
    confirmSlug: string
  ): Promise<{ success: boolean; deletedFestivalId: string }> {
    const superAdmin = await AuthService.assertSuperAdmin(superAdminIdToken);
    const auth = getAdminAuth();
    const db = getAdminDb();
    if (!auth || !db) throw new Error('Service Unavailable: Firebase Admin SDK is not initialized.');

    if (!festivalId || festivalId === LEGACY_ROOT_FESTIVAL_ID) {
      throw new Error('Security Violation: Primary root festival cannot be deleted.');
    }

    const festRef = db.collection('festivals').doc(festivalId);
    const festSnap = await festRef.get();
    if (!festSnap.exists) {
      throw new Error('Festival not found.');
    }

    const festival = { ...(festSnap.data() as FestivalRecord), id: festSnap.id };
    if (festival.isLegacyRoot) {
      throw new Error('Security Violation: Primary root festival cannot be deleted.');
    }
    if (festival.status === 'ACTIVE') {
      throw new Error('Cannot delete an ACTIVE festival. Change status to DRAFT or ARCHIVED first.');
    }
    if (!confirmSlug || confirmSlug.trim().toLowerCase() !== festival.slug.toLowerCase()) {
      throw new Error(`Confirmation slug mismatch. Expected "${festival.slug}".`);
    }

    const scope = resolveFestivalScope(festival);

    // 1. Delete scoped auth users + root /users entries for this festival only
    const rootUsersSnap = await db.collection('users').where('festivalId', '==', festivalId).get();
    for (const uDoc of rootUsersSnap.docs) {
      const uData = uDoc.data() as Partial<FirestoreUser>;
      if (uData.role === 'SUPER_ADMIN') continue;
      await auth.deleteUser(uDoc.id).catch(() => {});
      await uDoc.ref.delete().catch(() => {});
    }

    // 2. Delete all scoped subcollections under festivals/{festivalId}/...
    for (const colName of FESTIVAL_COLLECTION_NAMES) {
      await this.deleteCollectionDocs(db, getFestivalCollectionPath(scope, colName));
    }

    // 3. Delete slug reservation and festival registry doc
    await db.collection('festivalSlugs').doc(festival.slug).delete().catch(() => {});
    await festRef.delete();
    this.invalidateFestivalSlugCache(festival.slug);
    ThemeService.invalidatePublishedThemeCache(scope);

    await db.collection('auditLogs').doc().set({
      action: 'DELETE_FESTIVAL',
      actorId: superAdmin.uid,
      actorEmail: superAdmin.email,
      actorRole: superAdmin.role,
      targetCollection: 'festivals',
      targetDocId: festivalId,
      details: { slug: festival.slug, name: festival.name, year: festival.year },
      timestamp: new Date().toISOString(),
    });

    return { success: true, deletedFestivalId: festivalId };
  }

  static async listAuditLogs(
    superAdminIdToken: string,
    limitCount: number = 50
  ): Promise<AuditLogEntry[]> {
    await AuthService.assertSuperAdmin(superAdminIdToken);
    const db = getAdminDb();
    if (!db) return [];

    const safeLimit = Math.max(1, Math.min(200, Math.floor(limitCount)));
    const snap = await db
      .collection('auditLogs')
      .orderBy('timestamp', 'desc')
      .limit(safeLimit)
      .get()
      .catch(async () => db.collection('auditLogs').limit(safeLimit).get());

    return snap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as Omit<AuditLogEntry, 'id'>),
      }))
      .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));
  }
}
