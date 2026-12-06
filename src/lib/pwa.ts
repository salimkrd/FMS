import { FESTIO_BRAND } from '@/lib/brand';

export const FESTIO_PWA_MANIFEST_CONFIG = {
  name: `${FESTIO_BRAND.name} — ${FESTIO_BRAND.productName}`,
  shortName: FESTIO_BRAND.name,
  description: FESTIO_BRAND.metaDescription,
  startUrl: '/',
  scope: '/',
  display: 'standalone' as const,
  backgroundColor: FESTIO_BRAND.colors.surface,
  themeColor: FESTIO_BRAND.colors.primaryBlue,
  icons: {
    icon192: '/icons/icon-192x192.png',
    icon512: '/icons/icon-512x512.png',
    iconMaskable512: '/icons/icon-maskable-512x512.png',
  },
} as const;

export const PWA_DISMISS_STORAGE_KEY = 'festio_pwa_install_dismissed_at';
export const PWA_DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
export const SW_UPDATE_CHECK_INTERVAL_MS = 10 * 60 * 1000;

export function isStandaloneDisplayMode(win?: Window | null): boolean {
  if (!win) return false;
  try {
    const mediaStandalone =
      typeof win.matchMedia === 'function' &&
      win.matchMedia('(display-mode: standalone)').matches;
    const iosStandalone = Boolean(
      (win.navigator as Navigator & { standalone?: boolean })?.standalone
    );
    return mediaStandalone || iosStandalone;
  } catch {
    return false;
  }
}

/**
 * Detects Safari on iPhone, iPad, or iPod (including iPadOS desktop-class UA)
 * while excluding third-party iOS browsers that do not expose Safari's Share -> Add to Home Screen flow identically.
 */
export function isIosSafariBrowser(
  userAgent: string,
  maxTouchPoints = 0,
  platform = ''
): boolean {
  if (!userAgent) return false;
  const isIosDevice =
    /iPhone|iPad|iPod/i.test(userAgent) ||
    (platform === 'MacIntel' && maxTouchPoints > 1);
  if (!isIosDevice) return false;

  const isSafariEngine = /Safari/i.test(userAgent) && /AppleWebKit/i.test(userAgent);
  const isThirdPartyIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(userAgent);
  return isSafariEngine && !isThirdPartyIosBrowser;
}

const EXCLUDED_INSTALL_SEGMENTS = [
  '/admin',
  '/team',
  '/judge/marking',
  '/judge/confirmation',
  '/participant',
  '/super-admin',
  '/management',
  '/x',
  '/offline',
] as const;

/**
 * Keeps the non-intrusive install pill restricted to landing, login, and public
 * festival entry pages so live admin, team, judge, and participant workspaces stay uncluttered.
 */
export function shouldShowInstallPromptForPath(pathname: string): boolean {
  if (!pathname) return false;
  if (pathname === '/' || pathname === '/login') return true;
  if (pathname === '/offline') return false;

  const normalized = pathname.toLowerCase();
  for (const segment of EXCLUDED_INSTALL_SEGMENTS) {
    if (
      normalized === segment ||
      normalized.startsWith(`${segment}/`) ||
      normalized.includes(segment)
    ) {
      return false;
    }
  }

  return true;
}

export function shouldRegisterServiceWorker(
  nodeEnv: string | undefined,
  enableDevOverride: string | undefined
): boolean {
  return nodeEnv === 'production' || enableDevOverride === 'true';
}
