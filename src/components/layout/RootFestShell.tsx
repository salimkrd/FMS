'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { useParams, usePathname } from 'next/navigation';

const DynamicFestProvider = dynamic(
  () => import('@/context/FestContext').then((mod) => mod.FestProvider),
  { ssr: true }
);

/**
 * Root client shell that avoids mounting or hydrating FestProvider (and Firebase client SDK)
 * on the `/` marketing landing page or on `/[festSlug]/*`, `/public/*`, and `/gallery/*` routes,
 * where dedicated server layouts mount `<FestProvider initialTheme={...}>`.
 */
export function RootFestShell({ children }: { children: React.ReactNode }) {
  const params = useParams<{ festSlug?: string | string[] }>();
  const pathname = usePathname() || '';
  const hasFestSlug = typeof params?.festSlug === 'string' && params.festSlug.trim().length > 0;
  const isMarketingRoot = pathname === '/' || pathname === '/offline';
  const hasDedicatedPublicProvider =
    pathname === '/public' ||
    pathname.startsWith('/public/') ||
    pathname === '/gallery' ||
    pathname.startsWith('/gallery/') ||
    pathname === '/participant' ||
    pathname.startsWith('/participant/');

  if (isMarketingRoot || hasFestSlug || hasDedicatedPublicProvider) {
    return <>{children}</>;
  }

  const isPlatformRoute =
    pathname === '/login' ||
    pathname === '/try-demo' ||
    pathname === '/super-admin' ||
    pathname.startsWith('/super-admin/');

  return <DynamicFestProvider disableDocumentBranding={isPlatformRoute}>{children}</DynamicFestProvider>;
}
