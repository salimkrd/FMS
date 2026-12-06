import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { FestivalThemedLoginPage } from '@/components/auth/FestivalThemedLoginPage';
import { NOINDEX_ROBOTS } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Portal Sign In | FESTIO',
  description: 'Sign in to your festival workspace portal.',
  robots: NOINDEX_ROBOTS,
};

export default function ScopedFestivalLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#1B090B]" />}>
      <FestivalThemedLoginPage />
    </Suspense>
  );
}
