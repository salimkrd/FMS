'use client';

import React from 'react';
import { useParams, usePathname } from 'next/navigation';
import { FestProvider } from '@/context/FestContext';

/**
 * Root client shell that avoids mounting a redundant unhydrated FestProvider
 * on `/[festSlug]/*`, `/public/*`, and `/gallery/*` routes, where their own
 * dynamic server layouts mount `<FestProvider initialTheme={...}>` with SSR theme.
 */
export function RootFestShell({ children }: { children: React.ReactNode }) {
  const params = useParams<{ festSlug?: string | string[] }>();
  const pathname = usePathname() || '';
  const hasFestSlug = typeof params?.festSlug === 'string' && params.festSlug.trim().length > 0;
  const isMarketingRoot = pathname === '/';
  const hasDedicatedPublicProvider =
    pathname === '/public' ||
    pathname.startsWith('/public/') ||
    pathname === '/gallery' ||
    pathname.startsWith('/gallery/');

  if (isMarketingRoot || hasFestSlug || hasDedicatedPublicProvider) {
    return <>{children}</>;
  }

  const isPlatformRoute =
    pathname === '/login' ||
    pathname === '/super-admin' ||
    pathname.startsWith('/super-admin/');

  return <FestProvider disableDocumentBranding={isPlatformRoute}>{children}</FestProvider>;
}
