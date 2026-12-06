import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowLeft, Compass } from 'lucide-react';
import { FestioLogo } from '@/components/brand/FestioLogo';
import { SmartStaffLoginLink } from '@/components/auth/SmartLoginLink';
import { FESTIO_BRAND } from '@/lib/brand';
import { NOINDEX_ROBOTS } from '@/lib/seo';
import styles from '@/components/landing/landing.module.css';

export const metadata: Metadata = {
  title: `Page Not Found | ${FESTIO_BRAND.name} — ${FESTIO_BRAND.productName}`,
  description: 'The requested page could not be found on FESTIO.',
  robots: NOINDEX_ROBOTS,
};

export default function NotFound() {
  return (
    <div className={`${styles.landingRoot} ${styles.heroCanvas} min-h-screen flex flex-col`}>
      <header className="border-b border-[#DCE4F7]/80 bg-[#F8FAFF]/80 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-5 sm:px-8 h-[70px] flex items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center whitespace-nowrap shrink-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
            aria-label="FESTIO Home"
          >
            <FestioLogo variant="horizontal" size="md" />
          </Link>
          <SmartStaffLoginLink
            href="/login"
            className="inline-flex items-center justify-center h-10 px-4 rounded-xl border border-[#C7D2FE] bg-[#F8FAFF] text-sm font-semibold text-[#1E1B4B] hover:bg-[#E0E7FF] transition-colors whitespace-nowrap"
          >
            Portal Login
          </SmartStaffLoginLink>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-5 py-16">
        <div className="w-full max-w-lg rounded-3xl border border-[#C7D2FE] bg-[#F8FAFF]/95 p-8 sm:p-10 text-center shadow-[0_24px_60px_-24px_rgba(79,70,229,0.24)]">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E0E7FF] text-[#4338CA] mx-auto">
            <Compass className="h-6 w-6" aria-hidden="true" />
          </span>
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.16em] text-[#4338CA]">
            404 · Page Not Found
          </p>
          <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
            We couldn&apos;t find that page.
          </h1>
          <p className="mt-3 text-sm sm:text-base leading-relaxed text-[#475569]">
            The link may have moved, or the festival portal URL you entered is unavailable.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#2563EB] text-sm font-semibold text-white hover:from-[#4338CA] hover:to-[#1D4ED8] transition-all shadow-[0_10px_24px_-10px_rgba(79,70,229,0.55)]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to FESTIO Home
            </Link>
            <SmartStaffLoginLink
              href="/login"
              className="inline-flex items-center justify-center h-11 px-5 rounded-xl border border-[#C7D2FE] bg-white text-sm font-semibold text-[#1E1B4B] hover:bg-[#EEF2FF] transition-colors"
            >
              Open Portal Login
            </SmartStaffLoginLink>
          </div>
        </div>
      </main>
    </div>
  );
}
