import React, { Suspense } from 'react';
import { PlatformLoginForm } from '@/components/auth/PlatformLoginForm';

export default async function ScopedFestivalLoginPage({
  params,
}: {
  params: Promise<{ festSlug: string }>;
}) {
  const { festSlug } = await params;
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-950" />}>
      <PlatformLoginForm expectedFestivalSlug={festSlug} />
    </Suspense>
  );
}
