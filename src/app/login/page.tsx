import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { PlatformLoginForm } from '@/components/auth/PlatformLoginForm';
import { FESTIO_BRAND } from '@/lib/brand';
import { NOINDEX_ROBOTS } from '@/lib/seo';
import styles from '@/components/landing/landing.module.css';

export const metadata: Metadata = {
  title: `Sign In | ${FESTIO_BRAND.name} — ${FESTIO_BRAND.productName}`,
  description: `Sign in to your ${FESTIO_BRAND.name} portal.`,
  robots: NOINDEX_ROBOTS,
};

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
