import Link from 'next/link';
import type { Metadata } from 'next';
import {
  ArrowRight,
  CalendarCheck2,
  ClipboardCheck,
  QrCode,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { FestioLogo } from '@/components/brand/FestioLogo';
import { WhatsAppEnquiryButton } from '@/components/brand/WhatsAppEnquiryButton';
import { LandingHeader } from '@/components/landing/LandingHeader';
import { HeroPlatformVisual } from '@/components/landing/HeroPlatformVisual';
import {
  BentoCapabilitiesSection,
  FestivalFormatsGrid,
  HangingFestTagsSection,
  PlatformArchitectureSection,
  PublicPageBuilderShowcase,
  WorkflowCircuitSection,
} from '@/components/landing/FestivalInteractiveShowcase';
import { RevealSection } from '@/components/landing/RevealSection';
import { ContactEnquiryForm } from '@/components/landing/ContactEnquiryForm';
import { FESTIO_BRAND, FESTIO_CONTACT_CONFIG } from '@/lib/brand';
import {
  CANONICAL_HOME_URL,
  INDEX_ROBOTS,
  buildFestioStructuredData,
  serializeJsonLd,
} from '@/lib/seo';
import styles from '@/components/landing/landing.module.css';

export const metadata: Metadata = {
  alternates: {
    canonical: '/',
  },
  robots: INDEX_ROBOTS,
  openGraph: {
    title: FESTIO_BRAND.metaTitle,
    description: FESTIO_BRAND.metaDescription,
    url: CANONICAL_HOME_URL,
    siteName: FESTIO_BRAND.name,
    type: 'website',
    locale: 'en_IN',
    alternateLocale: ['en_US'],
  },
};

const SIMPLE_FEST_STEPS = [
  {
    step: '01',
    title: 'Configure & Onboard Teams',
    description:
      'Set up competitions, divisions, and points preferences. Share one onboarding link so participating schools or teams can register contestants online.',
    icon: Users,
    cardBg: 'bg-[#F5F7FF] border-[#C7D2FE]',
    badgeClass: 'bg-[#4F46E5] text-white',
    pillBg: 'bg-[#E0E7FF] text-[#3730A3]',
  },
  {
    step: '02',
    title: 'Coordinate Stage Check-In',
    description:
      'Verify digital participant QR passes at each stage and support unbiased blind judging across multi-stage schedules.',
    icon: QrCode,
    cardBg: 'bg-[#ECFDF8] border-[#A7F3D0]',
    badgeClass: 'bg-[#0D9488] text-white',
    pillBg: 'bg-[#CCFBF1] text-[#0F766E]',
  },
  {
    step: '03',
    title: 'Evaluate Live on Any Device',
    description:
      'Judges submit scores directly from mobile or tablet browsers while FESTIO handles automated tabulation, standings, and results verification.',
    icon: ClipboardCheck,
    cardBg: 'bg-[#FDF4FF] border-[#F5D0FE]',
    badgeClass: 'bg-[#7C3AED] text-white',
    pillBg: 'bg-[#F3E8FF] text-[#6D28D9]',
  },
  {
    step: '04',
    title: 'Publish to Your Custom Public Site',
    description:
      'Go live on your own branded public festival page where team standings, competition results, photo galleries, and winner posters update immediately.',
    icon: Trophy,
    cardBg: 'bg-[#FFFBEB] border-[#FDE68A]',
    badgeClass: 'bg-[#F59E0B] text-white',
    pillBg: 'bg-[#FEF3C7] text-[#B45309]',
  },
] as const;

const ORGANIZER_HIGHLIGHTS = [
  { label: 'Isolated multi-festival architecture', accent: 'bg-[#4F46E5]' },
  { label: 'Role-based organizer & judge portals', accent: 'bg-[#0D9488]' },
  { label: 'No-code custom public fest website', accent: 'bg-[#F59E0B]' },
  { label: 'Instant winner posters & standings', accent: 'bg-[#EC4899]' },
] as const;

export default function PlatformLandingPage() {
  const structuredData = buildFestioStructuredData();

  return (
    <div id="top" className={`${styles.landingRoot} min-h-screen flex flex-col scroll-smooth`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <LandingHeader />

      <main className="flex-1">
        {/* Hero Section — Rich Light Tinted Canvas + Volumetric Rays + Ambient Sparkles */}
        <section className={`${styles.heroCanvas} relative overflow-hidden pt-12 pb-20 lg:pt-16 lg:pb-24`}>
          <div className={styles.prismRayOne} aria-hidden="true" />
          <div className={styles.prismRayTwo} aria-hidden="true" />

          <span
            className={`${styles.sparkleDot} h-2.5 w-2.5 bg-[#6366F1]/45 top-16 left-[10%]`}
            aria-hidden="true"
          />
          <span
            className={`${styles.sparkleDot} h-2 w-2 bg-[#14B8A6]/55 top-36 left-[42%]`}
            style={{ animationDelay: '1.3s' }}
            aria-hidden="true"
          />
          <span
            className={`${styles.sparkleDot} h-3 w-3 bg-[#F59E0B]/45 bottom-24 left-[28%]`}
            style={{ animationDelay: '2.4s' }}
            aria-hidden="true"
          />
          <span
            className={`${styles.sparkleDot} h-2 w-2 bg-[#EC4899]/40 top-24 right-[14%]`}
            style={{ animationDelay: '0.8s' }}
            aria-hidden="true"
          />

          <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
              <div className="lg:col-span-6">
                <span className="inline-flex items-center gap-2 rounded-full border border-[#C7D2FE] bg-[#F8FAFF]/90 px-3.5 py-1.5 text-xs font-semibold tracking-[0.08em] text-[#4338CA] shadow-xs">
                  <Sparkles className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
                  {FESTIO_BRAND.eyebrow}
                </span>

                <h1 className="mt-5 text-[clamp(2.2rem,4.1vw,3.45rem)] font-bold leading-[1.08] tracking-tight text-[#0F172A] text-balance">
                  Festival Management Software for{' '}
                  <span className="bg-gradient-to-r from-[#4F46E5] via-[#2563EB] to-[#0D9488] bg-clip-text text-transparent">
                    Schools, Colleges &amp; Cultural Fests.
                  </span>
                </h1>

                <p className="mt-5 text-base sm:text-lg leading-relaxed text-[#334155] max-w-xl">
                  FESTIO is a modern Festival Management Platform built to simplify multi-day arts,
                  literary, and campus festivals — unifying registrations, stage coordination, live
                  judging, and custom public portals in one workspace.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <Link
                    href="/login"
                    className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#2563EB] text-sm font-semibold text-white hover:from-[#4338CA] hover:to-[#1D4ED8] transition-all shadow-[0_12px_28px_-10px_rgba(79,70,229,0.55)] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] focus-visible:ring-offset-2"
                  >
                    Open Portal Login
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <a
                    href="#architecture"
                    className="inline-flex items-center justify-center h-12 px-6 rounded-xl border border-[#C7D2FE] bg-[#F8FAFF] text-sm font-semibold text-[#1E1B4B] hover:bg-[#E0E7FF] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
                  >
                    Explore Architecture
                  </a>
                </div>

                {/* Organizer quick highlights */}
                <div className="mt-9 pt-6 border-t border-[#CBD5F5] grid grid-cols-2 gap-3 max-w-lg">
                  {ORGANIZER_HIGHLIGHTS.map((item) => (
                    <div key={item.label} className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[#1E293B]">
                      <span className={`h-2 w-2 rounded-full ${item.accent} shrink-0`} aria-hidden="true" />
                      <span>{item.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-6">
                <HeroPlatformVisual />
              </div>
            </div>
          </div>
        </section>

        {/* How Simple It Is to Run a Fest — 4 Clear Steps */}
        <section id="how-it-works" className={`scroll-mt-20 ${styles.tintedSectionIndigo} border-t border-[#DCE4F7] py-20 lg:py-26`}>
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <RevealSection>
              <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
                <div className="max-w-2xl">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E0E7FF] px-3 py-1 text-xs font-semibold text-[#3730A3]">
                    <CalendarCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                    End-to-End Platform Overview
                  </span>
                  <h2 className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] leading-[1.14] text-balance">
                    How FESTIO Streamlines Every Stage of Your Festival.
                  </h2>
                </div>
                <p className="text-sm sm:text-base text-[#475569] max-w-sm">
                  Four integrated stages take organizing committees from participant onboarding to
                  celebrating winners live.
                </p>
              </div>
            </RevealSection>

            <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {SIMPLE_FEST_STEPS.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <RevealSection key={item.step} delayMs={idx * 70}>
                    <article
                      className={`${item.cardBg} h-full rounded-3xl border p-6 flex flex-col justify-between transition-all duration-300 hover:-translate-y-1.5 shadow-[0_14px_32px_-20px_rgba(15,23,42,0.18)]`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-3">
                          <span
                            className={`h-11 w-11 rounded-2xl inline-flex items-center justify-center shadow-sm ${item.badgeClass}`}
                          >
                            <Icon className="h-5 w-5" aria-hidden="true" />
                          </span>
                          <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${item.pillBg} tabular-nums`}>
                            Step {item.step}
                          </span>
                        </div>
                        <h3 className="mt-6 text-lg font-bold tracking-tight text-[#0F172A]">
                          {item.title}
                        </h3>
                        <p className="mt-2.5 text-sm leading-relaxed text-[#475569]">
                          {item.description}
                        </p>
                      </div>
                    </article>
                  </RevealSection>
                );
              })}
            </div>
          </div>
        </section>

        {/* Hanging Floating Tags */}
        <HangingFestTagsSection />

        {/* Animated Circuit Flow */}
        <WorkflowCircuitSection />

        {/* Vibrant Bento Capabilities */}
        <BentoCapabilitiesSection />

        {/* Flexible Architecture & Product Specifications */}
        <PlatformArchitectureSection />

        {/* Interactive Custom Public Page Builder Showcase */}
        <PublicPageBuilderShowcase />

        {/* Staggered Tilted Festival Formats */}
        <FestivalFormatsGrid />

        {/* Ready-to-Launch CTA + Client Enquiry Section */}
        <section
          id="contact"
          className={`scroll-mt-20 ${styles.tintedSectionWarm} border-t border-[#FDE68A]/80 py-20 lg:py-28 relative overflow-hidden`}
        >
          <div className="mx-auto max-w-6xl px-5 sm:px-8 relative z-10">
            <RevealSection>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
                <div className="lg:col-span-5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E0E7FF] px-3 py-1 text-xs font-semibold text-[#3730A3]">
                    Get Started
                  </span>
                  <h2 className="mt-4 text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] leading-[1.14] text-balance">
                    {FESTIO_CONTACT_CONFIG.heading}
                  </h2>
                  <p className="mt-4 text-base leading-relaxed text-[#475569]">
                    {FESTIO_CONTACT_CONFIG.description}
                  </p>

                  <div className="mt-8 rounded-2xl border border-[#C7D2FE] bg-[#F5F7FF] p-5 space-y-2 text-sm text-[#475569]">
                    <p className="font-bold text-[#0F172A]">
                      {FESTIO_CONTACT_CONFIG.guidanceTitle}
                    </p>
                    <p>{FESTIO_CONTACT_CONFIG.guidanceText}</p>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center gap-4">
                    <WhatsAppEnquiryButton variant="primary" label="Enquire on WhatsApp" />
                    <Link
                      href="/login"
                      className="inline-flex items-center gap-2 text-sm font-bold text-[#4F46E5] hover:text-[#3730A3] transition-colors"
                    >
                      Already have a fest account? Sign in here
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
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

      {/* Vibrant Light-Tinted Footer */}
      <footer className="bg-[#E9EEFF] border-t border-[#C7D2FE] py-14">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-8 pb-10 border-b border-[#C7D2FE]">
            <div className="max-w-sm">
              <FestioLogo variant="horizontal" size="md" showProductName />
              <p className="mt-4 text-sm leading-relaxed text-[#475569]">
                {FESTIO_BRAND.tagline}
              </p>
            </div>

            <nav
              aria-label="Footer navigation"
              className="flex flex-wrap items-center gap-x-7 gap-y-3 md:pt-1"
            >
              <a
                href="#how-it-works"
                className="text-sm font-semibold text-[#334155] hover:text-[#4F46E5] transition-colors whitespace-nowrap"
              >
                How It Works
              </a>
              <a
                href="#workflow"
                className="text-sm font-semibold text-[#334155] hover:text-[#4F46E5] transition-colors whitespace-nowrap"
              >
                Workflow
              </a>
              <a
                href="#features"
                className="text-sm font-semibold text-[#334155] hover:text-[#4F46E5] transition-colors whitespace-nowrap"
              >
                Features
              </a>
              <a
                href="#architecture"
                className="text-sm font-semibold text-[#334155] hover:text-[#4F46E5] transition-colors whitespace-nowrap"
              >
                Architecture
              </a>
              <a
                href="#public-site"
                className="text-sm font-semibold text-[#334155] hover:text-[#4F46E5] transition-colors whitespace-nowrap"
              >
                Public Site
              </a>
              <a
                href="#formats"
                className="text-sm font-semibold text-[#334155] hover:text-[#4F46E5] transition-colors whitespace-nowrap"
              >
                Formats
              </a>
              <Link
                href="/login"
                className="text-sm font-semibold text-[#334155] hover:text-[#4F46E5] transition-colors whitespace-nowrap"
              >
                Login
              </Link>
              <a
                href="#contact"
                className="text-sm font-semibold text-[#334155] hover:text-[#4F46E5] transition-colors whitespace-nowrap"
              >
                Contact
              </a>
            </nav>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-[#475569]">
            <p>
              &copy; {new Date().getFullYear()} {FESTIO_BRAND.name} — {FESTIO_BRAND.productName}.
              All rights reserved.
            </p>
            <p>Festival Management Software for Schools, Colleges &amp; Cultural Organizations</p>
          </div>
        </div>
      </footer>

      {/* Floating WhatsApp Enquiry Button — stays pinned bottom-right while scrolling */}
      <WhatsAppEnquiryButton
        variant="floating"
        label="WhatsApp Enquiry"
        showExternalIcon={false}
      />
    </div>
  );
}
