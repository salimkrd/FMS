'use client';

import React from 'react';
import type { SocialPlatformKey, ThemeSocialLinksConfig } from '@/types/fest';

export interface SocialPlatformMeta {
  id: SocialPlatformKey;
  label: string;
  placeholder: string;
  legacyDefaultUrl?: string;
}

export const SOCIAL_PLATFORM_META: readonly SocialPlatformMeta[] = [
  {
    id: 'instagram',
    label: 'Instagram',
    placeholder: 'https://www.instagram.com/yourhandle/',
    legacyDefaultUrl: 'https://www.instagram.com/suffa_vavoor_/',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    placeholder: 'https://www.youtube.com/@yourchannel',
    legacyDefaultUrl: 'https://www.youtube.com/@MADINSUFFACAMPUSVAVOOR',
  },
  {
    id: 'facebook',
    label: 'Facebook',
    placeholder: 'https://www.facebook.com/yourpage',
  },
  {
    id: 'x',
    label: 'X',
    placeholder: 'https://x.com/yourhandle',
  },
];

export interface ActiveSocialLinkItem {
  id: SocialPlatformKey;
  label: string;
  url: string;
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function resolveActiveSocialLinks(
  socialLinks: ThemeSocialLinksConfig | undefined,
  isLegacyRoot: boolean
): ActiveSocialLinkItem[] {
  const items: ActiveSocialLinkItem[] = [];
  for (const meta of SOCIAL_PLATFORM_META) {
    const entry = socialLinks?.[meta.id];
    const effectiveEnabled =
      entry?.enabled !== undefined
        ? Boolean(entry.enabled)
        : isLegacyRoot && Boolean(meta.legacyDefaultUrl);
    if (!effectiveEnabled) continue;

    const rawUrl =
      entry?.url !== undefined
        ? entry.url.trim()
        : isLegacyRoot
          ? meta.legacyDefaultUrl || ''
          : '';
    if (!rawUrl || !isSafeHttpUrl(rawUrl)) continue;

    items.push({ id: meta.id, label: meta.label, url: rawUrl });
  }
  return items;
}

export function SocialPlatformIcon({
  platform,
  className = 'w-4 h-4 shrink-0',
}: {
  platform: SocialPlatformKey;
  className?: string;
}) {
  switch (platform) {
    case 'instagram':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
        </svg>
      );
    case 'youtube':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
        </svg>
      );
    case 'facebook':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M22.675 0H1.325C.593 0 0 .593 0 1.325v21.351C0 23.407.593 24 1.325 24H12.82v-9.294H9.692v-3.622h3.128V8.413c0-3.1 1.893-4.788 4.659-4.788 1.325 0 2.463.099 2.795.143v3.24l-1.918.001c-1.504 0-1.795.715-1.795 1.763v2.313h3.587l-.467 3.622h-3.12V24h6.116c.73 0 1.323-.593 1.323-1.325V1.325C24 .593 23.407 0 22.675 0z" />
        </svg>
      );
    case 'x':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      );
  }
}
