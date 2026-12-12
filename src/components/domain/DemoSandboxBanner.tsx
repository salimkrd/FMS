'use client';

import React from 'react';
import Link from 'next/link';
import { Sparkles, ArrowRight, RotateCcw } from 'lucide-react';
import { useFest } from '@/context/FestContext';
import { isDemoFestivalContext } from '@/lib/demoConfig';

export function DemoSandboxBanner() {
  const { festival } = useFest();
  if (!isDemoFestivalContext(festival)) return null;

  return (
    <div
      role="region"
      aria-label="Interactive Demo Sandbox Notice"
      className="print:hidden border-b border-indigo-200 bg-gradient-to-r from-[#EEF2FF] via-[#F0FDFA] to-[#FFFBEB] px-4 py-2.5 sm:px-6 lg:px-8"
    >
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex min-w-0 items-center gap-2 text-[#1E1B4B]">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#4F46E5] text-white">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <p className="font-medium leading-snug">
            <strong className="font-bold">Live Demo Sandbox:</strong>{' '}
            Feel free to explore and test changes — sample data resets automatically every night.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/try-demo"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#C7D2FE] bg-white px-2.5 py-1 text-[11px] font-bold text-[#4338CA] shadow-2xs transition hover:bg-[#EEF2FF]"
          >
            <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>Switch Demo Role</span>
          </Link>
          <Link
            href="/#contact"
            className="inline-flex items-center gap-1 rounded-lg bg-[#4F46E5] px-2.5 py-1 text-[11px] font-bold text-white shadow-2xs transition hover:bg-[#4338CA]"
          >
            <span>Book Own Setup</span>
            <ArrowRight className="h-3 w-3 shrink-0" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
