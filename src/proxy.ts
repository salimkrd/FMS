import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getAdminDb } from './lib/firebase/admin';
import { isLegacyRootFestivalEnabled } from './lib/firebase/festivalScope';

const LEGACY_PRODUCTION_PROJECT_ID = 'inspirath-d6778';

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

export async function proxy(request: NextRequest) {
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

    const lock = await db.doc('settings/bootstrapLock').get();
    if (lock.exists && lock.get('maintenanceMode') === true) {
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
    '/api/:path*',
    '/public',
    '/public/:path*',
    '/gallery',
    '/gallery/:path*',
    '/admin',
    '/admin/:path*',
    '/team',
    '/team/:path*',
    '/judge',
    '/judge/:path*',
    '/participant',
    '/participant/:path*',
    '/management',
    '/management/:path*',
    '/x/:path*',
  ]
};
