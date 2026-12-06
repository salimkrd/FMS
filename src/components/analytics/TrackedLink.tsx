'use client';

import React from 'react';
import Link from 'next/link';
import {
  trackConversionEvent,
  type FestioConversionEvent,
} from '@/lib/analytics';

interface TrackedLinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  eventName: Extract<FestioConversionEvent, 'contact_click' | 'login_click' | 'whatsapp_click'>;
  location: string;
  useNextLink?: boolean;
  children: React.ReactNode;
}

/**
 * Lightweight client link wrapper for Server Components so public CTA clicks
 * dispatch GA4 events without turning entire pages into Client Components.
 */
export function TrackedLink({
  href,
  eventName,
  location,
  useNextLink = false,
  onClick,
  children,
  ...rest
}: TrackedLinkProps) {
  const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    trackConversionEvent(eventName, { location });
    onClick?.(event);
  };

  if (useNextLink) {
    return (
      <Link href={href} onClick={handleClick} {...rest}>
        {children}
      </Link>
    );
  }

  return (
    <a href={href} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
}
