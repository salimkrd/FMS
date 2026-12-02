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
import { LEGACY_ROOT_FESTIVAL_ID, getFestivalDocPath, resolveFestivalScope } from '@/lib/firebase/festivalScope';
import { AuthService } from '@/services/authService';
import type { FestivalLocale, FestivalRecord, PublicThemeSettings } from '@/types/fest';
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

export class FestivalService {
  static async listFestivals(requesterIdToken?: string): Promise<FestivalRecord[]> {
    await syncWorkloadIdentityToken().catch(() => {});
    const db = getAdminDb();
    if (!db) return [];

    if (requesterIdToken) {
      await AuthService.assertSuperAdmin(requesterIdToken);
    }

    const snap = await db.collection('festivals').get();
    const list = snap.docs.map(doc => ({ ...(doc.data() as FestivalRecord), id: doc.id }));
    return list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }

  static async getFestivalBySlug(slug: string): Promise<FestivalRecord | null> {
    await syncWorkloadIdentityToken().catch(() => {});
    const db = getAdminDb();
    if (!db) return null;

    const cleanSlug = slug.trim().toLowerCase();
    if (!cleanSlug) return null;

    const slugDoc = await db.collection('festivalSlugs').doc(cleanSlug).get();
    if (!slugDoc.exists) return null;

    const festivalId = String(slugDoc.data()?.festivalId || '');
    if (!festivalId) return null;

    const festDoc = await db.collection('festivals').doc(festivalId).get();
    if (!festDoc.exists) return null;

    return { ...(festDoc.data() as FestivalRecord), id: festDoc.id };
  }

  static async getPrimaryRootFestival(): Promise<FestivalRecord> {
    await syncWorkloadIdentityToken().catch(() => {});
    const db = getAdminDb();
    let name = 'Sahithyolsav 2025';
    let year = '2025';
    let updatedAt = new Date().toISOString();
    let adminEmail: string | undefined;

    if (db) {
      const [themeSnap, adminsSnap] = await Promise.all([
        db.doc('settings/publicTheme').get().catch(() => null),
        db.collection('users').where('role', '==', 'ADMIN').get().catch(() => null),
      ]);

      if (themeSnap?.exists) {
        const themeData = themeSnap.data() as Partial<PublicThemeSettings> & { updatedAt?: string };
        if (themeData.festivalName?.trim()) name = themeData.festivalName.trim();
        if (themeData.year?.trim()) year = themeData.year.trim();
        if (themeData.updatedAt) updatedAt = themeData.updatedAt;
      }

      if (adminsSnap) {
        const rootAdmin = adminsSnap.docs.find(d => {
          const u = d.data() as Partial<FirestoreUser>;
          return !u.festivalId || u.festivalId === LEGACY_ROOT_FESTIVAL_ID;
        });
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
      ...(adminEmail ? { adminEmail } : {}),
      createdAt: updatedAt,
      updatedAt,
    };
  }

  static async getFestivalById(festivalId: string): Promise<FestivalRecord | null> {
    await syncWorkloadIdentityToken().catch(() => {});
    const db = getAdminDb();
    if (!db) return festivalId === LEGACY_ROOT_FESTIVAL_ID ? this.getPrimaryRootFestival() : null;

    const festDoc = await db.collection('festivals').doc(festivalId).get();
    if (!festDoc.exists) {
      if (festivalId === LEGACY_ROOT_FESTIVAL_ID) {
        return this.getPrimaryRootFestival();
      }
      return null;
    }
    return { ...(festDoc.data() as FestivalRecord), id: festDoc.id };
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
        festivalName: name,
        institutionName,
        tagline: `${name} Official Portal`,
        year,
        timezone,
        primaryColor: '#2563EB',
        secondaryColor: '#0F172A',
        accentColor: '#D97706',
        headingFont: 'Montserrat',
        bodyFont: 'Montserrat',
        fontFamily: 'Montserrat',
        backgroundStyle: 'clean-white',
        cardStyle: 'elevated',
        heroBannerText: `Welcome to ${name}`,
        showHouseChampionshipLeaderboard: true,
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

    const festRef = db.collection('festivals').doc(festivalId);
    const snap = await festRef.get();
    if (!snap.exists) throw new Error('Festival not found.');

    const updatedAt = new Date().toISOString();
    await festRef.update({ status, updatedAt });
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
}
