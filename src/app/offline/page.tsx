import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowLeft, WifiOff } from 'lucide-react';
import { FestioLogo } from '@/components/brand/FestioLogo';
import { OfflineRetryButton } from '@/components/pwa/OfflineRetryButton';
import { FESTIO_BRAND } from '@/lib/brand';
import { NOINDEX_ROBOTS } from '@/lib/seo';
import styles from '@/components/landing/landing.module.css';

export const metadata: Metadata = {
  title: `Offline | ${FESTIO_BRAND.name} — ${FESTIO_BRAND.productName}`,
  description:
    'You are currently offline. Reconnect to access live FESTIO festival portals, schedules, and results.',
  robots: NOINDEX_ROBOTS,
};

export default function OfflinePage() {
  return (
    <div
      className={`${styles.landingRoot} ${styles.heroCanvas} min-h-screen flex flex-col`}
      style={{ backgroundColor: '#EEF2FF', color: '#0F172A' }}
    >
      <header className="border-b border-[#DCE4F7]/80 bg-[#F8FAFF]/85 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-5 sm:px-8 h-[70px] flex items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center whitespace-nowrap shrink-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
            aria-label="FESTIO Home"
          >
            <FestioLogo variant="horizontal" size="md" />
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C7D2FE] bg-[#EEF2FF] px-3 py-1 text-xs font-semibold text-[#4338CA]">
            <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
            Offline
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-5 py-16">
        <div className="w-full max-w-lg rounded-3xl border border-[#C7D2FE] bg-[#F8FAFF]/95 p-8 sm:p-10 text-center shadow-[0_24px_60px_-24px_rgba(79,70,229,0.24)]">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E0E7FF] text-[#4338CA] mx-auto">
            <WifiOff className="h-6 w-6" aria-hidden="true" />
          </span>
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.16em] text-[#4338CA]">
            Connection Unavailable
          </p>
          <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
            You&apos;re currently offline.
          </h1>
          <p className="mt-3 text-sm sm:text-base leading-relaxed text-[#475569]">
            FESTIO requires an active internet connection for live festival workspaces,
            authentication, scoring, and published results. Please check your network and
            try again.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <OfflineRetryButton />
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl border border-[#C7D2FE] bg-white text-sm font-semibold text-[#1E1B4B] hover:bg-[#EEF2FF] transition-colors"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Home
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
