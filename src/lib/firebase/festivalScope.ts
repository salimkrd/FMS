/**
 * Festival Data & Route Scope Resolver.
 *
 * Keeps existing INSPIRATH root-level Firestore collections and Storage paths
 * untouched as the legacy default festival (`isLegacyRoot: true`), while isolating
 * newly added festivals under `/festivals/{festivalId}/...` and `festivals/{festivalId}/...`.
 */

import type { FestivalRecord } from '@/types/fest';

export const LEGACY_ROOT_FESTIVAL_ID = 'default';

export const LEGACY_ROOT_DISABLED_MESSAGE =
  'Primary root festival is reserved for local testing only and is disabled in production.';

/**
 * Legacy root festival (`default` -> `/public`, `/admin`, `/team`, `/judge`, `/participant`)
 * is enabled ONLY for local development/testing (`NODE_ENV !== 'production'`, local emulator,
 * or explicit `ALLOW_LEGACY_ROOT_FESTIVAL=true`). In live production builds, only newly
 * created festivals under `/{slug}` are exposed.
 */
export function isLegacyRootFestivalEnabled(): boolean {
  const rawDisable =
    process.env.DISABLE_LEGACY_ROOT_FESTIVAL ||
    process.env.NEXT_PUBLIC_DISABLE_LEGACY_ROOT_FESTIVAL;
  if (rawDisable === 'true') return false;

  const rawAllow =
    process.env.ALLOW_LEGACY_ROOT_FESTIVAL ||
    process.env.NEXT_PUBLIC_ALLOW_LEGACY_ROOT_FESTIVAL;
  if (rawAllow === 'true') return true;

  if (Boolean(process.env.FIRESTORE_EMULATOR_HOST?.trim())) return true;
  return process.env.NODE_ENV !== 'production';
}

export const FESTIVAL_COLLECTION_NAMES = [
  'users',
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
  'competitionMarkingLocks',
  'results',
  'pointsLedger',
  'leaderboard',
  'scoringProfiles',
  'settings',
  'privateSettings',
  'auditLogs',
  'systemCounters',
  'participantLoginAttempts',
  'galleryImages',
  'resultPosters',
  'resultPosterDrafts',
] as const;

export type FestivalCollectionName = (typeof FESTIVAL_COLLECTION_NAMES)[number];

export interface FestivalScopeTarget {
  festivalId: string;
  slug?: string;
  isLegacyRoot: boolean;
}

export function isValidFestivalId(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(trimmed);
}

export function assertValidFestivalId(festivalId: string): string {
  if (!isValidFestivalId(festivalId)) {
    throw new Error(`Security Violation: Invalid festivalId "${String(festivalId)}".`);
  }
  return festivalId.trim();
}

export function resolveFestivalScope(
  festival?: (Pick<FestivalRecord, 'id' | 'isLegacyRoot'> & { slug?: string }) | null
): FestivalScopeTarget {
  if (!festival || festival.isLegacyRoot || festival.id === LEGACY_ROOT_FESTIVAL_ID) {
    return {
      festivalId: festival?.id || LEGACY_ROOT_FESTIVAL_ID,
      slug: festival?.slug,
      isLegacyRoot: true,
    };
  }

  return {
    festivalId: assertValidFestivalId(festival.id),
    slug: festival.slug,
    isLegacyRoot: false,
  };
}

/**
 * Returns the Firestore collection path for a given festival scope.
 * Legacy root festival maps directly to root collections (e.g. `teams`),
 * while isolated festivals map to `festivals/{festivalId}/teams`.
 */
export function getFestivalCollectionPath(
  scope: FestivalScopeTarget,
  collectionName: FestivalCollectionName
): string {
  if (scope.isLegacyRoot) {
    return collectionName;
  }
  const id = assertValidFestivalId(scope.festivalId);
  return `festivals/${id}/${collectionName}`;
}

/**
 * Returns a Firestore document path inside the given festival scope.
 */
export function getFestivalDocPath(
  scope: FestivalScopeTarget,
  collectionName: FestivalCollectionName,
  docId: string
): string {
  const cleanDocId = docId.trim();
  if (!cleanDocId || cleanDocId.includes('/')) {
    throw new Error(`Invalid document ID "${docId}" for collection "${collectionName}".`);
  }
  return `${getFestivalCollectionPath(scope, collectionName)}/${cleanDocId}`;
}

/**
 * Returns a Firebase Storage object path scoped to the festival.
 * Legacy root keeps `branding/...`, `participants/...`, `posters/...`, `gallery/...`, `exports/...`.
 * Isolated festivals store under `festivals/{festivalId}/...`.
 */
export function getFestivalStoragePath(
  scope: FestivalScopeTarget,
  relativePath: string
): string {
  const normalized = relativePath.replace(/^\/+/, '');
  if (!normalized || normalized.includes('..') || normalized.startsWith('festivals/')) {
    throw new Error(`Invalid storage relative path "${relativePath}".`);
  }
  if (scope.isLegacyRoot) {
    return normalized;
  }
  const id = assertValidFestivalId(scope.festivalId);
  return `festivals/${id}/${normalized}`;
}

/**
 * Builds public and portal URLs for a festival.
 * Legacy root keeps `/` and `/admin` / `/team` canonical URLs;
 * multi-client festivals live directly at `/{slug}` on the domain.
 */
export function buildFestivalPortalUrls(scope: FestivalScopeTarget): {
  publicHome: string;
  publicCompetition: string;
  publicChampionship: string;
  publicDirectory: string;
  publicSchedule: string;
  publicPosters: string;
  publicGallery: string;
  login: string;
  adminDashboard: string;
  teamPortal: string;
  teamActivate: string;
  greenRoomPortal: string;
  judgeLogin: string;
  judgeMarking: string;
  judgeConfirmation: string;
  participantLogin: string;
  participantPortal: string;
} {
  if (scope.isLegacyRoot || !scope.slug) {
    return {
      publicHome: '/',
      publicCompetition: '/public/competition',
      publicChampionship: '/public/championship',
      publicDirectory: '/public/directory',
      publicSchedule: '/public/schedule',
      publicPosters: '/public/posters',
      publicGallery: '/gallery',
      login: '/login',
      adminDashboard: '/admin',
      teamPortal: '/team',
      teamActivate: '/team/activate',
      greenRoomPortal: '/admin/green-room',
      judgeLogin: '/judge/login',
      judgeMarking: '/judge/marking',
      judgeConfirmation: '/judge/confirmation',
      participantLogin: '/participant/login',
      participantPortal: '/participant',
    };
  }

  const prefix = `/${encodeURIComponent(scope.slug)}`;
  return {
    publicHome: prefix,
    publicCompetition: `${prefix}/competition`,
    publicChampionship: `${prefix}/championship`,
    publicDirectory: `${prefix}/directory`,
    publicSchedule: `${prefix}/schedule`,
    publicPosters: `${prefix}/posters`,
    publicGallery: `${prefix}/gallery`,
    login: `${prefix}/login`,
    adminDashboard: `${prefix}/admin`,
    teamPortal: `${prefix}/team`,
    teamActivate: `${prefix}/team/activate`,
    greenRoomPortal: `${prefix}/admin/green-room`,
    judgeLogin: `${prefix}/judge/login`,
    judgeMarking: `${prefix}/judge/marking`,
    judgeConfirmation: `${prefix}/judge/confirmation`,
    participantLogin: `${prefix}/participant/login`,
    participantPortal: `${prefix}/participant`,
  };
}
