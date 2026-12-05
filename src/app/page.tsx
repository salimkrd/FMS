import Link from 'next/link';
import type { Metadata } from 'next';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Layers,
  MonitorSmartphone,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { FestioLogo } from '@/components/brand/FestioLogo';
import { LandingHeader } from '@/components/landing/LandingHeader';
import { HeroPlatformVisual } from '@/components/landing/HeroPlatformVisual';
import {
  AdaptabilityShowcase,
  TechnologyArchitectureShowcase,
} from '@/components/landing/LandingInteractiveSections';
import {
  HeroStagger,
  HeroStaggerItem,
  RevealSection,
} from '@/components/landing/MotionPrimitives';
import { ContactEnquiryForm } from '@/components/landing/ContactEnquiryForm';
import { FESTIO_BRAND, FESTIO_CONTACT_CONFIG } from '@/lib/brand';
import styles from '@/components/landing/landing.module.css';

export const metadata: Metadata = {
  title: FESTIO_BRAND.metaTitle,
  description: FESTIO_BRAND.metaDescription,
  openGraph: {
    title: FESTIO_BRAND.metaTitle,
    description: FESTIO_BRAND.metaDescription,
    siteName: FESTIO_BRAND.name,
    type: 'website',
  },
};

const OVERVIEW_PILLARS = [
  {
    index: '01',
    title: 'Structured Software Foundation',
    description:
      'Consistent digital organization built to support institutional festival cycles without ad-hoc workarounds.',
  },
  {
    index: '02',
    title: 'Connected Web Environment',
    description:
      'Coherent application architecture engineered to accommodate evolving organizational scale and requirements.',
  },
  {
    index: '03',
    title: 'Independent Client Separation',
    description:
      'Dedicated deployments configured individually for participating institutions and their brand identity.',
  },
] as const;

const SECONDARY_SPECIFICATIONS = [
  {
    index: '03',
    title: 'Independent Client Architecture',
    description:
      'A shared, versioned application codebase designed for independently configured client installations with separate deployment environments and data infrastructure.',
    icon: Building2,
    accentClass: 'bg-[#172554]/8 text-[#172554]',
  },
  {
    index: '04',
    title: 'Responsive Web Experience',
    description:
      'A browser-based user experience engineered for clear readability and dependable access across desktop, laptop, tablet, and mobile viewports.',
    icon: MonitorSmartphone,
    accentClass: 'bg-[#2563EB]/10 text-[#2563EB]',
  },
  {
    index: '05',
    title: 'Controlled Access Architecture',
    description:
      'A security-conscious application structure built around structured access boundaries and protected server-side operations.',
    icon: ShieldCheck,
    accentClass: 'bg-[#14B8A6]/12 text-[#0D9488]',
  },
] as const;

const SECURITY_PRINCIPLES = [
  'Role-based access architecture.',
  'Protected application operations.',
  'Independent client environments.',
  'Structured authorization.',
  'Controlled deployment configuration.',
] as const;

const WHY_FESTIO_VALUES = [
  {
    index: '01',
    title: 'Unified Digital Foundation.',
    description:
      'Bring institutional festival coordination into a single, structured software environment designed for long-term clarity.',
  },
  {
    index: '02',
    title: 'Flexible Configuration.',
    description:
      'Adapt branding and supported operational parameters to match each organization without rebuilding core software.',
  },
  {
    index: '03',
    title: 'Modern Web Experience.',
    description:
      'Deliver a consistent, responsive browser experience tailored for desktop, laptop, tablet, and mobile access.',
  },
  {
    index: '04',
    title: 'Independent Client Environments.',
    description:
      'Maintain clean separation between client installations, deployment configurations, and underlying data infrastructure.',
  },
] as const;

export default function PlatformLandingPage() {
  return (
    <div
      id="top"
      className={`${styles.landingRoot} min-h-screen flex flex-col scroll-smooth`}
    >
        <LandingHeader />

        <main className="flex-1">
          {/* Hero Section — Editorial Split + Interactive Topology Explorer */}
          <section
            className={`${styles.heroBackdrop} relative overflow-hidden pt-12 pb-16 lg:pt-20 lg:pb-24`}
          >
            <div className="mx-auto max-w-6xl px-5 sm:px-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
                <HeroStagger className="lg:col-span-6">
                  <HeroStaggerItem>
                    <p className="text-sm font-medium text-[#2563EB]">
                      {FESTIO_BRAND.eyebrow}
                    </p>
                  </HeroStaggerItem>

                  <HeroStaggerItem>
                    <h1 className="mt-4 text-[clamp(2.35rem,4.3vw,3.75rem)] font-bold leading-[1.06] tracking-[-0.025em] text-[#14213D] text-balance">
                      {FESTIO_BRAND.tagline}
                    </h1>
                  </HeroStaggerItem>

                  <HeroStaggerItem>
                    <p className="mt-6 text-base sm:text-lg leading-relaxed text-[#64748B] max-w-xl">
                      Bring structure, coordination, and clarity to festival management with FESTIO —
                      a configurable digital platform designed for modern institutions and evolving
                      festival requirements.
                    </p>
                  </HeroStaggerItem>

                  <HeroStaggerItem>
                    <div className="mt-8 flex flex-wrap items-center gap-3.5">
                      <Link
                        href="/login"
                        className="group inline-flex items-center justify-center gap-2 h-12 px-6 rounded-lg bg-[#2563EB] text-sm font-semibold text-white hover:bg-[#1D4ED8] transition-colors shadow-[0_8px_22px_-8px_rgba(37,99,235,0.5)] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
                      >
                        Login
                        <ArrowRight
                          className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </Link>
                      <a
                        href="#contact"
                        className="inline-flex items-center justify-center h-12 px-6 rounded-lg border border-[#E2E8F0] bg-white text-sm font-semibold text-[#14213D] hover:bg-[#F1F5F9] hover:border-[#CBD5E1] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                      >
                        Contact
                      </a>
                    </div>
                  </HeroStaggerItem>

                  <HeroStaggerItem>
                    <div className="mt-10 pt-6 border-t border-[#E2E8F0] flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm font-medium text-[#14213D]">
                      <span>Configurable Identity</span>
                      <span className="text-[#94A3B8]" aria-hidden="true">
                        ·
                      </span>
                      <span>Unified Architecture</span>
                      <span className="text-[#94A3B8]" aria-hidden="true">
                        ·
                      </span>
                      <span>Isolated Deployments</span>
                    </div>
                  </HeroStaggerItem>
                </HeroStagger>

                <div className="lg:col-span-6">
                  <HeroPlatformVisual />
                </div>
              </div>
            </div>
          </section>

          {/* Product Introduction — Asymmetric Split + Ruled Ledger */}
          <section
            id="overview"
            className="scroll-mt-20 bg-white border-y border-[#E2E8F0] py-20 lg:py-28"
          >
            <div className="mx-auto max-w-6xl px-5 sm:px-8">
              <RevealSection>
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
                  <div className="lg:col-span-5">
                    <div className="inline-flex items-center gap-2.5">
                      <FestioLogo variant="icon" size="sm" />
                      <span className="text-sm font-medium text-[#2563EB]">
                        {FESTIO_BRAND.productName}
                      </span>
                    </div>
                    <h2 className="mt-4 text-3xl sm:text-4xl font-bold tracking-tight text-[#14213D] leading-[1.13] text-balance">
                      Technology That Brings Festival Management Together.
                    </h2>
                  </div>

                  <div className="lg:col-span-7">
                    <p className="text-base sm:text-lg leading-relaxed text-[#64748B]">
                      Every festival has its own identity, organizational structure, and operational
                      requirements. FESTIO provides a configurable digital foundation designed to
                      accommodate these differences through a structured and connected software
                      environment.
                    </p>

                    <div className="mt-10 border-t border-[#E2E8F0] divide-y divide-[#E2E8F0]">
                      {OVERVIEW_PILLARS.map((pillar) => (
                        <div
                          key={pillar.index}
                          className="py-5 grid grid-cols-12 gap-4 items-baseline"
                        >
                          <span className="col-span-2 sm:col-span-1 text-xs font-semibold text-[#2563EB] tabular-nums">
                            {pillar.index}
                          </span>
                          <div className="col-span-10 sm:col-span-11 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6">
                            <h3 className="sm:col-span-5 text-sm font-bold text-[#14213D]">
                              {pillar.title}
                            </h3>
                            <p className="sm:col-span-7 text-sm leading-relaxed text-[#64748B]">
                              {pillar.description}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </RevealSection>
            </div>
          </section>

          {/* Platform Specifications — Asymmetric High-Contrast Architectural Bento */}
          <section id="specifications" className="scroll-mt-20 bg-[#F7F9FC] py-20 lg:py-28">
            <div className="mx-auto max-w-6xl px-5 sm:px-8">
              <RevealSection>
                <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
                  <div className="max-w-2xl">
                    <p className="text-sm font-medium text-[#2563EB]">Platform Specifications</p>
                    <h2 className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-[#14213D] leading-[1.13] text-balance">
                      Engineered for Modern Festival Environments.
                    </h2>
                  </div>
                  <p className="text-sm text-[#64748B] max-w-sm">
                    Five foundational architectural principles governing every FESTIO deployment.
                  </p>
                </div>
              </RevealSection>

              <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                {/* 01 Featured Architectural Light Panel */}
                <RevealSection className="lg:col-span-7">
                  <article className="h-full rounded-2xl border border-[#E2E8F0] bg-white p-7 sm:p-8 flex flex-col justify-between transition-colors duration-200 hover:border-[#BFDBFE]">
                    <div>
                      <div className="flex items-center justify-between gap-4">
                        <span className="h-10 w-10 rounded-lg bg-[#2563EB]/10 text-[#2563EB] inline-flex items-center justify-center">
                          <Layers className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <span className="text-xs font-semibold text-[#64748B] tabular-nums">
                          01
                        </span>
                      </div>
                      <h3 className="mt-6 text-xl font-bold tracking-tight text-[#14213D]">
                        Modern Application Architecture
                      </h3>
                      <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-[#64748B] max-w-xl">
                        A contemporary web application foundation designed around structured software
                        architecture and modern frontend technologies.
                      </p>
                    </div>

                    {/* Crisp Geometric Schematic Footer inside Bento */}
                    <div
                      aria-hidden="true"
                      className="mt-8 pt-6 border-t border-[#E2E8F0] grid grid-cols-3 gap-3"
                    >
                      <div className="rounded-lg bg-[#F7F9FC] border border-[#E2E8F0] p-3">
                        <div className="h-1.5 w-8 rounded-full bg-[#172554]" />
                        <div className="mt-2 h-1.5 w-full rounded-full bg-[#E2E8F0]" />
                      </div>
                      <div className="rounded-lg bg-[#F7F9FC] border border-[#E2E8F0] p-3">
                        <div className="h-1.5 w-10 rounded-full bg-[#2563EB]" />
                        <div className="mt-2 h-1.5 w-4/5 rounded-full bg-[#E2E8F0]" />
                      </div>
                      <div className="rounded-lg bg-[#F7F9FC] border border-[#E2E8F0] p-3">
                        <div className="h-1.5 w-6 rounded-full bg-[#14B8A6]" />
                        <div className="mt-2 h-1.5 w-3/4 rounded-full bg-[#E2E8F0]" />
                      </div>
                    </div>
                  </article>
                </RevealSection>

                {/* 02 High-Contrast Deep Navy Panel */}
                <RevealSection delayMs={60} className="lg:col-span-5">
                  <article className="h-full rounded-2xl bg-[#172554] p-7 sm:p-8 text-white flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-4">
                        <span className="h-10 w-10 rounded-lg bg-white/10 text-[#14B8A6] inline-flex items-center justify-center">
                          <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <span className="text-xs font-semibold text-blue-200 tabular-nums">
                          02
                        </span>
                      </div>
                      <h3 className="mt-6 text-xl font-bold tracking-[0.005em] text-white">
                        Configurable Platform Environment
                      </h3>
                      <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-blue-100/85">
                        A flexible configuration approach that supports different institutional
                        identities, festival branding, and approved operational settings.
                      </p>
                    </div>

                    <div className="mt-8 pt-6 border-t border-white/12 flex items-center justify-between text-xs font-medium text-blue-200">
                      <span>Brand Tokens</span>
                      <span>·</span>
                      <span>Operational Settings</span>
                      <span>·</span>
                      <span>Shared Core</span>
                    </div>
                  </article>
                </RevealSection>

                {/* 03 - 05 Precision Lower Row */}
                {SECONDARY_SPECIFICATIONS.map((spec, idx) => {
                  const Icon = spec.icon;
                  return (
                    <RevealSection
                      key={spec.index}
                      delayMs={(idx + 2) * 55}
                      className="lg:col-span-4"
                    >
                      <article className="group h-full rounded-2xl border border-[#E2E8F0] bg-white p-7 flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:border-[#CBD5E1] hover:shadow-[0_14px_32px_-22px_rgba(23,37,84,0.16)]">
                        <div>
                          <div className="flex items-center justify-between gap-4">
                            <span
                              className={`h-10 w-10 rounded-lg inline-flex items-center justify-center ${spec.accentClass}`}
                            >
                              <Icon className="h-5 w-5" aria-hidden="true" />
                            </span>
                            <span className="text-xs font-semibold text-[#64748B] tabular-nums">
                              {spec.index}
                            </span>
                          </div>
                          <h3 className="mt-6 text-lg font-bold tracking-tight text-[#14213D]">
                            {spec.title}
                          </h3>
                          <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-[#64748B]">
                            {spec.description}
                          </p>
                        </div>
                      </article>
                    </RevealSection>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Adaptability & Customization — Interactive Blueprint Switcher */}
          <section className="bg-white border-y border-[#E2E8F0] py-20 lg:py-28">
            <div className="mx-auto max-w-6xl px-5 sm:px-8">
              <RevealSection>
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
                  <div className="lg:col-span-6">
                    <p className="text-sm font-medium text-[#0D9488]">
                      Adaptability &amp; Customization
                    </p>
                    <h2 className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-[#14213D] leading-[1.13] text-balance">
                      Designed to Adapt. Built to Evolve.
                    </h2>
                  </div>
                  <div className="lg:col-span-6">
                    <p className="text-base leading-relaxed text-[#64748B]">
                      FESTIO is designed to accommodate different festival identities and supported
                      operational requirements through configurable branding and installation-specific
                      settings.
                    </p>
                  </div>
                </div>

                <AdaptabilityShowcase />
              </RevealSection>
            </div>
          </section>

          {/* Technology Foundation — Interactive Stack Diagram & Ledger */}
          <section id="architecture" className="scroll-mt-20 bg-[#F7F9FC] py-20 lg:py-28">
            <div className="mx-auto max-w-6xl px-5 sm:px-8">
              <RevealSection>
                <div className="max-w-2xl">
                  <p className="text-sm font-medium text-[#2563EB]">Technology Foundation</p>
                  <h2 className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-[#14213D] leading-[1.13] text-balance">
                    Built on a Modern Technology Foundation.
                  </h2>
                  <p className="mt-4 text-base leading-relaxed text-[#64748B]">
                    FESTIO combines established web technologies and cloud-connected infrastructure to
                    provide a structured foundation for modern festival management.
                  </p>
                </div>

                <TechnologyArchitectureShowcase />
              </RevealSection>
            </div>
          </section>

          {/* Security & Reliability — Executive Deep Navy Contrast Band */}
          <section className={`${styles.navyGrid} bg-[#172554] text-white py-20 lg:py-28`}>
            <div className="mx-auto max-w-6xl px-5 sm:px-8">
              <RevealSection>
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
                  <div className="lg:col-span-5">
                    <FestioLogo variant="reversed" size="sm" />
                    <p className="mt-6 text-sm font-medium text-[#5EEAD4]">
                      Security &amp; Reliability
                    </p>
                    <h2 className="mt-3 text-3xl sm:text-4xl font-bold tracking-[0.005em] text-white leading-[1.13] text-balance">
                      Security and Control at the Foundation.
                    </h2>
                    <p className="mt-4 text-base leading-relaxed text-blue-100/80">
                      FESTIO incorporates structured authorization, protected application
                      operations, and installation-level separation to support dependable digital
                      environments.
                    </p>
                  </div>

                  <div className="lg:col-span-7">
                    <div className="rounded-2xl border border-white/15 bg-white/[0.04] divide-y divide-white/12">
                      {SECURITY_PRINCIPLES.map((principle, idx) => (
                        <div
                          key={principle}
                          className="px-6 py-5 flex items-center justify-between gap-4 transition-colors hover:bg-white/[0.04]"
                        >
                          <div className="flex items-center gap-3.5">
                            <CheckCircle2
                              className="h-5 w-5 text-[#14B8A6] shrink-0"
                              aria-hidden="true"
                            />
                            <p className="text-sm sm:text-base font-medium tracking-[0.005em] text-white">
                              {principle}
                            </p>
                          </div>
                          <span className="text-xs font-semibold text-blue-200/80 tabular-nums shrink-0">
                            0{idx + 1}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </RevealSection>
            </div>
          </section>

          {/* Why FESTIO — Swiss Editorial Intersecting Hairline Grid */}
          <section id="about" className="scroll-mt-20 bg-white border-b border-[#E2E8F0] py-20 lg:py-28">
            <div className="mx-auto max-w-6xl px-5 sm:px-8">
              <RevealSection>
                <div className="max-w-2xl">
                  <p className="text-sm font-medium text-[#2563EB]">Why FESTIO</p>
                  <h2 className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-[#14213D] leading-[1.13] text-balance">
                    A More Structured Way to Manage Festivals.
                  </h2>
                </div>
              </RevealSection>

              <div className="mt-14 border-y border-[#E2E8F0] grid grid-cols-1 md:grid-cols-2">
                {WHY_FESTIO_VALUES.map((item, idx) => (
                  <RevealSection
                    key={item.index}
                    delayMs={idx * 55}
                    className={`py-9 ${
                      idx % 2 === 0 ? 'md:pr-10 md:border-r md:border-[#E2E8F0]' : 'md:pl-10'
                    } ${idx >= 2 ? 'border-t border-[#E2E8F0]' : idx === 1 ? 'border-t md:border-t-0 border-[#E2E8F0]' : ''}`}
                  >
                    <p className="text-xs font-semibold tracking-[0.12em] text-[#2563EB] tabular-nums">
                      {item.index}
                    </p>
                    <h3 className="mt-3 text-2xl font-bold tracking-tight text-[#14213D]">
                      {item.title}
                    </h3>
                    <p className="mt-3 text-sm sm:text-base leading-relaxed text-[#64748B]">
                      {item.description}
                    </p>
                  </RevealSection>
                ))}
              </div>
            </div>
          </section>

          {/* Contact Section */}
          <section id="contact" className="scroll-mt-20 bg-[#F7F9FC] py-20 lg:py-28">
            <div className="mx-auto max-w-6xl px-5 sm:px-8">
              <RevealSection>
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
                  <div className="lg:col-span-5">
                    <p className="text-sm font-medium text-[#2563EB]">Contact</p>
                    <h2 className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-[#14213D] leading-[1.13] text-balance">
                      {FESTIO_CONTACT_CONFIG.heading}
                    </h2>
                    <p className="mt-4 text-base leading-relaxed text-[#64748B]">
                      {FESTIO_CONTACT_CONFIG.description}
                    </p>

                    <div className="mt-8 pt-6 border-t border-[#E2E8F0] space-y-2.5 text-sm text-[#64748B]">
                      <p className="font-semibold text-[#14213D]">
                        {FESTIO_CONTACT_CONFIG.guidanceTitle}
                      </p>
                      <p>{FESTIO_CONTACT_CONFIG.guidanceText}</p>
                    </div>
                  </div>

                  <div className="lg:col-span-7">
                    <ContactEnquiryForm />
                  </div>
                </div>
              </RevealSection>
            </div>
          </section>
        </main>

        {/* Quiet Enterprise Footer */}
        <footer className="bg-white border-t border-[#E2E8F0] py-14">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-8 pb-10 border-b border-[#E2E8F0]">
              <div className="max-w-sm">
                <FestioLogo variant="horizontal" size="md" showProductName />
                <p className="mt-4 text-sm leading-relaxed text-[#64748B]">
                  {FESTIO_BRAND.tagline}
                </p>
              </div>

              <nav
                aria-label="Footer navigation"
                className="flex flex-wrap items-center gap-x-7 gap-y-3 md:pt-1"
              >
                <a
                  href="#overview"
                  className="text-sm font-medium text-[#64748B] hover:text-[#14213D] transition-colors whitespace-nowrap"
                >
                  Overview
                </a>
                <a
                  href="#specifications"
                  className="text-sm font-medium text-[#64748B] hover:text-[#14213D] transition-colors whitespace-nowrap"
                >
                  Specifications
                </a>
                <a
                  href="#architecture"
                  className="text-sm font-medium text-[#64748B] hover:text-[#14213D] transition-colors whitespace-nowrap"
                >
                  Architecture
                </a>
                <Link
                  href="/login"
                  className="text-sm font-medium text-[#64748B] hover:text-[#14213D] transition-colors whitespace-nowrap"
                >
                  Login
                </Link>
                <a
                  href="#contact"
                  className="text-sm font-medium text-[#64748B] hover:text-[#14213D] transition-colors whitespace-nowrap"
                >
                  Contact
                </a>
              </nav>
            </div>

            <div className="pt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-[#64748B]">
              <p>
                &copy; 2026 {FESTIO_BRAND.name} — {FESTIO_BRAND.productName}.
                All rights reserved.
              </p>
              <p>{FESTIO_BRAND.productName}</p>
            </div>
          </div>
        </footer>
    </div>
  );
}
