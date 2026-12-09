'use client';

import React from 'react';
import Link from 'next/link';
import { ShieldCheck, LogOut, Lock } from 'lucide-react';
import { useFest } from '@/context/FestContext';
import { FestivalLogo, FestivalStatusBadge } from '@/components/domain/FestivalBrand';
import { FestioPlatformBadge } from '@/components/brand/FestioLogo';
import { clearJudgeSession } from '@/lib/activeSessionRedirect';

interface JudgeLayoutProps {
  children: React.ReactNode;
  competitionTitle?: string;
  isLocked?: boolean;
}

export const JudgeLayout: React.FC<JudgeLayoutProps> = ({
  children,
  competitionTitle = 'Evaluation Workspace',
  isLocked = false
}) => {
  const { theme, themeSyncState, portalUrls } = useFest();

  return (
    <div className="festio-workspace-canvas min-h-screen flex flex-col print:block print:min-h-0 print:bg-none print:bg-white">
      {/* Top Header */}
      <header className="festio-app-header print:hidden sticky top-0 z-30 border-b border-[#DCE4F7] bg-white/90 shadow-xs shadow-indigo-950/[0.03] backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-2.5 px-3 py-2.5 sm:min-h-16 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:px-6 sm:py-2">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <FestivalLogo size={32} />
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                <span className="min-w-0 max-w-[62vw] truncate text-xs font-bold text-[#1E1B4B] sm:max-w-[360px] sm:text-sm">
                  <span className="festival-name">{theme.festivalName || (themeSyncState === 'loading' ? 'Loading festival…' : 'Festival name unavailable')}</span>
                </span>
                <span className="inline-flex shrink-0 items-center rounded-md border border-[#C7D2FE] bg-[#EEF2FF] px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-[#4F46E5] sm:px-2 sm:text-[10px]">
                  <span className="sm:hidden">JUDGE</span>
                  <span className="hidden sm:inline">SECURE JURY SESSION</span>
                </span>
              </div>
              <span className="mt-0.5 block max-w-full break-words text-[10px] font-medium leading-tight text-[#475569] [overflow-wrap:anywhere] sm:max-w-[360px] sm:truncate sm:text-[11px]">
                {competitionTitle}
              </span>
            </div>
          </div>

          <div className="flex w-full shrink-0 items-center justify-between gap-2 border-t border-[#EEF2FF] pt-2 sm:w-auto sm:justify-end sm:gap-3 sm:border-0 sm:pt-0">
            <FestivalStatusBadge className="hidden sm:inline-flex" />
            {isLocked ? (
              <span className="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-full border border-[#99F6E4] bg-[#F0FDFA] px-2.5 py-1 text-[10px] font-bold text-[#0F766E] sm:px-3 sm:text-xs">
                <Lock className="h-3.5 w-3.5 shrink-0 text-[#0D9488]" />
                <span className="sm:hidden">LOCKED</span>
                <span className="hidden sm:inline">SIGNED &amp; LOCKED</span>
              </span>
            ) : (
              <span className="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-full border border-[#C7D2FE] bg-[#EEF2FF] px-2.5 py-1 text-[10px] font-bold text-[#4F46E5] sm:px-3 sm:text-xs">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#4F46E5]" />
                <span className="sm:hidden">ACTIVE</span>
                <span className="hidden sm:inline">SESSION ACTIVE</span>
              </span>
            )}

            <Link
              href={portalUrls.judgeLogin}
              onClick={() => clearJudgeSession()}
              aria-label="Exit Jury Session"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#475569] transition-colors hover:bg-[#EEF2FF] hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
              title="Exit Jury Session"
            >
              <LogOut className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="festio-app-main max-w-5xl mx-auto px-4 sm:px-6 py-6 flex-1 w-full print:m-0 print:max-w-none print:p-0">
        {children}
      </main>

      <footer className="print:hidden border-t border-[#DCE4F7] bg-white/80 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6 text-[11px] text-[#475569]">
          <span className="min-w-0 max-w-full truncate font-medium">
            {theme.festivalName || 'Adjudicator Workspace'} · Secure Jury Session
          </span>
          <FestioPlatformBadge compact />
        </div>
      </footer>
    </div>
  );
};
