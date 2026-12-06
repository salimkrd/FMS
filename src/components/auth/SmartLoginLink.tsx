'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useFest } from '@/context/FestContext';
import {
  resolveActiveParticipantDestination,
  resolveActiveStaffDestination,
} from '@/lib/activeSessionRedirect';

interface SmartStaffLoginLinkProps extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  href: string;
  expectedFestivalSlug?: string;
  onBeforeNavigate?: () => void;
  children: React.ReactNode;
}

export function SmartStaffLoginLink({
  href,
  expectedFestivalSlug,
  onBeforeNavigate,
  onClick,
  children,
  ...rest
}: SmartStaffLoginLinkProps) {
  const router = useRouter();
  const [resolvedHref, setResolvedHref] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    let active = true;
    resolveActiveStaffDestination({ expectedFestivalSlug }).then((destination) => {
      if (active && destination) {
        setResolvedHref(destination);
      }
    });
    return () => {
      active = false;
    };
  }, [expectedFestivalSlug]);

  const handleClick = async (event: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (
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
    onBeforeNavigate?.();
    setChecking(true);
    try {
      const destination = await resolveActiveStaffDestination({ expectedFestivalSlug });
      router.push(destination || href);
    } finally {
      setChecking(false);
    }
  };

  return (
    <Link href={resolvedHref || href} onClick={handleClick} {...rest}>
      {children}
    </Link>
  );
}

interface SmartParticipantLoginLinkProps extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  href: string;
  children: React.ReactNode;
}

export function SmartParticipantLoginLink({
  href,
  onClick,
  children,
  ...rest
}: SmartParticipantLoginLinkProps) {
  const router = useRouter();
  const { portalUrls, scopedHeaders } = useFest();
  const [checking, setChecking] = useState(false);

  const handleClick = async (event: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (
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
      const active = await resolveActiveParticipantDestination(scopedHeaders());
      router.push(active ? portalUrls.participantPortal : href);
    } finally {
      setChecking(false);
    }
  };

  return (
    <Link href={href} onClick={handleClick} {...rest}>
      {children}
    </Link>
  );
}
