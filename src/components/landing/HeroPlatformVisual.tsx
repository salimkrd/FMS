'use client';

import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  Layers,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { FestioLogo } from '@/components/brand/FestioLogo';
import styles from './landing.module.css';

type ConsoleTab = 'overview' | 'environments' | 'security' | 'public';

interface TabContent {
  label: string;
  headline: string;
  progressBars: { label: string; badge: string; pct: number; color: string; pillBg: string }[];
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
    headline: 'FESTIO Festival Management Suite',
    progressBars: [
      { label: 'Structure', badge: 'Modular', pct: 90, color: 'bg-[#4F46E5]', pillBg: 'bg-[#EEF2FF] text-[#3730A3]' },
      { label: 'Branding', badge: 'Custom', pct: 86, color: 'bg-[#0D9488]', pillBg: 'bg-[#CCFBF1] text-[#0F766E]' },
      { label: 'Portals', badge: 'Scoped', pct: 94, color: 'bg-[#F59E0B]', pillBg: 'bg-[#FEF3C7] text-[#B45309]' },
    ],
    kpis: [
      { value: 'Web', label: 'Platform', dotColor: 'bg-[#4F46E5]' },
      { value: 'Cloud', label: 'Sync', dotColor: 'bg-[#14B8A6]' },
      { value: '3', label: 'Locales', dotColor: 'bg-[#F59E0B]' },
    ],
    chartTitle: 'Unified Festival Operations Overview',
    chartBadge: 'Configurable Architecture',
    highlightTitle: 'Public Standings',
    highlightSubtitle: 'Live championship & result views',
    highlightPills: [
      { top: 'Institutional Portal', bottom: 'Custom Theme Ready', rotateClass: '-rotate-2' },
      { top: 'Live Updates', bottom: 'Real-Time Public Sync', rotateClass: 'rotate-2' },
    ],
    queueItems: [
      { title: 'College Arts & Youth Fest', status: 'Dedicated Route', statusBg: 'bg-[#ECFDF5] text-[#047857]' },
      { title: 'School Cultural Meet', status: 'Custom Ruleset', statusBg: 'bg-[#EEF2FF] text-[#4338CA]' },
      { title: 'Inter-Campus Edition', status: 'Theme Active', statusBg: 'bg-[#FEF3C7] text-[#B45309]' },
    ],
  },
  environments: {
    label: 'Environments',
    headline: 'Isolated Festival Environments',
    progressBars: [
      { label: 'Data Scope', badge: 'Isolated', pct: 95, color: 'bg-[#0D9488]', pillBg: 'bg-[#CCFBF1] text-[#0F766E]' },
      { label: 'Routing', badge: 'Slugged', pct: 92, color: 'bg-[#4F46E5]', pillBg: 'bg-[#EEF2FF] text-[#3730A3]' },
      { label: 'Config', badge: 'Flexible', pct: 88, color: 'bg-[#F43F5E]', pillBg: 'bg-[#FFE4E6] text-[#BE123C]' },
    ],
    kpis: [
      { value: 'Multi', label: 'Editions', dotColor: 'bg-[#0D9488]' },
      { value: 'Custom', label: 'Slugs', dotColor: 'bg-[#4F46E5]' },
      { value: 'Clean', label: 'Isolation', dotColor: 'bg-[#10B981]' },
    ],
    chartTitle: 'Per-Festival Configuration & Scope',
    chartBadge: 'Independent Workspaces',
    highlightTitle: 'Institutional Fit',
    highlightSubtitle: 'Tailored to each edition',
    highlightPills: [
      { top: 'Dedicated Public URL', bottom: 'Clean Brand Identity', rotateClass: '-rotate-2' },
      { top: 'Isolated Settings', bottom: 'Categories & Divisions', rotateClass: 'rotate-2' },
    ],
    queueItems: [
      { title: 'Annual School Kalolsavam', status: 'Active Edition', statusBg: 'bg-[#ECFDF5] text-[#047857]' },
      { title: 'University Arts Festival', status: 'Multi-Stage Config', statusBg: 'bg-[#EEF2FF] text-[#4338CA]' },
      { title: 'Regional Cultural Fest', status: 'Custom Branding', statusBg: 'bg-[#FEF3C7] text-[#B45309]' },
    ],
  },
  security: {
    label: 'Access Control',
    headline: 'Role-Scoped Portal Architecture',
    progressBars: [
      { label: 'Auth Gate', badge: 'Verified', pct: 94, color: 'bg-[#7C3AED]', pillBg: 'bg-[#F3E8FF] text-[#6D28D9]' },
      { label: 'Permissions', badge: 'Role-Based', pct: 90, color: 'bg-[#2563EB]', pillBg: 'bg-[#DBEAFE] text-[#1D4ED8]' },
      { label: 'Sessions', badge: 'Scoped', pct: 96, color: 'bg-[#0D9488]', pillBg: 'bg-[#CCFBF1] text-[#0F766E]' },
    ],
    kpis: [
      { value: 'RBAC', label: 'Portals', dotColor: 'bg-[#7C3AED]' },
      { value: 'Scoped', label: 'Access', dotColor: 'bg-[#2563EB]' },
      { value: 'HTTPS', label: 'Protected', dotColor: 'bg-[#0D9488]' },
    ],
    chartTitle: 'Dedicated Role Portal Separation',
    chartBadge: 'Authenticated Workspaces',
    highlightTitle: 'Security Principles',
    highlightSubtitle: 'Cleanly separated workspaces',
    highlightPills: [
      { top: 'Scoped Credentials', bottom: 'Festival-Bound Access', rotateClass: '-rotate-2' },
      { top: 'Private Routes', bottom: 'Auth-Protected Views', rotateClass: 'rotate-2' },
    ],
    queueItems: [
      { title: 'Organizer Workspace', status: 'Role Verified', statusBg: 'bg-[#ECFDF5] text-[#047857]' },
      { title: 'Team Coordinator View', status: 'Team Scoped', statusBg: 'bg-[#F3E8FF] text-[#6D28D9]' },
      { title: 'Participant Portal', status: 'Session Protected', statusBg: 'bg-[#DBEAFE] text-[#1D4ED8]' },
    ],
  },
  public: {
    label: 'Public Site',
    headline: 'Customizable Public Festival Portal',
    progressBars: [
      { label: 'Themes', badge: 'Visual', pct: 95, color: 'bg-[#F59E0B]', pillBg: 'bg-[#FEF3C7] text-[#B45309]' },
      { label: 'Mobile', badge: 'Responsive', pct: 98, color: 'bg-[#0D9488]', pillBg: 'bg-[#CCFBF1] text-[#0F766E]' },
      { label: 'Locales', badge: 'EN/ML/AR', pct: 92, color: 'bg-[#4F46E5]', pillBg: 'bg-[#EEF2FF] text-[#3730A3]' },
    ],
    kpis: [
      { value: 'Visual', label: 'Builder', dotColor: 'bg-[#F59E0B]' },
      { value: 'RTL', label: 'Ready', dotColor: 'bg-[#4F46E5]' },
      { value: 'Live', label: 'Results', dotColor: 'bg-[#0D9488]' },
    ],
    chartTitle: 'Public Engagement & Result Views',
    chartBadge: 'Responsive Across Devices',
    highlightTitle: 'Brand Customization',
    highlightSubtitle: 'Colors, typography & sections',
    highlightPills: [
      { top: 'Section Visibility', bottom: 'Show or Hide Blocks', rotateClass: '-rotate-2' },
      { top: 'Result Posters', bottom: 'Template-Based Cards', rotateClass: 'rotate-2' },
    ],
    queueItems: [
      { title: 'Public Leaderboard', status: 'Live Display', statusBg: 'bg-[#FEF3C7] text-[#B45309]' },
      { title: 'Event Schedule & Stages', status: 'Mobile Friendly', statusBg: 'bg-[#ECFDF5] text-[#047857]' },
      { title: 'Curated Photo Gallery', status: 'Theme Matched', statusBg: 'bg-[#EEF2FF] text-[#4338CA]' },
    ],
  },
};

export function HeroPlatformVisual() {
  const [activeTab, setActiveTab] = useState<ConsoleTab>('overview');
  const current = TAB_DATA[activeTab];

  return (
    <div className="relative w-full pb-6">
      {/* Floating micro badge (top-right) */}
      <div
        className={`${styles.floatSecondary} hidden sm:flex items-center gap-2 absolute -top-5 -right-3 z-20 rounded-2xl border border-[#C7D2FE] bg-[#F8FAFF]/95 backdrop-blur-md px-3.5 py-2 shadow-[0_14px_30px_-10px_rgba(79,70,229,0.28)]`}
      >
        <span className="h-2.5 w-2.5 rounded-full bg-[#14B8A6] animate-pulse" aria-hidden="true" />
        <span className="text-xs font-semibold text-[#1E1B4B]">Cloud-Synced Web Platform</span>
      </div>

      {/* Floating micro badge (bottom-right) */}
      <div
        className={`${styles.floatPrimary} hidden sm:flex items-center gap-2.5 absolute -bottom-1 right-4 z-20 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB]/95 backdrop-blur-md px-3.5 py-2 shadow-[0_16px_32px_-12px_rgba(245,158,11,0.32)]`}
      >
        <span className="h-7 w-7 rounded-lg bg-[#F59E0B] text-white inline-flex items-center justify-center">
          <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <div>
          <p className="text-[11px] font-bold text-[#78350F] leading-none">Configurable Suite</p>
          <p className="text-[10px] font-medium text-[#B45309] mt-0.5">Schools &amp; Colleges</p>
        </div>
      </div>

      {/* Main Light-Theme Interactive Platform Preview Card */}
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
                <p className="text-[11px] text-[#475569]">Select a pillar to explore platform capabilities</p>
              </div>
            </div>

            <div
              role="tablist"
              aria-label="FESTIO platform architecture preview tabs"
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

          {/* Capability Pills + KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
            <div className="sm:col-span-6 grid grid-cols-1 min-[420px]:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3 gap-2">
              {current.progressBars.map((bar) => (
                <div
                  key={bar.label}
                  className="rounded-xl border border-[#E0E7FF] bg-[#FFFFFF]/90 p-2.5 min-w-0 overflow-hidden"
                >
                  <div className="flex items-center justify-between gap-1 min-w-0">
                    <span className={`inline-block max-w-full truncate text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${bar.pillBg}`}>
                      {bar.badge}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[10px] font-semibold text-[#475569] leading-tight truncate">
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

          {/* 3-Column Bento Architecture Preview */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
            <div className="sm:col-span-4 rounded-2xl border border-[#DCE4F7] bg-[#F3F6FF] p-3 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-[#1E1B4B]">Platform Views</span>
                <Layers className="h-3.5 w-3.5 text-[#4F46E5]" aria-hidden="true" />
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
                <span>Setup</span>
                <span>Operations</span>
                <span>Public Site</span>
              </div>
            </div>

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
                    Suite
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

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 pb-2 text-[11px] text-[#475569]">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Users className="h-3.5 w-3.5 text-[#4F46E5]" aria-hidden="true" />
              Role-scoped portals for festival organizers, coordinators, judges, and participants
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
