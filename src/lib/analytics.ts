/**
 * Lightweight, privacy-safe Google Analytics 4 conversion event helper.
 * Reuses the single gtag instance configured in RootLayout without adding
 * duplicate scripts or storing/transmitting personal information.
 */

export type FestioConversionEvent =
  | 'contact_click'
  | 'whatsapp_click'
  | 'login_click'
  | 'generate_lead';

export interface ConversionEventOptions {
  /** Non-PII UI placement identifier (e.g. "header", "hero", "footer", "floating"). */
  location?: string;
  /** Optional delivery channel label for confirmed leads (never a user address/handle). */
  method?: 'enquiry_endpoint';
  /** Optional unique key for a single confirmed conversion to guarantee one-time dispatch. */
  dedupeKey?: string;
}

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

const CLICK_DEDUPE_WINDOW_MS = 800;
const LEAD_DEDUPE_WINDOW_MS = 60_000;

const recentDispatches = new Map<string, number>();

function isTrackingPermitted(): boolean {
  if (typeof window === 'undefined') return false;

  try {
    const nav = typeof navigator !== 'undefined'
      ? (navigator as Navigator & { globalPrivacyControl?: boolean })
      : undefined;
    if (nav?.globalPrivacyControl === true) {
      return false;
    }
  } catch {
    // Ignore restricted navigator environments
  }

  return typeof window.gtag === 'function';
}

function sanitizeToken(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return cleaned || fallback;
}

/**
 * Dispatches a privacy-safe GA4 conversion event using the existing `window.gtag` function.
 * Never throws or blocks UI interactions if GA4 is unconfigured or blocked.
 */
export function trackConversionEvent(
  eventName: FestioConversionEvent,
  options: ConversionEventOptions = {}
): boolean {
  try {
    if (!isTrackingPermitted()) {
      return false;
    }

    const location = sanitizeToken(options.location, 'unknown');
    const dedupeWindow =
      eventName === 'generate_lead' ? LEAD_DEDUPE_WINDOW_MS : CLICK_DEDUPE_WINDOW_MS;
    const key = options.dedupeKey
      ? `${eventName}:${options.dedupeKey}`
      : `${eventName}:${location}`;

    const now = Date.now();
    const lastFired = recentDispatches.get(key);
    if (typeof lastFired === 'number' && now - lastFired < dedupeWindow) {
      return false;
    }

    recentDispatches.set(key, now);

    // Strictly allowlist non-PII parameters only.
    const params: Record<string, string> = {
      event_category: eventName === 'generate_lead' ? 'lead' : 'navigation',
      cta_location: location,
      page_path: window.location?.pathname || '/',
    };

    if (eventName === 'generate_lead' && options.method) {
      params.method = options.method;
    }

    window.gtag?.('event', eventName, params);
    return true;
  } catch {
    return false;
  }
}

export function trackContactClick(location: string): boolean {
  return trackConversionEvent('contact_click', { location });
}

export function trackWhatsAppClick(location: string): boolean {
  return trackConversionEvent('whatsapp_click', { location });
}

export function trackLoginClick(location: string): boolean {
  return trackConversionEvent('login_click', { location });
}

export function trackGenerateLead(location: string, dedupeKey?: string): boolean {
  return trackConversionEvent('generate_lead', {
    location,
    method: 'enquiry_endpoint',
    dedupeKey,
  });
}

/**
 * Clears in-memory deduplication state. Intended for test isolation only.
 */
export function resetAnalyticsDedupeState(): void {
  recentDispatches.clear();
}
