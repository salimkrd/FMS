import React, { Suspense } from 'react';
import { PlatformLoginForm } from '@/components/auth/PlatformLoginForm';
import styles from '@/components/landing/landing.module.css';

export default function PlatformLoginPage() {
  return (
    <Suspense
      fallback={
        <div
          className={`${styles.landingRoot} ${styles.heroCanvas} min-h-screen flex items-center justify-center`}
        >
          <div className="h-7 w-7 rounded-full border-2 border-[#4F46E5] border-t-transparent animate-spin" />
        </div>
      }
    >
      <PlatformLoginForm />
    </Suspense>
  );
}
