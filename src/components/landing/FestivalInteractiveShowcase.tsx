import React from 'react';
import {
  Award,
  CheckCircle2,
  Globe,
  GraduationCap,
  Layers,
  Mic2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { RevealSection } from './RevealSection';
import styles from './landing.module.css';

export { WorkflowCircuitSection } from './WorkflowCircuitSection';
export { PublicPageBuilderShowcase } from './PublicPageBuilderShowcase';

/* -------------------------------------------------------------------------- */
/* 1. Hanging / Connected Floating Tags (Server Component)                    */
/* -------------------------------------------------------------------------- */

const HANGING_TAGS = [
  {
    label: 'Isolated Environments',
    sub: 'Dedicated fest portals',
    bg: 'bg-[#EEF2FF] border-[#C7D2FE] text-[#3730A3]',
    dot: 'bg-[#4F46E5]',
    lineH: 'h-10 sm:h-12',
    motion: styles.hangTagLeft,
  },
  {
    label: 'Responsive Web UI',
    sub: 'Desktop & mobile ready',
    bg: 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]',
    dot: 'bg-[#10B981]',
    lineH: 'h-16 sm:h-20',
    motion: styles.hangTagRight,
  },
  {
    label: 'Role-Based Access',
    sub: 'Scoped portal security',
    bg: 'bg-[#F5F3FF] border-[#DDD6FE] text-[#5B21B6]',
    dot: 'bg-[#7C3AED]',
    lineH: 'h-9 sm:h-14',
    motion: styles.hangTagLeft,
  },
  {
    label: 'Custom Brand Themes',
    sub: 'Visual site builder',
    bg: 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]',
    dot: 'bg-[#F59E0B]',
    lineH: 'h-14 sm:h-20',
    motion: styles.hangTagRight,
  },
  {
    label: 'Multilingual Portals',
    sub: 'EN, ML & AR public sites',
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
                  Unified Architecture
                </span>
                <h2 className="mt-4 text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] leading-[1.13] text-balance">
                  One Platform Where Every Portal Stays Aligned.
                </h2>
                <p className="mt-4 text-base leading-relaxed text-[#475569]">
                  Replace fragmented tools and manual coordination with cohesive Festival Management
                  Software. Institution branding, event configurations, participant portals, and
                  public showcases stay synchronized in a single cloud environment.
                </p>
              </div>

              <div className="lg:col-span-7">
                <div className="relative rounded-2xl border border-[#DCE4F7] bg-[#F8FAFF]/80 px-4 pb-8 pt-2 overflow-hidden">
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
                        <span
                          className={`h-2.5 w-2.5 -mt-1.5 rounded-full ${tag.dot} ${styles.nodePulse}`}
                          aria-hidden="true"
                        />
                        <div
                          className={`w-[2px] ${tag.lineH} bg-gradient-to-b from-[#94A3B8]/60 to-transparent`}
                          aria-hidden="true"
                        />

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
/* 2. Vibrant Light Bento Grid ("Platform Capabilities") (Server Component)   */
/* -------------------------------------------------------------------------- */

export function BentoCapabilitiesSection() {
  return (
    <section id="features" className={`scroll-mt-20 ${styles.tintedSectionWarm} border-y border-[#FDE68A]/70 py-20 lg:py-28`}>
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <RevealSection>
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-semibold text-[#B45309]">
                Platform Capabilities
              </span>
              <h2 className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] leading-[1.14] text-balance">
                A Modern Festival Management Suite Built for Institutional Adaptability.
              </h2>
            </div>
            <p className="text-sm sm:text-base text-[#475569] max-w-sm">
              Structured portals and customizable public experiences designed for educational and
              cultural organizations.
            </p>
          </div>
        </RevealSection>

        <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-6">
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
                  One cohesive platform tailored to your institution.
                </h3>
                <p className="mt-3 text-sm sm:text-base leading-relaxed text-blue-50">
                  Deploy dedicated festival portals with institutional branding, flexible event
                  configurations, and responsive public pages built for students, families, and
                  organizers.
                </p>
              </div>

              <div className="mt-8 flex flex-wrap gap-2">
                {['Visual Theme Builder', 'EN / ML / AR Public Sites', 'Responsive Design'].map((chip) => (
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

          <RevealSection delayMs={70} className="lg:col-span-7">
            <div className="h-full rounded-3xl border border-[#C7D2FE] bg-[#F5F7FF] p-7 sm:p-8 flex flex-col justify-between overflow-hidden relative shadow-[0_18px_42px_-22px_rgba(79,70,229,0.2)]">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
                <div className="sm:col-span-6">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E0E7FF] px-3 py-1 text-xs font-semibold text-[#3730A3]">
                    <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                    Public Standings
                  </span>
                  <h3 className="mt-4 text-xl sm:text-2xl font-bold text-[#0F172A]">
                    Structured Championship &amp; Division Views
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#475569]">
                    Present published team standings, division summaries, and competition outcomes
                    clearly on your public festival portal with real-time cloud updates.
                  </p>
                </div>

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

          <RevealSection delayMs={120} className="lg:col-span-7">
            <div className="h-full rounded-3xl border border-[#A7F3D0] bg-[#ECFDF8] p-7 sm:p-8 flex flex-col justify-between overflow-hidden shadow-[0_18px_42px_-22px_rgba(13,148,136,0.2)]">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
                <div className="sm:col-span-6 space-y-3 order-2 sm:order-1">
                  <div className="rounded-2xl border border-[#A7F3D0] bg-[#FFFFFF] p-4 shadow-sm -rotate-1 hover:rotate-0 transition-transform duration-300">
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[10px] font-bold text-[#B45309]">
                        Published Result Card
                      </span>
                      <Award className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
                    </div>
                    <p className="mt-2 text-sm font-bold text-[#0F172A]">Classical Vocal (Senior)</p>
                    <p className="text-xs text-[#475569] mt-0.5">Formatted from festival templates</p>
                  </div>

                  <div className="rounded-2xl border border-[#BAE6FD] bg-[#FFFFFF] p-3.5 shadow-sm translate-x-3 rotate-1 hover:rotate-0 transition-transform duration-300 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="h-8 w-8 rounded-xl bg-[#0D9488] text-white inline-flex items-center justify-center">
                        <Sparkles className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-xs font-bold text-[#0F172A]">Brand-Matched Posters</p>
                        <p className="text-[11px] text-[#475569]">Customizable Result Templates</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="sm:col-span-6 order-1 sm:order-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#CCFBF1] px-3 py-1 text-xs font-semibold text-[#0F766E]">
                    <Award className="h-3.5 w-3.5" aria-hidden="true" />
                    Result Presentation
                  </span>
                  <h3 className="mt-4 text-xl sm:text-2xl font-bold text-[#0F172A]">
                    Consistent Winner Posters &amp; Public Directories
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#475569]">
                    Maintain visual consistency across every published announcement using
                    configurable poster templates, custom fonts, and searchable result directories.
                  </p>
                </div>
              </div>
            </div>
          </RevealSection>

          <RevealSection delayMs={160} className="lg:col-span-5">
            <div className="h-full rounded-3xl border border-[#FDE68A] bg-gradient-to-br from-[#FFFBEB] via-[#FFF7ED] to-[#FFF1F2] p-7 sm:p-8 flex flex-col justify-between shadow-[0_18px_42px_-22px_rgba(245,158,11,0.22)]">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFE4E6] px-3 py-1 text-xs font-semibold text-[#BE123C]">
                  <Mic2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Responsive Experience
                </span>
                <h3 className="mt-4 text-xl sm:text-2xl font-bold text-[#0F172A]">
                  Mobile-First Public &amp; Participant Access
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#475569]">
                  Designed for phones, tablets, and desktops so participants can view personal
                  profiles and event updates while audiences browse schedules and galleries smoothly.
                </p>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-2.5">
                {[
                  'Stage Schedules',
                  'Participant Portal',
                  'Results Directory',
                  'Photo Gallery',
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
/* 3. Platform Architecture & Specifications (Server Component)               */
/* -------------------------------------------------------------------------- */

const ARCHITECTURE_PILLARS = [
  {
    title: 'Isolated Festival Environments',
    description:
      'Run multiple festivals or annual editions under one unified Festival Management Platform — each provisioned with its own slug route, branding configuration, and isolated workspace.',
    icon: Layers,
    cardBg: 'bg-[#F5F7FF] border-[#C7D2FE]',
    iconBg: 'bg-[#4F46E5] text-white',
    tag: 'Environment Isolation',
    tagClass: 'bg-[#E0E7FF] text-[#3730A3]',
  },
  {
    title: 'Configurable Structure & Rules',
    description:
      'Adapt event categories, solo and group competitions, team structures, and festival settings to fit the specific guidelines of schools, colleges, and cultural committees.',
    icon: SlidersHorizontal,
    cardBg: 'bg-[#ECFDF8] border-[#A7F3D0]',
    iconBg: 'bg-[#0D9488] text-white',
    tag: 'Institutional Fit',
    tagClass: 'bg-[#CCFBF1] text-[#0F766E]',
  },
  {
    title: 'Security-First Portal Separation',
    description:
      'Protected authentication boundaries and role-based access control separate administrative operations from public festival pages, with private portals excluded from search indexing.',
    icon: ShieldCheck,
    cardBg: 'bg-[#FDF4FF] border-[#F5D0FE]',
    iconBg: 'bg-[#7C3AED] text-white',
    tag: 'Access Control',
    tagClass: 'bg-[#F3E8FF] text-[#6D28D9]',
  },
  {
    title: 'Modern Full-Stack Web Foundation',
    description:
      'Engineered with Next.js App Router, React, TypeScript, and cloud-backed real-time synchronization for responsive performance across mobile, tablet, and desktop browsers.',
    icon: Zap,
    cardBg: 'bg-[#FFFBEB] border-[#FDE68A]',
    iconBg: 'bg-[#F59E0B] text-white',
    tag: 'Web Architecture',
    tagClass: 'bg-[#FEF3C7] text-[#B45309]',
  },
] as const;

export function PlatformArchitectureSection() {
  return (
    <section
      id="architecture"
      className={`scroll-mt-20 ${styles.tintedSectionIndigo} border-b border-[#DCE4F7] py-20 lg:py-26`}
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <RevealSection>
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E0E7FF] px-3 py-1 text-xs font-semibold text-[#3730A3]">
                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                Platform Specifications &amp; Architecture
              </span>
              <h2 className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] leading-[1.14] text-balance">
                Modern Architecture Engineered for Institutional Reliability.
              </h2>
            </div>
            <p className="text-sm sm:text-base text-[#475569] max-w-md">
              Built as configurable Festival Management Software that adapts to diverse
              institutional structures, visual identities, and event schedules.
            </p>
          </div>
        </RevealSection>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-6">
          {ARCHITECTURE_PILLARS.map((pillar, idx) => {
            const Icon = pillar.icon;
            return (
              <RevealSection key={pillar.title} delayMs={idx * 65}>
                <article
                  className={`${pillar.cardBg} h-full rounded-3xl border p-6 sm:p-7 flex flex-col justify-between shadow-[0_14px_34px_-22px_rgba(15,23,42,0.18)]`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span
                        className={`h-11 w-11 rounded-2xl inline-flex items-center justify-center shadow-sm ${pillar.iconBg}`}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${pillar.tagClass}`}>
                        {pillar.tag}
                      </span>
                    </div>
                    <h3 className="mt-5 text-xl font-bold tracking-tight text-[#0F172A]">
                      {pillar.title}
                    </h3>
                    <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-[#475569]">
                      {pillar.description}
                    </p>
                  </div>
                </article>
              </RevealSection>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Staggered Tilted Squircle Cards ("Festival Formats") (Server Component) */
/* -------------------------------------------------------------------------- */

const FESTIVAL_FORMATS = [
  {
    title: 'School Arts & Kalolsavam Fests',
    desc: 'School Festival Management Software tailored for multi-category student arts and literary competitions.',
    icon: Sparkles,
    tilt: '-rotate-2',
    iconBg: 'from-[#4F46E5] to-[#2563EB]',
    cardBg: 'bg-[#F5F7FF] border-[#C7D2FE]',
  },
  {
    title: 'College Youth Festivals',
    desc: 'College Fest Management Software supporting inter-department schedules, stage coordination, and live standings.',
    icon: GraduationCap,
    tilt: 'rotate-2',
    iconBg: 'from-[#0D9488] to-[#14B8A6]',
    cardBg: 'bg-[#ECFDF8] border-[#A7F3D0]',
  },
  {
    title: 'Inter-Institutional Meets',
    desc: 'Adaptable divisions and configurable event structures for multi-school and zonal competitions.',
    icon: Users,
    tilt: '-rotate-1',
    iconBg: 'from-[#F59E0B] to-[#EA580C]',
    cardBg: 'bg-[#FFFBEB] border-[#FDE68A]',
  },
  {
    title: 'Cultural & Literary Programs',
    desc: 'Purpose-built public portals supporting English, Malayalam, and Arabic content across arts and literary events.',
    icon: Award,
    tilt: 'rotate-2',
    iconBg: 'from-[#7C3AED] to-[#EC4899]',
    cardBg: 'bg-[#FDF4FF] border-[#F5D0FE]',
  },
  {
    title: 'Multi-Edition Organizations',
    desc: 'Manage multiple festival editions with distinct visual themes and scoped access on one platform.',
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
              Built for Institutions
            </span>
            <h2 className="mt-4 text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] leading-[1.14] text-balance">
              Designed for Schools, Colleges &amp; Cultural Organizations.
            </h2>
            <p className="mt-3 text-base text-[#475569]">
              Whether organizing an annual school arts festival or a multi-stage college youth
              fest, FESTIO adapts cleanly to your institutional structure and brand identity.
            </p>
          </div>
        </RevealSection>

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
