'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  trackConversionEvent,
  type FestioConversionEvent,
} from '@/lib/analytics';
import { resolveActiveStaffDestination } from '@/lib/activeSessionRedirect';

interface TrackedLinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  eventName: Extract<FestioConversionEvent, 'contact_click' | 'login_click' | 'whatsapp_click'>;
  location: string;
  useNextLink?: boolean;
  redirectActiveSession?: boolean;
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
  redirectActiveSession = false,
  onClick,
  children,
  ...rest
}: TrackedLinkProps) {
  const router = useRouter();
  const [resolvedHref, setResolvedHref] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!redirectActiveSession) return;
    let active = true;
    resolveActiveStaffDestination().then((destination) => {
      if (active && destination) {
        setResolvedHref(destination);
      }
    });
    return () => {
      active = false;
    };
  }, [redirectActiveSession]);

  const handleClick = async (event: React.MouseEvent<HTMLAnchorElement>) => {
    trackConversionEvent(eventName, { location });
    onClick?.(event);
    if (
      !redirectActiveSession ||
      event.defaultPrevented ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0 ||
      checking
    ) {
      return;
    }

    event.preventDefault();
    setChecking(true);
    try {
      const destination = await resolveActiveStaffDestination();
      router.push(destination || href);
    } finally {
      setChecking(false);
    }
  };

  const targetHref = redirectActiveSession ? resolvedHref || href : href;

  if (useNextLink) {
    return (
      <Link href={targetHref} onClick={handleClick} {...rest}>
        {children}
      </Link>
    );
  }

  return (
    <a href={targetHref} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
}
