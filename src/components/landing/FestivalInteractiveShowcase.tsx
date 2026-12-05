'use client';

import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  Image as ImageIcon,
  Languages,
  LayoutTemplate,
  Layers,
  Mic2,
  Palette,
  QrCode,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  Type,
  Users,
} from 'lucide-react';
import { RevealSection } from './RevealSection';
import styles from './landing.module.css';

/* -------------------------------------------------------------------------- */
/* 1. Dribbble-style Hanging / Connected Floating Tags                        */
/* -------------------------------------------------------------------------- */

const HANGING_TAGS = [
  {
    label: 'Teams Registered',
    sub: 'Auto chest numbers',
    bg: 'bg-[#EEF2FF] border-[#C7D2FE] text-[#3730A3]',
    dot: 'bg-[#4F46E5]',
    lineH: 'h-10 sm:h-12',
    motion: styles.hangTagLeft,
  },
  {
    label: 'Stage 2 Check-In Done',
    sub: 'QR pass verified',
    bg: 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]',
    dot: 'bg-[#10B981]',
    lineH: 'h-16 sm:h-20',
    motion: styles.hangTagRight,
  },
  {
    label: 'Judge Marks Locked',
    sub: 'Zero math mistakes',
    bg: 'bg-[#F5F3FF] border-[#DDD6FE] text-[#5B21B6]',
    dot: 'bg-[#7C3AED]',
    lineH: 'h-9 sm:h-14',
    motion: styles.hangTagLeft,
  },
  {
    label: 'Results & Posters Live',
    sub: 'Auto-generated posters',
    bg: 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]',
    dot: 'bg-[#F59E0B]',
    lineH: 'h-14 sm:h-20',
    motion: styles.hangTagRight,
  },
  {
    label: 'Top Scorers Updated',
    sub: 'Points auto-tallied',
    bg: 'bg-[#FFF1F2] border-[#FECDD3] text-[#9F1239]',
    dot: 'bg-[#F43F5E]',
    lineH: 'h-10 sm:h-12',
    motion: styles.hangTagLeft,
  },
] as const;

export function HangingFestTagsSection() {
  return (
    <section className={`${styles.tintedSectionMint} border-y border-[#D1FAE5] py-16 lg:py-24 overflow-hidden`}>
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <RevealSection>
          <div className="rounded-3xl border border-[#C7D2FE] bg-gradient-to-br from-[#F5F7FF] via-[#EEF4FF] to-[#ECFDF8] p-7 sm:p-10 lg:p-12 shadow-[0_24px_60px_-28px_rgba(79,70,229,0.22)] relative overflow-hidden">
            {/* Soft colored blobs */}
            <div
              className="absolute -top-16 -right-12 h-52 w-52 rounded-full bg-[radial-gradient(circle,rgba(99,102,241,0.18)_0%,transparent_70%)] pointer-events-none"
              aria-hidden="true"
            />
            <div
              className="absolute -bottom-16 left-1/3 h-48 w-48 rounded-full bg-[radial-gradient(circle,rgba(20,184,166,0.16)_0%,transparent_70%)] pointer-events-none"
              aria-hidden="true"
            />

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E0E7FF] px-3 py-1 text-xs font-semibold text-[#3730A3]">
                  <Sparkles className="h-3.5 w-3.5 text-[#4F46E5]" aria-hidden="true" />
                  No More Chaos on Fest Day
                </span>
                <h2 className="mt-4 text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] leading-[1.13] text-balance">
                  Every Moving Part Stays Perfectly in Sync.
                </h2>
                <p className="mt-4 text-base leading-relaxed text-[#475569]">
                  Normally, organizers juggle WhatsApp groups, paper slips, and Excel sheets.
                  With FESTIO, registrations, stage check-ins, judge scores, and live results stay
                  connected automatically.
                </p>
              </div>

              {/* Hanging Connected Tag Network */}
              <div className="lg:col-span-7">
                <div className="relative rounded-2xl border border-[#DCE4F7] bg-[#F8FAFF]/80 px-4 pb-8 pt-2 overflow-hidden">
                  {/* Top luminous rail */}
                  <div
                    className="mx-auto h-[2px] w-11/12 rounded-full bg-gradient-to-r from-[#818CF8] via-[#14B8A6] to-[#F59E0B] opacity-70"
                    aria-hidden="true"
                  />

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-1">
                    {HANGING_TAGS.map((tag, idx) => (
                      <div
                        key={tag.label}
                        className={`flex flex-col items-center ${idx === 4 ? 'col-span-2 sm:col-span-1' : ''}`}
                      >
                        {/* Glowing anchor node + vertical tether line */}
                        <span
                          className={`h-2.5 w-2.5 -mt-1.5 rounded-full ${tag.dot} ${styles.nodePulse}`}
                          aria-hidden="true"
                        />
                        <div
                          className={`w-[2px] ${tag.lineH} bg-gradient-to-b from-[#94A3B8]/60 to-transparent`}
                          aria-hidden="true"
                        />

                        {/* Hanging tilted pill */}
                        <div
                          className={`${tag.motion} ${tag.bg} rounded-2xl border px-3.5 py-2.5 shadow-[0_12px_24px_-12px_rgba(15,23,42,0.16)] text-center max-w-[190px] w-full`}
                        >
                          <p className="text-xs font-bold leading-tight">{tag.label}</p>
                          <p className="text-[11px] opacity-80 mt-0.5">{tag.sub}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </RevealSection>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Dribbble-style Animated Circuit Flow -> Central FESTIO Hub              */
/* -------------------------------------------------------------------------- */

const WORKFLOW_NODES = [
  {
    id: 'teams',
    step: '01',
    title: 'Team Registration',
    short: 'Managers register students online & download digital ID cards.',
    detail:
      'Share a single invite link with each team or institution. Managers add participants, assign categories, and generate QR ID cards without calling the admin desk.',
    icon: Users,
    badgeClass: 'bg-[#EEF2FF] text-[#4F46E5] border-[#C7D2FE]',
    ringClass: 'ring-[#4F46E5]',
  },
  {
    id: 'greenroom',
    step: '02',
    title: 'Green Room & Codes',
    short: 'Scan QR passes and assign secret chest codes in 2 seconds.',
    detail:
      'Volunteers check participants in as they arrive backstage. FESTIO automatically allocates secret code letters so judges score fairly without knowing names or teams.',
    icon: QrCode,
    badgeClass: 'bg-[#CCFBF1] text-[#0F766E] border-[#99F6E4]',
    ringClass: 'ring-[#0D9488]',
  },
  {
    id: 'judging',
    step: '03',
    title: 'Blind Judge Scoring',
    short: 'Judges score on phone or tablet; ranks & ties calculate instantly.',
    detail:
      'Each judge logs in with a secure event access code, enters marks for each code letter, and submits. Tabulation sheets and grades lock automatically.',
    icon: ClipboardCheck,
    badgeClass: 'bg-[#F3E8FF] text-[#7C3AED] border-[#DDD6FE]',
    ringClass: 'ring-[#7C3AED]',
  },
  {
    id: 'results',
    step: '04',
    title: 'Live Results & Posters',
    short: 'Publish standings, top scorers & instant winner posters.',
    detail:
      'Once approved, results appear immediately on your live festival website alongside auto-generated winner posters.',
    icon: Trophy,
    badgeClass: 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]',
    ringClass: 'ring-[#F59E0B]',
  },
] as const;

export function WorkflowCircuitSection() {
  const [selectedId, setSelectedId] = useState<string>('teams');
  const activeNode = WORKFLOW_NODES.find((n) => n.id === selectedId) ?? WORKFLOW_NODES[0];

  return (
    <section id="workflow" className={`scroll-mt-20 ${styles.tintedSectionIndigo} py-20 lg:py-28`}>
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <RevealSection>
          <div className="text-center max-w-2xl mx-auto">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E0E7FF] px-3.5 py-1 text-xs font-semibold text-[#3730A3]">
              Connected Fest Flow
            </span>
            <h2 className="mt-4 text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] leading-[1.14] text-balance">
              Everything Connects Into One Live Festival Hub.
            </h2>
            <p className="mt-3 text-base text-[#475569]">
              Click any stage below to see how smoothly data flows from team signup to the victory
              podium.
            </p>
          </div>
        </RevealSection>

        <RevealSection delayMs={80}>
          <div className="mt-12 rounded-3xl border border-[#C7D2FE] bg-[#F8FAFF]/90 p-6 sm:p-10 shadow-[0_24px_60px_-26px_rgba(79,70,229,0.22)]">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              {/* Left 2x2 Step Nodes */}
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 relative z-10">
                {WORKFLOW_NODES.map((node) => {
                  const Icon = node.icon;
                  const isActive = node.id === selectedId;
                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => setSelectedId(node.id)}
                      onMouseEnter={() => setSelectedId(node.id)}
                      className={`text-left rounded-2xl border p-5 transition-all duration-200 cursor-pointer ${
                        isActive
                          ? `bg-[#FFFFFF] border-transparent ring-2 ${node.ringClass} -translate-y-0.5 shadow-[0_18px_36px_-16px_rgba(79,70,229,0.28)]`
                          : 'bg-[#F1F5FF]/85 border-[#DCE4F7] hover:bg-[#FFFFFF] hover:-translate-y-0.5'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${node.badgeClass}`}
                        >
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <span className="text-xs font-bold text-[#64748B] tabular-nums">
                          Step {node.step}
                        </span>
                      </div>
                      <h3 className="mt-4 text-base font-bold text-[#0F172A]">{node.title}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">{node.short}</p>
                    </button>
                  );
                })}
              </div>

              {/* Center Animated SVG Traces + Right Glowing FESTIO Live Core */}
              <div className="lg:col-span-5 flex flex-col items-center justify-center relative">
                {/* Animated SVG Signal Paths (visible on desktop) */}
                <svg
                  viewBox="0 0 220 120"
                  className="hidden lg:block w-full max-w-[220px] h-24 -mb-2"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="traceGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#6366F1" />
                      <stop offset="50%" stopColor="#14B8A6" />
                      <stop offset="100%" stopColor="#2563EB" />
                    </linearGradient>
                  </defs>
                  {/* Base quiet lines */}
                  <path d="M 10 20 H 95 V 60 H 210" fill="none" stroke="#CBD5E1" strokeWidth="2.5" />
                  <path d="M 10 100 H 95 V 60 H 210" fill="none" stroke="#CBD5E1" strokeWidth="2.5" />
                  {/* Animated glowing signal pulses */}
                  <path
                    d="M 10 20 H 95 V 60 H 210"
                    fill="none"
                    stroke="url(#traceGrad)"
                    strokeWidth="3"
                    strokeLinecap="round"
                    className={styles.circuitTraceFlow}
                  />
                  <path
                    d="M 10 100 H 95 V 60 H 210"
                    fill="none"
                    stroke="url(#traceGrad)"
                    strokeWidth="3"
                    strokeLinecap="round"
                    className={styles.circuitTraceFlowSlow}
                  />
                </svg>

                {/* Central Luminous Hub */}
                <div
                  className={`${styles.hubAura} w-full rounded-3xl bg-gradient-to-br from-[#4F46E5] via-[#2563EB] to-[#0D9488] p-6 text-white relative overflow-hidden`}
                >
                  <div
                    className={`${styles.sparkleRise} h-2 w-2 bg-white/70 bottom-3 left-8`}
                    aria-hidden="true"
                  />
                  <div
                    className={`${styles.sparkleRise} h-1.5 w-1.5 bg-[#FDE68A] bottom-5 right-10`}
                    style={{ animationDelay: '1.4s' }}
                    aria-hidden="true"
                  />

                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-[11px] font-semibold">
                      <span className="h-2 w-2 rounded-full bg-[#34D399] animate-pulse" />
                      FESTIO Live Core
                    </span>
                    <span className="text-xs font-bold text-blue-100">Step {activeNode.step}</span>
                  </div>

                  <h3 className="mt-4 text-xl font-bold tracking-tight">{activeNode.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-blue-50">{activeNode.detail}</p>

                  <div className="mt-5 pt-4 border-t border-white/20 flex items-center justify-between text-xs font-semibold text-blue-100">
                    <span>Syncs across every portal</span>
                    <CheckCircle2 className="h-4 w-4 text-[#6EE7B7]" aria-hidden="true" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </RevealSection>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Dribbble-style Vibrant Light Bento Grid ("All-in-One Capabilities")     */
/* -------------------------------------------------------------------------- */

export function BentoCapabilitiesSection() {
  return (
    <section id="features" className={`scroll-mt-20 ${styles.tintedSectionWarm} border-y border-[#FDE68A]/70 py-20 lg:py-28`}>
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <RevealSection>
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-semibold text-[#B45309]">
                Organizer Toolkit
              </span>
              <h2 className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] leading-[1.14] text-balance">
                Everything Needed to Host a Memorable Fest.
              </h2>
            </div>
            <p className="text-sm sm:text-base text-[#475569] max-w-sm">
              Built for coordinators, volunteers, judges, and students — clear from day one.
            </p>
          </div>
        </RevealSection>

        {/* 2x2 Asymmetric Bento Grid */}
        <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Card 1: Vibrant Gradient Intro Card with Rising Sparkles */}
          <RevealSection className="lg:col-span-5">
            <div className="h-full rounded-3xl bg-gradient-to-br from-[#4F46E5] via-[#3B82F6] to-[#0D9488] p-7 sm:p-8 text-white relative overflow-hidden flex flex-col justify-between shadow-[0_24px_54px_-22px_rgba(79,70,229,0.45)]">
              <div className={`${styles.sparkleRise} h-2 w-2 bg-white/75 bottom-6 left-10`} aria-hidden="true" />
              <div
                className={`${styles.sparkleRise} h-1.5 w-1.5 bg-[#FDE68A] bottom-10 right-14`}
                style={{ animationDelay: '1.2s' }}
                aria-hidden="true"
              />
              <div
                className={`${styles.sparkleRise} h-1.5 w-1.5 bg-white/60 bottom-4 right-1/3`}
                style={{ animationDelay: '2.5s' }}
                aria-hidden="true"
              />

              <div>
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm">
                  <Sparkles className="h-5 w-5 text-white" aria-hidden="true" />
                </span>
                <h3 className="mt-6 text-2xl sm:text-3xl font-bold leading-tight">
                  Your whole festival, simplified in one place.
                </h3>
                <p className="mt-3 text-sm sm:text-base leading-relaxed text-blue-50">
                  Launch your own branded festival website, manage dozens of stages, and publish
                  accurate results in seconds — without juggling spreadsheets.
                </p>
              </div>

              <div className="mt-8 flex flex-wrap gap-2">
                {['Branded Theme Builder', 'Malayalam & English', 'Multi-Stage Ready'].map((chip) => (
                  <span
                    key={chip}
                    className="rounded-full bg-white/20 backdrop-blur-sm px-3 py-1 text-xs font-semibold text-white"
                  >
                    {chip}
                  </span>
                ))}
              </div>
            </div>
          </RevealSection>

          {/* Card 2: Tilted Mini Scoreboard & Team Portal Preview */}
          <RevealSection delayMs={70} className="lg:col-span-7">
            <div className="h-full rounded-3xl border border-[#C7D2FE] bg-[#F5F7FF] p-7 sm:p-8 flex flex-col justify-between overflow-hidden relative shadow-[0_18px_42px_-22px_rgba(79,70,229,0.2)]">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
                <div className="sm:col-span-6">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E0E7FF] px-3 py-1 text-xs font-semibold text-[#3730A3]">
                    <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                    Live Team Standings
                  </span>
                  <h3 className="mt-4 text-xl sm:text-2xl font-bold text-[#0F172A]">
                    Automatic Points &amp; Championship Leaderboard
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#475569]">
                    Every time an event is published, team totals, category champions, and top
                    scorers update automatically on your public scoreboard.
                  </p>
                </div>

                {/* Tilted interactive scoreboard card */}
                <div className="sm:col-span-6">
                  <div className="rounded-2xl border border-[#DCE4F7] bg-[#FFFFFF] p-4 shadow-[0_18px_36px_-18px_rgba(15,23,42,0.18)] transform rotate-1 hover:rotate-0 transition-transform duration-300 space-y-2.5">
                    {[
                      { rank: '01', team: 'Phoenix House', pts: '248 pts', color: 'bg-[#FEF3C7] text-[#B45309]' },
                      { rank: '02', team: 'Orion Arts', pts: '231 pts', color: 'bg-[#EEF2FF] text-[#4338CA]' },
                      { rank: '03', team: 'Aurora Guild', pts: '219 pts', color: 'bg-[#CCFBF1] text-[#0F766E]' },
                    ].map((row) => (
                      <div
                        key={row.team}
                        className="flex items-center justify-between gap-2 rounded-xl bg-[#F8FAFF] border border-[#E2E8F0] px-3 py-2"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-lg ${row.color}`}>
                            #{row.rank}
                          </span>
                          <span className="text-xs font-bold text-[#0F172A]">{row.team}</span>
                        </div>
                        <span className="text-xs font-bold text-[#4F46E5] tabular-nums">{row.pts}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </RevealSection>

          {/* Card 3: Layered Poster Studio Showcase */}
          <RevealSection delayMs={120} className="lg:col-span-7">
            <div className="h-full rounded-3xl border border-[#A7F3D0] bg-[#ECFDF8] p-7 sm:p-8 flex flex-col justify-between overflow-hidden shadow-[0_18px_42px_-22px_rgba(13,148,136,0.2)]">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
                {/* Layered floating result cards */}
                <div className="sm:col-span-6 space-y-3 order-2 sm:order-1">
                  <div className="rounded-2xl border border-[#A7F3D0] bg-[#FFFFFF] p-4 shadow-sm -rotate-1 hover:rotate-0 transition-transform duration-300">
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[10px] font-bold text-[#B45309]">
                        1st Prize · A+ Grade
                      </span>
                      <Award className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
                    </div>
                    <p className="mt-2 text-sm font-bold text-[#0F172A]">Classical Vocal (Senior)</p>
                    <p className="text-xs text-[#475569] mt-0.5">Winner Poster Auto-Generated</p>
                  </div>

                  <div className="rounded-2xl border border-[#BAE6FD] bg-[#FFFFFF] p-3.5 shadow-sm translate-x-3 rotate-1 hover:rotate-0 transition-transform duration-300 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="h-8 w-8 rounded-xl bg-[#0D9488] text-white inline-flex items-center justify-center">
                        <Sparkles className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-xs font-bold text-[#0F172A]">Custom Result Posters</p>
                        <p className="text-[11px] text-[#475569]">Branded Winner Cards &amp; Templates</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="sm:col-span-6 order-1 sm:order-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#CCFBF1] px-3 py-1 text-xs font-semibold text-[#0F766E]">
                    <Award className="h-3.5 w-3.5" aria-hidden="true" />
                    Instant Result Posters
                  </span>
                  <h3 className="mt-4 text-xl sm:text-2xl font-bold text-[#0F172A]">
                    Designer-Ready Winner Posters in One Click
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#475569]">
                    No need to wait for a designer after every result. Generate crisp, branded
                    winner posters for every competition automatically.
                  </p>
                </div>
              </div>
            </div>
          </RevealSection>

          {/* Card 4: Public Showcase & Participant Portal */}
          <RevealSection delayMs={160} className="lg:col-span-5">
            <div className="h-full rounded-3xl border border-[#FDE68A] bg-gradient-to-br from-[#FFFBEB] via-[#FFF7ED] to-[#FFF1F2] p-7 sm:p-8 flex flex-col justify-between shadow-[0_18px_42px_-22px_rgba(245,158,11,0.22)]">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFE4E6] px-3 py-1 text-xs font-semibold text-[#BE123C]">
                  <Mic2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Participant &amp; Public Portal
                </span>
                <h3 className="mt-4 text-xl sm:text-2xl font-bold text-[#0F172A]">
                  A Live Festival Website Audience Loves
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#475569]">
                  Students check their stage timings, QR ID pass, and achievements, while parents
                  and guests follow live results and photo galleries from any phone.
                </p>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-2.5">
                {[
                  'Live Stage Schedule',
                  'Digital QR ID Cards',
                  'Result Search Finder',
                  'Curated Photo Gallery',
                ].map((feature) => (
                  <div
                    key={feature}
                    className="rounded-xl border border-[#FDE68A] bg-[#FFFFFF]/90 px-3 py-2.5 flex items-center gap-2"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#0D9488] shrink-0" aria-hidden="true" />
                    <span className="text-xs font-semibold text-[#0F172A]">{feature}</span>
                  </div>
                ))}
              </div>
            </div>
          </RevealSection>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 3b. Interactive Custom Public Page Builder Showcase                        */
/* -------------------------------------------------------------------------- */

type ThemePresetKey = 'royal' | 'emerald' | 'indigo';

const PUBLIC_THEME_PRESETS: Record<
  ThemePresetKey,
  {
    name: string;
    festTitle: string;
    subtitle: string;
    dotColor: string;
    bannerClass: string;
    pillClass: string;
    accentText: string;
  }
> = {
  royal: {
    name: 'Maroon & Gold',
    festTitle: 'School Kalolsavam & Arts Fest',
    subtitle: 'Campus Arts & Literary Festival',
    dotColor: 'bg-[#BE123C]',
    bannerClass: 'from-[#FFE4E6] via-[#FFF1F2] to-[#FEF3C7] border-[#FECDD3]',
    pillClass: 'bg-[#BE123C] text-white',
    accentText: 'text-[#9F1239]',
  },
  emerald: {
    name: 'Emerald Youth',
    festTitle: 'Kalolsavam Fest',
    subtitle: 'Inter-College Cultural Showcase',
    dotColor: 'bg-[#0D9488]',
    bannerClass: 'from-[#CCFBF1] via-[#ECFDF5] to-[#E0F2FE] border-[#99F6E4]',
    pillClass: 'bg-[#0D9488] text-white',
    accentText: 'text-[#0F766E]',
  },
  indigo: {
    name: 'Royal Indigo',
    festTitle: 'Radiance Arts Meet',
    subtitle: 'Annual Stage & Literary Edition',
    dotColor: 'bg-[#4F46E5]',
    bannerClass: 'from-[#E0E7FF] via-[#EEF2FF] to-[#F3E8FF] border-[#C7D2FE]',
    pillClass: 'bg-[#4F46E5] text-white',
    accentText: 'text-[#3730A3]',
  },
};

const BUILDER_SECTIONS = [
  { id: 'standings', label: 'Team Standings', icon: Trophy },
  { id: 'results', label: 'Live Results', icon: Award },
  { id: 'posters', label: 'Winner Posters', icon: Sparkles },
  { id: 'gallery', label: 'Photo Gallery', icon: ImageIcon },
] as const;

export function PublicPageBuilderShowcase() {
  const [preset, setPreset] = useState<ThemePresetKey>('royal');
  const [enabledSections, setEnabledSections] = useState<Record<string, boolean>>({
    standings: true,
    results: true,
    posters: true,
    gallery: true,
  });

  const activeTheme = PUBLIC_THEME_PRESETS[preset];

  const toggleSection = (id: string) => {
    setEnabledSections((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      // Ensure at least one block stays visible in the live preview
      if (!Object.values(next).some(Boolean)) return prev;
      return next;
    });
  };

  return (
    <section
      id="public-site"
      className={`scroll-mt-20 ${styles.tintedSectionMint} border-b border-[#BAE6FD] py-20 lg:py-28`}
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <RevealSection>
          <div className="rounded-3xl border border-[#BAE6FD] bg-gradient-to-br from-[#F8FAFF] via-[#F0F9FF] to-[#ECFDF8] p-7 sm:p-10 lg:p-12 shadow-[0_24px_60px_-26px_rgba(37,99,235,0.2)]">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              {/* Left Copy + Interactive Controls */}
              <div className="lg:col-span-6">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DBEAFE] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
                  <LayoutTemplate className="h-3.5 w-3.5" aria-hidden="true" />
                  Custom Public Festival Website
                </span>
                <h2 className="mt-4 text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] leading-[1.13] text-balance">
                  Custom-Build Your Own Public Festival Page — No Coding Needed.
                </h2>
                <p className="mt-4 text-base leading-relaxed text-[#475569]">
                  Every festival gets a customizable public website you can design yourself. Pick
                  your brand colors, hero banner, typography, and Malayalam or English labels, and
                  choose which live sections your audience sees.
                </p>

                {/* Feature highlights */}
                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { icon: Palette, text: 'Custom colors, logos & hero banners' },
                    { icon: SlidersHorizontal, text: 'Show, hide & reorder page sections' },
                    { icon: Type, text: 'Custom festival & poster fonts' },
                    { icon: Languages, text: 'Bilingual Malayalam & English site' },
                  ].map((feat) => {
                    const Icon = feat.icon;
                    return (
                      <div
                        key={feat.text}
                        className="flex items-center gap-2.5 rounded-xl border border-[#DCE4F7] bg-[#FFFFFF]/90 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-[#0F172A]"
                      >
                        <Icon className="h-4 w-4 text-[#4F46E5] shrink-0" aria-hidden="true" />
                        <span>{feat.text}</span>
                      </div>
                    );
                  })}
                </div>

                {/* Interactive Theme Switcher */}
                <div className="mt-7 pt-6 border-t border-[#DCE4F7] space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                    Try Customizing the Live Preview:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(Object.keys(PUBLIC_THEME_PRESETS) as ThemePresetKey[]).map((key) => {
                      const item = PUBLIC_THEME_PRESETS[key];
                      const isActive = preset === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setPreset(key)}
                          className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold border transition-all cursor-pointer ${
                            isActive
                              ? 'bg-[#FFFFFF] border-[#4F46E5] text-[#0F172A] ring-2 ring-[#4F46E5]/20 shadow-xs'
                              : 'bg-[#F1F5FF] border-[#DCE4F7] text-[#475569] hover:bg-[#FFFFFF]'
                          }`}
                        >
                          <span className={`h-2.5 w-2.5 rounded-full ${item.dotColor}`} aria-hidden="true" />
                          {item.name}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {BUILDER_SECTIONS.map((sec) => {
                      const active = enabledSections[sec.id];
                      return (
                        <button
                          key={sec.id}
                          type="button"
                          onClick={() => toggleSection(sec.id)}
                          aria-pressed={active}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border transition-all cursor-pointer ${
                            active
                              ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                              : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#94A3B8] line-through'
                          }`}
                        >
                          <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                          {sec.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right Live Public Page Preview Browser Frame */}
              <div className="lg:col-span-6">
                <div className="rounded-3xl border border-[#C7D2FE] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_24px_56px_-22px_rgba(79,70,229,0.26)]">
                  {/* Browser top chrome */}
                  <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#E2E8F0]">
                    <div className="flex items-center gap-1.5" aria-hidden="true">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#FDA4AF]" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#FCD34D]" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#6EE7B7]" />
                    </div>
                    <span className="rounded-full bg-[#F1F5FF] border border-[#DCE4F7] px-3 py-1 text-[11px] font-semibold text-[#475569]">
                      yourfest.festio.app / public
                    </span>
                    <span className="text-[10px] font-bold text-[#0D9488] bg-[#CCFBF1] px-2 py-0.5 rounded-full">
                      Theme Builder
                    </span>
                  </div>

                  {/* Dynamic Hero Banner inside Preview */}
                  <div
                    className={`mt-4 rounded-2xl border bg-gradient-to-br ${activeTheme.bannerClass} p-5 transition-all duration-300`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${activeTheme.pillClass}`}>
                        Official Public Portal
                      </span>
                      <span className={`text-[11px] font-semibold ${activeTheme.accentText}`}>
                        Live Edition
                      </span>
                    </div>
                    <h3 className="mt-3 text-xl font-bold text-[#0F172A]">{activeTheme.festTitle}</h3>
                    <p className={`text-xs font-medium mt-0.5 ${activeTheme.accentText}`}>
                      {activeTheme.subtitle}
                    </p>
                  </div>

                  {/* Toggled Public Sections Grid */}
                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {BUILDER_SECTIONS.filter((sec) => enabledSections[sec.id]).map((sec) => {
                      const Icon = sec.icon;
                      return (
                        <div
                          key={sec.id}
                          className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFF] p-3.5 flex items-center gap-3 transition-all duration-200"
                        >
                          <span
                            className={`h-9 w-9 rounded-xl inline-flex items-center justify-center shrink-0 ${activeTheme.pillClass}`}
                          >
                            <Icon className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <div>
                            <p className="text-xs font-bold text-[#0F172A]">{sec.label}</p>
                            <p className="text-[11px] text-[#475569]">Visible on public page</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </RevealSection>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Dribbble-style Staggered Tilted Squircle Cards ("Festival Formats")     */
/* -------------------------------------------------------------------------- */

const FESTIVAL_FORMATS = [
  {
    title: 'School Kalolsavam & Arts Fest',
    desc: 'Stage & off-stage items, secret codes, grades, and team points.',
    icon: Sparkles,
    tilt: '-rotate-2',
    iconBg: 'from-[#4F46E5] to-[#2563EB]',
    cardBg: 'bg-[#F5F7FF] border-[#C7D2FE]',
  },
  {
    title: 'College Youth Fests',
    desc: 'Department competitions, multi-stage queues, and live standings.',
    icon: GraduationCap,
    tilt: 'rotate-2',
    iconBg: 'from-[#0D9488] to-[#14B8A6]',
    cardBg: 'bg-[#ECFDF8] border-[#A7F3D0]',
  },
  {
    title: 'School Competitions',
    desc: 'Sub-junior to senior categories with strict eligibility rules.',
    icon: Users,
    tilt: '-rotate-1',
    iconBg: 'from-[#F59E0B] to-[#EA580C]',
    cardBg: 'bg-[#FFFBEB] border-[#FDE68A]',
  },
  {
    title: 'Cultural & Literary',
    desc: 'Elocution, music, fine arts, and bilingual Malayalam/English portals.',
    icon: Award,
    tilt: 'rotate-2',
    iconBg: 'from-[#7C3AED] to-[#EC4899]',
    cardBg: 'bg-[#FDF4FF] border-[#F5D0FE]',
  },
  {
    title: 'Multi-Campus Editions',
    desc: 'Separate fest portals and custom themes under one platform.',
    icon: Layers,
    tilt: '-rotate-2',
    iconBg: 'from-[#2563EB] to-[#06B6D4]',
    cardBg: 'bg-[#F0F9FF] border-[#BAE6FD]',
  },
] as const;

export function FestivalFormatsGrid() {
  return (
    <section id="formats" className={`scroll-mt-20 ${styles.tintedSectionLavender} py-20 lg:py-28`}>
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <RevealSection>
          <div className="text-center max-w-2xl mx-auto">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E0E7FF] px-3.5 py-1 text-xs font-semibold text-[#3730A3]">
              Built for Every Scale
            </span>
            <h2 className="mt-4 text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] leading-[1.14] text-balance">
              Made for Every Kind of Festival.
            </h2>
            <p className="mt-3 text-base text-[#475569]">
              Whether you host 150 students or 5,000 participants across 10 stages, FESTIO adapts
              to your rules and branding.
            </p>
          </div>
        </RevealSection>

        {/* Staggered 5-card grid with subtle Dribbble-inspired tilt */}
        <div className="mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
          {FESTIVAL_FORMATS.map((fmt, idx) => {
            const Icon = fmt.icon;
            return (
              <RevealSection key={fmt.title} delayMs={idx * 65}>
                <article
                  className={`${fmt.cardBg} ${fmt.tilt} hover:rotate-0 hover:-translate-y-2 transition-all duration-300 h-full rounded-3xl border p-6 flex flex-col items-start shadow-[0_16px_36px_-22px_rgba(15,23,42,0.2)]`}
                >
                  <div
                    className={`h-12 w-12 rounded-2xl bg-gradient-to-br ${fmt.iconBg} text-white inline-flex items-center justify-center shadow-md`}
                  >
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <h3 className="mt-5 text-base font-bold text-[#0F172A]">{fmt.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#475569]">{fmt.desc}</p>
                </article>
              </RevealSection>
            );
          })}
        </div>
      </div>
    </section>
  );
}
