import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { isLegacyRootFestivalEnabled } from './lib/firebase/festivalScope';
import { CANONICAL_ORIGIN } from './lib/seo';
import { TtlCache } from './lib/cache/ttlCache';

const LEGACY_PRODUCTION_PROJECT_ID = 'inspirath-d6778';
const MAINTENANCE_LOCK_CACHE_TTL_MS = 20_000;
const maintenanceLockCache = new TtlCache<boolean>(8);

const LEGACY_ROOT_PAGE_PREFIXES = [
  '/public',
  '/gallery',
  '/admin',
  '/team',
  '/judge',
  '/participant',
  '/management',
  '/x',
] as const;

function isLegacyRootPagePath(pathname: string): boolean {
  return LEGACY_ROOT_PAGE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function resolveCanonicalRedirectUrl(request: NextRequest): URL | null {
  const forwardedHost = (request.headers.get('x-forwarded-host') || '')
    .split(',')[0]
    ?.trim()
    .toLowerCase();
  const hostHeader = (request.headers.get('host') || '')
    .split(',')[0]
    ?.trim()
    .toLowerCase();
  const effectiveHost = forwardedHost || hostHeader || request.nextUrl.host.toLowerCase();
  const hostname = effectiveHost.split(':')[0] || '';

  const forwardedProto = (request.headers.get('x-forwarded-proto') || '')
    .split(',')[0]
    ?.trim()
    .toLowerCase();
  const effectiveProto =
    forwardedProto || request.nextUrl.protocol.replace(/:$/, '').toLowerCase();

  if (
    hostname === 'festio.site' ||
    (hostname === 'www.festio.site' && effectiveProto === 'http')
  ) {
    return new URL(`${request.nextUrl.pathname}${request.nextUrl.search}`, CANONICAL_ORIGIN);
  }

  return null;
}

export async function proxy(request: NextRequest) {
  const canonicalRedirect = resolveCanonicalRedirectUrl(request);
  if (canonicalRedirect) {
    return NextResponse.redirect(canonicalRedirect, 308);
  }

  const { pathname } = request.nextUrl;

  if (!isLegacyRootFestivalEnabled() && isLegacyRootPagePath(pathname)) {
    return NextResponse.rewrite(new URL('/__legacy-disabled/404', request.url), {
      status: 404,
      headers: { 'Cache-Control': 'no-store, max-age=0' },
    });
  }

  if (!pathname.startsWith('/api/')) {
    return NextResponse.next();
  }

  const configuredProject =
    process.env.FIREBASE_ADMIN_PROJECT_ID ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

  const isMaintenanceGuardEnabled =
    configuredProject === LEGACY_PRODUCTION_PROJECT_ID ||
    process.env.FEST_MAINTENANCE_GUARD_ENABLED === 'true';

  // Do not interfere with demo/staging preview deployments unless explicitly enabled.
  if (!isMaintenanceGuardEnabled) {
    return NextResponse.next();
  }

  try {
    const { getAdminDb } = await import('./lib/firebase/admin');
    const db = getAdminDb();
    if (!db) {
      return NextResponse.json(
        { error: 'Maintenance status could not be verified.' },
        {
          status: 503,
          headers: {
            'Cache-Control': 'no-store, max-age=0',
            'Retry-After': '60',
            'X-Fest-Maintenance': 'unavailable'
          }
        }
      );
    }

    const maintenanceEnabled = await maintenanceLockCache.getOrLoad(
      configuredProject || 'default',
      async () => {
        const lock = await db.doc('settings/bootstrapLock').get();
        return Boolean(lock.exists && lock.get('maintenanceMode') === true);
      },
      MAINTENANCE_LOCK_CACHE_TTL_MS
    );

    if (maintenanceEnabled) {
      const errorMessage = configuredProject === LEGACY_PRODUCTION_PROJECT_ID
        ? 'INSPIRATH is temporarily unavailable for a controlled festival reset.'
        : 'Festival platform is temporarily unavailable for scheduled maintenance.';
      return NextResponse.json(
        { error: errorMessage },
        {
          status: 503,
          headers: {
            'Cache-Control': 'no-store, max-age=0',
            'Retry-After': '300',
            'X-Fest-Maintenance': 'enabled'
          }
        }
      );
    }

    return NextResponse.next();
  } catch (error) {
    console.error('[Maintenance guard] Could not read bootstrap lock:', error);
    return NextResponse.json(
      { error: 'Maintenance status could not be verified.' },
      {
        status: 503,
        headers: {
          'Cache-Control': 'no-store, max-age=0',
          'Retry-After': '60',
          'X-Fest-Maintenance': 'unavailable'
        }
      }
    );
  }
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image).*)',
  ],
};
