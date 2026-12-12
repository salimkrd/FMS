'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Award,
  CalendarDays,
  ExternalLink,
  Gavel,
  Globe,
  Image as ImageIcon,
  Loader2,
  Palette,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserCheck,
  Users2,
} from 'lucide-react';
import { signInWithCustomToken, signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '@/lib/firebase/client';
import { useFest } from '@/context/FestContext';
import { WhatsAppEnquiryButton } from '@/components/brand/WhatsAppEnquiryButton';
import {
  DEMO_FESTIVAL_SLUG,
  DEMO_JUDGE_ACCESS_CODE,
  DEMO_JUDGE_PIN,
  DEMO_PARTICIPANT_CHEST,
  DEMO_PARTICIPANT_DOB,
  type DemoRoleKey,
} from '@/lib/demoConfig';

interface RoleCardConfig {
  role: DemoRoleKey;
  title: string;
  subtitle: string;
  badge: string;
  accentBg: string;
  accentText: string;
  borderClass: string;
  highlights: string[];
  manualHref: string;
  hintLabel?: string;
  Icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}

const ROLE_CARDS: RoleCardConfig[] = [
  {
    role: 'admin',
    title: 'Admin Control Center',
    subtitle: 'Full festival governance, Green Room wheel, result publishing & Theme Builder',
    badge: 'Organizer View',
    accentBg: 'bg-[#EEF2FF]',
    accentText: 'text-[#4338CA]',
    borderClass: 'border-[#C7D2FE]',
    highlights: [
      'Manage categories, teams, stages, schedules & registration locks',
      'Assign anonymous Green Room code letters & publish official results',
      'Customize the live public website using Elementor Theme Builder',
    ],
    manualHref: `/${DEMO_FESTIVAL_SLUG}/login`,
    Icon: ShieldCheck,
  },
  {
    role: 'team',
    title: 'Team Manager Portal',
    subtitle: 'Signed in as Aurora House (AUR) — enroll contestants & track house points',
    badge: 'Team Desk',
    accentBg: 'bg-[#ECFDF5]',
    accentText: 'text-[#065F46]',
    borderClass: 'border-[#A7F3D0]',
    highlights: [
      'Add students, upload participant photos & enroll into solo/group events',
      'View team-specific published results, rank cards & export sheets',
      'Print participant ID cards and team registration checklists',
    ],
    manualHref: `/${DEMO_FESTIVAL_SLUG}/login`,
    Icon: Users2,
  },
  {
    role: 'judge',
    title: 'Judge Marking Panel',
    subtitle: 'Evaluate anonymized code-letter contestants (A, B, C, D) on Short Story Writing',
    badge: 'Jury Panel',
    accentBg: 'bg-[#FFFBEB]',
    accentText: 'text-[#B45309]',
    borderClass: 'border-[#FDE68A]',
    highlights: [
      'Zero contestant or team identity exposure — pure fair rubric scoring',
      'Live total calculation, draft auto-save & locked final submission',
      'Generates signed confirmation receipt after score submission',
    ],
    manualHref: `/${DEMO_FESTIVAL_SLUG}/judge/login`,
    hintLabel: `Code: ${DEMO_JUDGE_ACCESS_CODE} · PIN: ${DEMO_JUDGE_PIN}`,
    Icon: Gavel,
  },
  {
    role: 'participant',
    title: 'Participant Self-Service',
    subtitle: 'Explore as Amina Rahman (Chest #1001) — download ID card, QR pass & certificates',
    badge: 'Student View',
    accentBg: 'bg-[#FDF4FF]',
    accentText: 'text-[#7E22CE]',
    borderClass: 'border-[#E9D5FF]',
    highlights: [
      'Digital ID card with verifiable QR badge & event timetable',
      'Personal result cards, grades, ranks, and achievement overview',
      'Mobile-ready experience accessible directly from the public portal',
    ],
    manualHref: `/${DEMO_FESTIVAL_SLUG}/participant/login`,
    hintLabel: `Chest #${DEMO_PARTICIPANT_CHEST} · DOB ${DEMO_PARTICIPANT_DOB}`,
    Icon: UserCheck,
  },
];

export function DemoHubClient() {
  const router = useRouter();
  const { setCurrentTeamUser } = useFest();
  const [launchingRole, setLaunchingRole] = useState<DemoRoleKey | null>(null);
  const [error, setError] = useState('');

  const launchDemoRole = async (role: DemoRoleKey) => {
    if (launchingRole) return;
    setError('');
    setLaunchingRole(role);

    try {
      const response = await fetch('/api/demo/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ role }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.success) {
        throw new Error(payload.error || 'Could not launch demo session. Please try again.');
      }

      if (role === 'participant') {
        router.push(payload.redirectUrl);
        return;
      }

      if (role === 'judge') {
        if (typeof window !== 'undefined' && payload.judgeSession) {
          sessionStorage.setItem('judge_session', JSON.stringify(payload.judgeSession));
        }
        router.push(payload.redirectUrl);
        return;
      }

      if (!auth) {
        throw new Error('Firebase authentication client is unavailable.');
      }

      const credential =
        payload.authMode === 'customToken' && payload.customToken
          ? await signInWithCustomToken(auth, payload.customToken)
          : await signInWithEmailAndPassword(auth, payload.email, payload.password);

      const idToken = await credential.user.getIdToken();
      let staffRes = await fetch('/api/auth/staff-login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ expectedFestivalSlug: DEMO_FESTIVAL_SLUG }),
      });
      let staffData = await staffRes.json().catch(() => ({}));

      if (staffRes.ok && staffData.needsTokenRefresh) {
        const refreshed = await credential.user.getIdToken(true);
        staffRes = await fetch('/api/auth/staff-login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${refreshed}`,
          },
          body: JSON.stringify({ expectedFestivalSlug: DEMO_FESTIVAL_SLUG }),
        });
        staffData = await staffRes.json().catch(() => ({}));
      }

      if (!staffRes.ok || !staffData.success) {
        throw new Error(staffData.error || 'Demo staff session verification failed.');
      }

      if (staffData.role === 'TEAM_MANAGER' && staffData.team) {
        setCurrentTeamUser(staffData.team);
      } else {
        setCurrentTeamUser(null);
      }

      router.push(payload.redirectUrl || staffData.redirectUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start demo session.');
      setLaunchingRole(null);
    }
  };

  return (
    <div className="space-y-10">
      {/* Instant Public Showcase Banner */}
      <section className="rounded-3xl border border-[#C7D2FE] bg-white/95 p-6 sm:p-8 shadow-[0_24px_60px_-28px_rgba(79,70,229,0.22)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-bold text-[#4338CA]">
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              No Sign-In Needed
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
              Explore the Live Public Festival Website
            </h2>
            <p className="text-sm leading-relaxed text-[#475569]">
              Preview what students, parents, and guests see during an active fest — live championship
              leaderboard, competition schedule, winner podiums, downloadable result posters, and gallery.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href={`/${DEMO_FESTIVAL_SLUG}`}
              className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#2563EB] text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgba(79,70,229,0.55)] hover:from-[#4338CA] hover:to-[#1D4ED8] transition"
            >
              <span>Open Public Website</span>
              <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-5 border-t border-[#E2E8F0]">
          <Link
            href={`/${DEMO_FESTIVAL_SLUG}/championship`}
            className="flex items-center gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFF] px-3.5 py-2.5 text-xs font-semibold text-[#1E293B] hover:border-[#4F46E5] hover:text-[#4F46E5] transition"
          >
            <Trophy className="h-4 w-4 text-[#F59E0B] shrink-0" aria-hidden="true" />
            <span>Team Standings</span>
          </Link>
          <Link
            href={`/${DEMO_FESTIVAL_SLUG}/directory`}
            className="flex items-center gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFF] px-3.5 py-2.5 text-xs font-semibold text-[#1E293B] hover:border-[#4F46E5] hover:text-[#4F46E5] transition"
          >
            <Award className="h-4 w-4 text-[#4F46E5] shrink-0" aria-hidden="true" />
            <span>Results &amp; Posters</span>
          </Link>
          <Link
            href={`/${DEMO_FESTIVAL_SLUG}/schedule`}
            className="flex items-center gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFF] px-3.5 py-2.5 text-xs font-semibold text-[#1E293B] hover:border-[#4F46E5] hover:text-[#4F46E5] transition"
          >
            <CalendarDays className="h-4 w-4 text-[#0D9488] shrink-0" aria-hidden="true" />
            <span>Stage Schedule</span>
          </Link>
          <Link
            href={`/${DEMO_FESTIVAL_SLUG}/gallery`}
            className="flex items-center gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFF] px-3.5 py-2.5 text-xs font-semibold text-[#1E293B] hover:border-[#4F46E5] hover:text-[#4F46E5] transition"
          >
            <ImageIcon className="h-4 w-4 text-[#EC4899] shrink-0" aria-hidden="true" />
            <span>Photo Gallery</span>
          </Link>
        </div>
      </section>

      {error && (
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {/* One-Click Portal Launchers */}
      <section aria-label="Interactive Portal Demos" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-[#4338CA]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              One-Click Portal Access
            </span>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#0F172A]">
              Test Any Role Inside the Live Sandbox
            </h2>
          </div>
          <span className="rounded-full border border-[#CBD5E1] bg-white px-3 py-1 text-xs font-medium text-[#475569]">
            Auto-resets daily at 3:00 AM IST
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {ROLE_CARDS.map((card) => {
            const Icon = card.Icon;
            const isLaunching = launchingRole === card.role;
            return (
              <article
                key={card.role}
                className={`flex flex-col justify-between rounded-2xl border ${card.borderClass} bg-white/95 p-6 shadow-xs transition hover:shadow-md`}
              >
                <div className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${card.accentBg} ${card.accentText}`}>
                        <Icon className="h-5 w-5" aria-hidden={true} />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-lg font-bold text-[#0F172A]">{card.title}</h3>
                        <p className="text-xs text-[#475569] leading-relaxed">{card.subtitle}</p>
                      </div>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${card.accentBg} ${card.accentText}`}>
                      {card.badge}
                    </span>
                  </div>

                  <ul className="space-y-2 border-t border-[#F1F5F9] pt-4 text-xs text-[#334155]">
                    {card.highlights.map((point) => (
                      <li key={point} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#4F46E5] shrink-0" aria-hidden="true" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-5 pt-4 border-t border-[#F1F5F9] flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => void launchDemoRole(card.role)}
                    disabled={Boolean(launchingRole)}
                    className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-[#0F172A] hover:bg-[#1E1B4B] text-xs font-bold text-white transition cursor-pointer disabled:opacity-60"
                  >
                    {isLaunching ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        <span>Launching…</span>
                      </>
                    ) : (
                      <>
                        <span>Launch {card.badge}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </>
                    )}
                  </button>

                  {card.hintLabel ? (
                    <span className="font-mono text-[11px] text-[#64748B]">{card.hintLabel}</span>
                  ) : (
                    <Link
                      href={card.manualHref}
                      className="text-xs font-semibold text-[#475569] hover:text-[#4F46E5]"
                    >
                      Manual login page →
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Branded Trial / Onboarding Callout */}
      <section className="rounded-3xl border border-[#CBD5E1] bg-gradient-to-br from-[#1E1B4B] to-[#312E81] p-6 sm:p-8 text-white shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-[#A5B4FC]">
              <Palette className="h-3.5 w-3.5" aria-hidden="true" />
              Ready for Your Institution?
            </span>
            <h2 className="text-2xl font-bold tracking-tight">
              Want a Custom Sandbox with Your School or College Name?
            </h2>
            <p className="text-sm text-[#E0E7FF] leading-relaxed">
              Message us on WhatsApp with your festival name and team count — we can spin up your dedicated
              URL (`festio.site/your-fest`) with custom branding, Malayalam/Arabic/English support, and scoring rules in minutes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <WhatsAppEnquiryButton variant="primary" label="Request Branded Setup" trackingLocation="demo_hub" />
          </div>
        </div>
      </section>
    </div>
  );
}
