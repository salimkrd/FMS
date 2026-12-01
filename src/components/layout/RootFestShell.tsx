'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { FestProvider } from '@/context/FestContext';

/**
 * Root client shell that avoids mounting a redundant default FestProvider
 * on dynamic `/[festSlug]/*` routes, where `[festSlug]/layout.tsx` mounts a
 * festival-scoped `<FestProvider initialFestival={festival}>`.
 */
export function RootFestShell({ children }: { children: React.ReactNode }) {
  const params = useParams<{ festSlug?: string | string[] }>();
  const hasFestSlug = typeof params?.festSlug === 'string' && params.festSlug.trim().length > 0;

  if (hasFestSlug) {
    return <>{children}</>;
  }

  return <FestProvider>{children}</FestProvider>;
}
