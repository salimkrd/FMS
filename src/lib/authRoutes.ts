/**
 * Canonical configuration for staff authentication routes.
 * Unified staff authentication replaces legacy /admin/login, /team/login, and /management routes.
 */

export const SUPER_ADMIN_ROUTE = '/super-admin';
export const UNIFIED_LOGIN_ROUTE = '/login';

export const RETIRED_STAFF_LOGIN_ROUTES = [
  '/admin/login',
  '/team/login',
  '/management',
] as const;

export interface LoginQueryParams {
  email?: string | null;
  onboarding?: string | null;
  error?: string | null;
  redirect?: string | null;
  [key: string]: string | null | undefined;
}

function appendLoginQuery(base: string, params?: LoginQueryParams): string {
  if (!params) return base;
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.set(key, value);
    }
  }
  const query = searchParams.toString();
  return query ? `${base}?${query}` : base;
}

export function buildUnifiedLoginUrl(params?: LoginQueryParams): string {
  return appendLoginQuery(UNIFIED_LOGIN_ROUTE, params);
}

export function buildFestivalLoginUrl(slug: string, params?: LoginQueryParams): string {
  return appendLoginQuery(`/${encodeURIComponent(slug)}/login`, params);
}

/**
 * Resolves the canonical login URL for a festival scope (`/{slug}/login`),
 * falling back to `/login` when outside a scoped client festival.
 */
export function resolveFestivalLoginUrl(
  scope?: { isLegacyRoot?: boolean; slug?: string | null } | null,
  params?: LoginQueryParams
): string {
  if (scope && !scope.isLegacyRoot && scope.slug) {
    return buildFestivalLoginUrl(scope.slug, params);
  }
  return buildUnifiedLoginUrl(params);
}
