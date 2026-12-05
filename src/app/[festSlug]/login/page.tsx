import React, { Suspense } from 'react';
import { FestivalThemedLoginPage } from '@/components/auth/FestivalThemedLoginPage';

export default function ScopedFestivalLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#1B090B]" />}>
      <FestivalThemedLoginPage />
    </Suspense>
  );
}
