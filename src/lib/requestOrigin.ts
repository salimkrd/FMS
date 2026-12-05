import type { NextRequest } from 'next/server';

const WILDCARD_HOSTNAMES = new Set(['0.0.0.0', '::', '[::]']);
const SAFE_HOST_PATTERN =
  /^[a-zA-Z0-9.-]+(?::\d{1,5})?$|^\[[0-9a-fA-F:]+\](?::\d{1,5})?$/;

function firstHeaderToken(value: string | null): string {
  if (!value) return '';
  return value.split(',')[0]?.trim() || '';
}

function parseSafeOrigin(raw: string): string | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (WILDCARD_HOSTNAMES.has(parsed.hostname)) {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

function buildOriginFromHost(proto: string, host: string): string | null {
  const cleanHost = firstHeaderToken(host);
  const cleanProto = firstHeaderToken(proto).replace(/:$/, '').toLowerCase();
  if (!cleanHost || !SAFE_HOST_PATTERN.test(cleanHost)) return null;
  if (cleanProto !== 'http' && cleanProto !== 'https') return null;
  return parseSafeOrigin(`${cleanProto}://${cleanHost}`);
}

/**
 * Resolves valid external origins for the incoming Next.js request.
 * Handles dev servers bound to 0.0.0.0 as well as reverse proxies where
 * `req.nextUrl.origin` reflects the internal bind address instead of `Host`.
 */
export function getAllowedRequestOrigins(req: NextRequest): Set<string> {
  const origins = new Set<string>();

  const nextOrigin = req.nextUrl?.origin ? parseSafeOrigin(req.nextUrl.origin) : null;
  if (nextOrigin) {
    origins.add(nextOrigin);
  }

  const configuredUrl = (process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL)?.trim();
  if (configuredUrl) {
    const configuredOrigin = parseSafeOrigin(configuredUrl);
    if (configuredOrigin) {
      origins.add(configuredOrigin);
    }
  }

  const forwardedProto = firstHeaderToken(req.headers.get('x-forwarded-proto')).toLowerCase();
  const nextProto = req.nextUrl?.protocol?.replace(/:$/, '').toLowerCase() || 'http';
  const effectiveProto =
    forwardedProto === 'http' || forwardedProto === 'https' ? forwardedProto : nextProto;

  const hostOrigin = buildOriginFromHost(effectiveProto, req.headers.get('host') || '');
  if (hostOrigin) {
    origins.add(hostOrigin);
  }

  const forwardedHostOrigin = buildOriginFromHost(
    effectiveProto,
    req.headers.get('x-forwarded-host') || ''
  );
  if (forwardedHostOrigin) {
    origins.add(forwardedHostOrigin);
  }

  return origins;
}

/**
 * Resolves the best external origin URL for generating self-referential URLs.
 */
export function resolveRequestOrigin(req: NextRequest): string | null {
  const forwardedProto = firstHeaderToken(req.headers.get('x-forwarded-proto')).toLowerCase();
  const nextProto = req.nextUrl?.protocol?.replace(/:$/, '').toLowerCase() || 'http';
  const effectiveProto =
    forwardedProto === 'http' || forwardedProto === 'https' ? forwardedProto : nextProto;

  const forwardedHostOrigin = buildOriginFromHost(
    effectiveProto,
    req.headers.get('x-forwarded-host') || ''
  );
  if (forwardedHostOrigin) return forwardedHostOrigin;

  const hostOrigin = buildOriginFromHost(effectiveProto, req.headers.get('host') || '');
  if (hostOrigin) return hostOrigin;

  const configuredUrl = (process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL)?.trim();
  if (configuredUrl) {
    const configuredOrigin = parseSafeOrigin(configuredUrl);
    if (configuredOrigin) return configuredOrigin;
  }

  return req.nextUrl?.origin ? parseSafeOrigin(req.nextUrl.origin) : null;
}

/**
 * Returns true if the request carries no `Origin` header or its normalized
 * `Origin` matches an allowed origin for the current request/host.
 */
export function isAllowedSameOrigin(req: NextRequest): boolean {
  const originHeader = req.headers.get('origin');
  if (!originHeader) return true;

  const parsedOrigin = parseSafeOrigin(originHeader);
  if (!parsedOrigin) return false;

  const allowedOrigins = getAllowedRequestOrigins(req);
  return allowedOrigins.has(parsedOrigin);
}
