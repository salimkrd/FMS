import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { isLegacyRootFestivalEnabled, LEGACY_ROOT_FESTIVAL_ID } from '@/lib/firebase/festivalScope';
import { resolveApiFestivalScope } from '@/lib/firebase/festivalApiScope';
import { FestivalService } from '@/services/festivalService';
import { proxy } from '@/proxy';

describe('Production Legacy Root Festival Guard (Local-Only Testing Policy)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('enables legacy root in local development/test/emulator and disables it in live production', () => {
    vi.stubEnv('DISABLE_LEGACY_ROOT_FESTIVAL', '');
    vi.stubEnv('ALLOW_LEGACY_ROOT_FESTIVAL', '');
    vi.stubEnv('NEXT_PUBLIC_ALLOW_LEGACY_ROOT_FESTIVAL', '');
    vi.stubEnv('FIRESTORE_EMULATOR_HOST', '');
    vi.stubEnv('NODE_ENV', 'development');
    expect(isLegacyRootFestivalEnabled()).toBe(true);

    vi.stubEnv('NODE_ENV', 'production');
    expect(isLegacyRootFestivalEnabled()).toBe(false);

    vi.stubEnv('ALLOW_LEGACY_ROOT_FESTIVAL', 'true');
    expect(isLegacyRootFestivalEnabled()).toBe(true);

    vi.stubEnv('DISABLE_LEGACY_ROOT_FESTIVAL', 'true');
    expect(isLegacyRootFestivalEnabled()).toBe(false);
  });

  it('blocks legacy root API scope in production while allowing newly created festivals', () => {
    vi.stubEnv('DISABLE_LEGACY_ROOT_FESTIVAL', 'true');

    const reqNoHeader = new NextRequest('https://festio.app/api/admin/teams');
    const reqDefaultHeader = new NextRequest('https://festio.app/api/admin/teams', {
      headers: { 'x-festival-id': LEGACY_ROOT_FESTIVAL_ID },
    });
    const reqCreatedFest = new NextRequest('https://festio.app/api/admin/teams', {
      headers: { 'x-festival-id': 'fest-kalolsavam-2026' },
    });

    expect(() => resolveApiFestivalScope(reqNoHeader)).toThrow(/Not Found/i);
    expect(() => resolveApiFestivalScope(reqDefaultHeader)).toThrow(/Not Found/i);

    const legacyAdmin = { role: 'ADMIN' as const, festivalId: undefined, festivalSlug: undefined };
    expect(() => resolveApiFestivalScope(reqNoHeader, legacyAdmin)).toThrow(/Not Found/i);

    const scopedAdmin = {
      role: 'ADMIN' as const,
      festivalId: 'fest-kalolsavam-2026',
      festivalSlug: 'kalolsavam-2026',
    };
    expect(resolveApiFestivalScope(reqNoHeader, scopedAdmin)).toEqual({
      festivalId: 'fest-kalolsavam-2026',
      slug: 'kalolsavam-2026',
      isLegacyRoot: false,
    });
    expect(resolveApiFestivalScope(reqCreatedFest, { role: 'SUPER_ADMIN' })).toEqual({
      festivalId: 'fest-kalolsavam-2026',
      isLegacyRoot: false,
    });
  });

  it('returns 404 in proxy for all legacy root portals in production while preserving /, /login, /super-admin, and /{slug} portals', async () => {
    vi.stubEnv('DISABLE_LEGACY_ROOT_FESTIVAL', 'true');

    const blockedPaths = [
      '/public',
      '/public/championship',
      '/gallery',
      '/admin',
      '/admin/green-room',
      '/team',
      '/team/registration',
      '/judge/login',
      '/judge/marking',
      '/participant',
      '/participant/login',
      '/management',
    ];

    for (const path of blockedPaths) {
      const res = await proxy(new NextRequest(`https://festio.app${path}`));
      expect(res.status).toBe(404);
    }

    const allowedPaths = [
      '/',
      '/login',
      '/super-admin',
      '/kalolsavam-2026',
      '/kalolsavam-2026/login',
      '/kalolsavam-2026/admin',
      '/kalolsavam-2026/team',
      '/kalolsavam-2026/judge/login',
      '/kalolsavam-2026/participant',
    ];

    for (const path of allowedPaths) {
      const res = await proxy(new NextRequest(`https://festio.app${path}`));
      expect(res.status).not.toBe(404);
    }
  });

  it('hides default primary root festival lookup in FestivalService when disabled', async () => {
    vi.stubEnv('DISABLE_LEGACY_ROOT_FESTIVAL', 'true');
    const primary = await FestivalService.getFestivalById(LEGACY_ROOT_FESTIVAL_ID);
    expect(primary).toBeNull();
  });
});
