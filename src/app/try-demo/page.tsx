import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, Sparkles } from 'lucide-react';
import { LandingHeader } from '@/components/landing/LandingHeader';
import { DemoHubClient } from '@/components/demo/DemoHubClient';
import { FestioLogo } from '@/components/brand/FestioLogo';
import { INDEX_ROBOTS } from '@/lib/seo';
import styles from '@/components/landing/landing.module.css';

export const metadata: Metadata = {
  title: 'Interactive Live Demo Hub | FESTIO — Festival Management Suite',
  description:
    'Try FESTIO live across every role — explore the Public Festival Website, Admin Dashboard, Team Manager Portal, Judge Panel, and Participant Portal in one click.',
  alternates: {
    canonical: '/try-demo',
  },
  robots: INDEX_ROBOTS,
};

export default function TryLiveDemoPage() {
  return (
    <div className={`${styles.landingRoot} min-h-screen flex flex-col`}>
      <LandingHeader />

      <main className="flex-1 py-10 sm:py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-8 space-y-8">
          <div className="space-y-4">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] hover:text-[#4F46E5] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to FESTIO Overview</span>
            </Link>

            <div className="flex flex-col gap-3">
              <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[#C7D2FE] bg-white px-3.5 py-1 text-xs font-bold text-[#4338CA] shadow-2xs">
                <Sparkles className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
                Live Interactive Demo Hub
              </span>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A]">
                Experience Every FESTIO Portal Live
              </h1>
              <p className="max-w-2xl text-sm sm:text-base text-[#475569] leading-relaxed">
                Share this single link with organizers, committees, or institutions. Open the live festival
                website or launch any role portal in one click with pre-loaded categories, teams, schedules, and results.
              </p>
            </div>
          </div>

          <DemoHubClient />
        </div>
      </main>

      <footer className="border-t border-[#DCE4F7] bg-[#F8FAFF] py-8">
        <div className="mx-auto max-w-6xl px-4 sm:px-8 flex flex-wrap items-center justify-between gap-4 text-xs text-[#64748B]">
          <FestioLogo variant="horizontal" size="sm" />
          <p>Interactive Demo Sandbox · FESTIO Festival Management Suite</p>
        </div>
      </footer>
    </div>
  );
}
