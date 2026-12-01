import React, { Suspense } from 'react';
import { PlatformLoginForm } from '@/components/auth/PlatformLoginForm';

export default function PlatformLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-950" />}>
      <PlatformLoginForm />
    </Suspense>
  );
}
