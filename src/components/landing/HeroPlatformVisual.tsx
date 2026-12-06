'use client';

import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  Mic2,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { FestioLogo } from '@/components/brand/FestioLogo';
import styles from './landing.module.css';

type ConsoleTab = 'overview' | 'greenroom' | 'scoring' | 'results';

interface TabContent {
  label: string;
  headline: string;
  progressBars: { label: string; pct: number; color: string; pillBg: string }[];
  kpis: { value: string; label: string; dotColor: string }[];
  chartTitle: string;
  chartBadge: string;
  highlightTitle: string;
  highlightSubtitle: string;
  highlightPills: { top: string; bottom: string; rotateClass: string }[];
  queueItems: { title: string; status: string; statusBg: string }[];
}

const TAB_DATA: Record<ConsoleTab, TabContent> = {
  overview: {
    label: 'Overview',
    headline: 'Welcome back, Fest Coordinator',
    progressBars: [
      { label: 'Teams', pct: 92, color: 'bg-[#4F46E5]', pillBg: 'bg-[#EEF2FF] text-[#3730A3]' },
      { label: 'Check-Ins', pct: 84, color: 'bg-[#0D9488]', pillBg: 'bg-[#CCFBF1] text-[#0F766E]' },
      { label: 'Published', pct: 68, color: 'bg-[#F59E0B]', pillBg: 'bg-[#FEF3C7] text-[#B45309]' },
    ],
    kpis: [
      { value: '24', label: 'Events', dotColor: 'bg-[#4F46E5]' },
      { value: '06', label: 'Stages', dotColor: 'bg-[#14B8A6]' },
      { value: '412', label: 'Entries', dotColor: 'bg-[#F59E0B]' },
    ],
    chartTitle: 'Results Published Across Fest Days',
    chartBadge: 'Day 2 · 42 Published',
    highlightTitle: 'Live Championship',
    highlightSubtitle: 'Instant team standings & posters',
    highlightPills: [
      { top: '1st · Phoenix', bottom: '248 pts', rotateClass: '-rotate-2' },
      { top: '2nd · Orion', bottom: '231 pts', rotateClass: 'rotate-2' },
    ],
    queueItems: [
      { title: 'Classical Vocal · Sr', status: 'Live on Stage 1', statusBg: 'bg-[#ECFDF5] text-[#047857]' },
      { title: 'Extempore Speech', status: 'Scoring Done', statusBg: 'bg-[#EEF2FF] text-[#4338CA]' },
      { title: 'Group Folk Dance', status: 'Check-In Open', statusBg: 'bg-[#FEF3C7] text-[#B45309]' },
    ],
  },
  greenroom: {
    label: 'Stage Check-In',
    headline: 'Stage Readiness & QR Verification',
    progressBars: [
      { label: 'QR Scans', pct: 96, color: 'bg-[#0D9488]', pillBg: 'bg-[#CCFBF1] text-[#0F766E]' },
      { label: 'Verified', pct: 100, color: 'bg-[#4F46E5]', pillBg: 'bg-[#EEF2FF] text-[#3730A3]' },
      { label: 'On Stage', pct: 76, color: 'bg-[#F43F5E]', pillBg: 'bg-[#FFE4E6] text-[#BE123C]' },
    ],
    kpis: [
      { value: '100%', label: 'Fair', dotColor: 'bg-[#0D9488]' },
      { value: 'Fast', label: 'Check-In', dotColor: 'bg-[#4F46E5]' },
      { value: 'Live', label: 'Queue', dotColor: 'bg-[#10B981]' },
    ],
    chartTitle: 'Participants Checked In Across Stages',
    chartBadge: 'Live Stage Readiness',
    highlightTitle: 'Fair Stage Ordering',
    highlightSubtitle: 'Blind participant identification',
    highlightPills: [
      { top: 'QR Pass Verified', bottom: 'Ready for Stage', rotateClass: '-rotate-2' },
      { top: 'Anonymous Mode', bottom: 'Unbiased Judging', rotateClass: 'rotate-2' },
    ],
    queueItems: [
      { title: 'Stage 1 · Solo Song', status: 'All Reported', statusBg: 'bg-[#ECFDF5] text-[#047857]' },
      { title: 'Stage 2 · Mono Act', status: 'Ready on Deck', statusBg: 'bg-[#EEF2FF] text-[#4338CA]' },
      { title: 'Hall B · Calligraphy', status: 'Ready to Begin', statusBg: 'bg-[#FEF3C7] text-[#B45309]' },
    ],
  },
  scoring: {
    label: 'Judge Scoring',
    headline: 'Mobile & Tablet Mark Entry',
    progressBars: [
      { label: 'Scored', pct: 88, color: 'bg-[#7C3AED]', pillBg: 'bg-[#F3E8FF] text-[#6D28D9]' },
      { label: 'Tabulated', pct: 88, color: 'bg-[#2563EB]', pillBg: 'bg-[#DBEAFE] text-[#1D4ED8]' },
      { label: 'Verified', pct: 94, color: 'bg-[#0D9488]', pillBg: 'bg-[#CCFBF1] text-[#0F766E]' },
    ],
    kpis: [
      { value: '3/3', label: 'Judges', dotColor: 'bg-[#7C3AED]' },
      { value: 'Auto', label: 'Ranks', dotColor: 'bg-[#2563EB]' },
      { value: '100%', label: 'Synced', dotColor: 'bg-[#0D9488]' },
    ],
    chartTitle: 'Scorecards Verified Live',
    chartBadge: '3 Judges · All Locked',
    highlightTitle: 'Zero Spreadsheet Work',
    highlightSubtitle: 'Ranks & grades auto-calculated',
    highlightPills: [
      { top: 'Grade A+', bottom: '94.5 / 100', rotateClass: '-rotate-2' },
      { top: 'Tabulation', bottom: 'Approved', rotateClass: 'rotate-2' },
    ],
    queueItems: [
      { title: 'Arabic Elocution', status: '3/3 Judges Done', statusBg: 'bg-[#ECFDF5] text-[#047857]' },
      { title: 'Pencil Drawing', status: 'Awaiting Lock', statusBg: 'bg-[#F3E8FF] text-[#6D28D9]' },
      { title: 'Quiz Finals', status: 'Published', statusBg: 'bg-[#DBEAFE] text-[#1D4ED8]' },
    ],
  },
  results: {
    label: 'Results & Posters',
    headline: 'Instant Public Portal & Posters',
    progressBars: [
      { label: 'Posters', pct: 95, color: 'bg-[#F59E0B]', pillBg: 'bg-[#FEF3C7] text-[#B45309]' },
      { label: 'Public', pct: 100, color: 'bg-[#0D9488]', pillBg: 'bg-[#CCFBF1] text-[#0F766E]' },
      { label: 'Toppers', pct: 100, color: 'bg-[#4F46E5]', pillBg: 'bg-[#EEF2FF] text-[#3730A3]' },
    ],
    kpis: [
      { value: '1-Tap', label: 'Go Live', dotColor: 'bg-[#F59E0B]' },
      { value: 'HD', label: 'Posters', dotColor: 'bg-[#4F46E5]' },
      { value: 'Live', label: 'Standings', dotColor: 'bg-[#0D9488]' },
    ],
    chartTitle: 'Results & Posters Published',
    chartBadge: '1.8k Parents & Students Viewing',
    highlightTitle: 'Poster Studio Built In',
    highlightSubtitle: 'Auto-generated winner posters',
    highlightPills: [
      { top: '1st Place Poster', bottom: 'Ready Instantly', rotateClass: '-rotate-2' },
      { top: 'Poster Themes', bottom: 'Auto-Generated', rotateClass: 'rotate-2' },
    ],
    queueItems: [
      { title: 'Mappila Pattu · Jr', status: 'Poster Published', statusBg: 'bg-[#FEF3C7] text-[#B45309]' },
      { title: 'Essay Malayalam', status: 'Top Scorer Added', statusBg: 'bg-[#ECFDF5] text-[#047857]' },
      { title: 'Overall Trophy', status: 'Updated Live', statusBg: 'bg-[#EEF2FF] text-[#4338CA]' },
    ],
  },
};

export function HeroPlatformVisual() {
  const [activeTab, setActiveTab] = useState<ConsoleTab>('overview');
  const current = TAB_DATA[activeTab];

  return (
    <div className="relative w-full pb-6">
      {/* Floating outer Dribbble-style micro badge (top-right) */}
      <div
        className={`${styles.floatSecondary} hidden sm:flex items-center gap-2 absolute -top-5 -right-3 z-20 rounded-2xl border border-[#C7D2FE] bg-[#F8FAFF]/95 backdrop-blur-md px-3.5 py-2 shadow-[0_14px_30px_-10px_rgba(79,70,229,0.28)]`}
      >
        <span className="h-2.5 w-2.5 rounded-full bg-[#14B8A6] animate-pulse" aria-hidden="true" />
        <span className="text-xs font-semibold text-[#1E1B4B]">Live Results Synced</span>
      </div>

      {/* Floating outer micro badge (bottom-right, clear of footer text) */}
      <div
        className={`${styles.floatPrimary} hidden sm:flex items-center gap-2.5 absolute -bottom-1 right-4 z-20 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB]/95 backdrop-blur-md px-3.5 py-2 shadow-[0_16px_32px_-12px_rgba(245,158,11,0.32)]`}
      >
        <span className="h-7 w-7 rounded-lg bg-[#F59E0B] text-white inline-flex items-center justify-center">
          <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <div>
          <p className="text-[11px] font-bold text-[#78350F] leading-none">Zero Spreadsheets</p>
          <p className="text-[10px] font-medium text-[#B45309] mt-0.5">Auto Ranks &amp; Posters</p>
        </div>
      </div>

      {/* Main Light-Theme Interactive Festival Console Card */}
      <div className="relative rounded-3xl border border-[#CBD5F5] bg-[#F8FAFF]/95 backdrop-blur-md p-4 sm:p-6 overflow-hidden shadow-[0_28px_70px_-24px_rgba(79,70,229,0.28)]">
        <div className={`absolute inset-0 ${styles.subtleGrid} opacity-70 pointer-events-none`} aria-hidden="true" />
        <div
          className="absolute -top-16 -right-16 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(79,70,229,0.18)_0%,transparent_70%)] pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute -bottom-20 -left-16 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(20,184,166,0.16)_0%,transparent_70%)] pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative z-10 space-y-4">
          {/* App Header + Interactive Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[#E0E7FF]">
            <div className="flex items-center gap-2.5">
              <FestioLogo variant="icon" size="sm" />
              <div>
                <p className="text-xs font-bold text-[#0F172A] leading-tight">{current.headline}</p>
                <p className="text-[11px] text-[#475569]">Click tabs to preview how a fest runs</p>
              </div>
            </div>

            <div
              role="tablist"
              aria-label="Festival workflow preview tabs"
              className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-[#EEF2FF] p-1 border border-[#DCE4F7]"
            >
              {(Object.keys(TAB_DATA) as ConsoleTab[]).map((tabKey) => {
                const isActive = tabKey === activeTab;
                return (
                  <button
                    key={tabKey}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveTab(tabKey)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                      isActive
                        ? 'bg-gradient-to-r from-[#4F46E5] to-[#2563EB] text-white shadow-sm'
                        : 'text-[#475569] hover:text-[#0F172A] hover:bg-white/70'
                    }`}
                  >
                    {TAB_DATA[tabKey].label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Progress Pills + KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
            <div className="sm:col-span-6 grid grid-cols-3 gap-2">
              {current.progressBars.map((bar) => (
                <div
                  key={bar.label}
                  className="rounded-xl border border-[#E0E7FF] bg-[#FFFFFF]/90 p-2.5"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${bar.pillBg}`}>
                      {bar.pct}%
                    </span>
                  </div>
                  <p className="mt-1.5 text-[10px] font-semibold text-[#475569] leading-tight">
                    {bar.label}
                  </p>
                  <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#E2E8F0] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${bar.color} ${styles.progressFillAnimate}`}
                      style={{ width: `${bar.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="sm:col-span-6 grid grid-cols-3 gap-2">
              {current.kpis.map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-xl border border-[#E0E7FF] bg-[#F1F5FF] p-2.5 text-center"
                >
                  <div className="inline-flex items-center gap-1 justify-center">
                    <span className={`h-1.5 w-1.5 rounded-full ${kpi.dotColor}`} aria-hidden="true" />
                    <span className="text-sm font-bold text-[#0F172A] tabular-nums">{kpi.value}</span>
                  </div>
                  <p className="mt-0.5 text-[10px] font-semibold text-[#475569] leading-tight">
                    {kpi.label}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* 3-Column Bento Dashboard Preview */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
            {/* Left Live Queue Summary */}
            <div className="sm:col-span-4 rounded-2xl border border-[#DCE4F7] bg-[#F3F6FF] p-3 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-[#1E1B4B]">Live Stages</span>
                <Mic2 className="h-3.5 w-3.5 text-[#4F46E5]" aria-hidden="true" />
              </div>
              <div className="mt-2.5 space-y-2">
                {current.queueItems.map((item) => (
                  <div
                    key={item.title}
                    className="rounded-xl bg-[#FFFFFF]/95 border border-[#E2E8F0] px-2.5 py-2"
                  >
                    <p className="text-[11px] font-semibold text-[#0F172A] truncate">{item.title}</p>
                    <span
                      className={`mt-1 inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${item.statusBg}`}
                    >
                      {item.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Center Animated Spline Trend Card */}
            <div className="sm:col-span-4 rounded-2xl border border-[#DCE4F7] bg-[#FFFFFF]/95 p-3 flex flex-col justify-between">
              <div>
                <p className="text-[11px] font-bold text-[#0F172A]">{current.chartTitle}</p>
                <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#EEF2FF] px-2 py-0.5 text-[10px] font-semibold text-[#4338CA]">
                  <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                  {current.chartBadge}
                </span>
              </div>

              <div className="mt-3 relative h-24 w-full">
                <svg viewBox="0 0 180 78" className="w-full h-full overflow-visible" aria-hidden="true">
                  <defs>
                    <linearGradient id="festSplineArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#4F46E5" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="#14B8A6" stopOpacity="0.02" />
                    </linearGradient>
                    <linearGradient id="festSplineStroke" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#14B8A6" />
                      <stop offset="55%" stopColor="#4F46E5" />
                      <stop offset="100%" stopColor="#EC4899" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M4 62 C 28 54, 42 30, 68 38 C 92 45, 108 16, 136 22 C 154 26, 165 10, 176 8 L 176 74 L 4 74 Z"
                    fill="url(#festSplineArea)"
                  />
                  <path
                    d="M4 62 C 28 54, 42 30, 68 38 C 92 45, 108 16, 136 22 C 154 26, 165 10, 176 8"
                    fill="none"
                    stroke="url(#festSplineStroke)"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  <circle cx="136" cy="22" r="5" fill="#4F46E5" stroke="#FFFFFF" strokeWidth="2" />
                  <circle cx="136" cy="22" r="9" fill="#4F46E5" fillOpacity="0.2" />
                </svg>
              </div>

              <div className="flex items-center justify-between text-[10px] font-medium text-[#64748B] pt-1 border-t border-[#F1F5F9]">
                <span>Day 1</span>
                <span>Day 2</span>
                <span>Finals</span>
              </div>
            </div>

            {/* Right Electric Indigo-Cobalt Highlight Card with Tilted Nested Pills */}
            <div className="sm:col-span-4 rounded-2xl bg-gradient-to-br from-[#4F46E5] via-[#2563EB] to-[#0EA5E9] p-3.5 text-white flex flex-col justify-between shadow-[0_16px_32px_-12px_rgba(37,99,235,0.45)] overflow-hidden relative">
              <div
                className={`${styles.sparkleRise} h-1.5 w-1.5 bg-white/80 bottom-4 left-4`}
                aria-hidden="true"
              />
              <div
                className={`${styles.sparkleRise} h-1 w-1 bg-[#FDE68A] bottom-2 right-6`}
                style={{ animationDelay: '1.8s' }}
                aria-hidden="true"
              />

              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-white/20">
                    <Award className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-blue-100">
                    Live View
                  </span>
                </div>
                <p className="mt-2 text-xs font-bold leading-snug">{current.highlightTitle}</p>
                <p className="text-[10px] text-blue-100 mt-0.5">{current.highlightSubtitle}</p>
              </div>

              <div className="mt-3 space-y-2">
                {current.highlightPills.map((pill) => (
                  <div
                    key={pill.top}
                    className={`${pill.rotateClass} rounded-xl bg-white/95 text-[#0F172A] px-2.5 py-2 shadow-sm transition-transform duration-300 hover:rotate-0`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-bold text-[#1E1B4B] truncate">{pill.top}</span>
                      <CheckCircle2 className="h-3 w-3 text-[#0D9488] shrink-0" aria-hidden="true" />
                    </div>
                    <p className="text-[10px] font-semibold text-[#4F46E5] mt-0.5">{pill.bottom}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Bottom helper bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 pb-2 text-[11px] text-[#475569]">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Users className="h-3.5 w-3.5 text-[#4F46E5]" aria-hidden="true" />
              Separate portals for Admin, Team Managers, Green Room, Judges &amp; Participants
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
