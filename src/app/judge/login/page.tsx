'use client';

import '@/app/public/public.css';
import React, { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, Lock, Key, ArrowRight, AlertCircle, ArrowLeft } from 'lucide-react';
import { useFest } from '@/context/FestContext';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { FestivalLogo, FestivalStatusBadge } from '@/components/domain/FestivalBrand';

function JudgeLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { competitions, portalUrls, scopedHeaders } = useFest();

  const urlCode = searchParams.get('code') || '';
  const urlSecret = searchParams.get('token') || '';
  const urlCompId = searchParams.get('competitionId') || '';
  const assignedCompetition = competitions.find((competition) => competition.id === urlCompId);

  const [accessCode, setAccessCode] = useState(urlCode);
  const [sessionSecret, setSessionSecret] = useState(urlSecret);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanCode = accessCode.trim().toUpperCase();
    if (!cleanCode) {
      setError('Please provide your assigned Juror Access Code (e.g. JRY-4101).');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/judge/login', {
        method: 'POST',
        headers: scopedHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          accessCode: cleanCode,
          secret: sessionSecret,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (typeof window !== 'undefined') {
          sessionStorage.setItem(
            'judge_session',
            JSON.stringify({
              assignment: data.assignment,
              competition: data.competition,
              registrations: data.registrations || [],
              secret: sessionSecret || '',
            })
          );
        }
        setLoading(false);
        router.push(
          `${portalUrls.judgeMarking}?assignmentId=${data.assignment.id}&competitionId=${data.assignment.competitionId}`
        );
        return;
      }

      const errData = await res.json().catch(() => null);
      setError(errData?.error || 'Authentication failed. Please verify your Access Code and PIN.');
      setLoading(false);
    } catch {
      setError('Connection error. Please check your network or contact fest conveners.');
      setLoading(false);
    }
  };

  return (
    <section
      className="public-dynamic-card border p-6 sm:p-8 shadow-2xl"
      style={{
        backgroundColor: 'var(--fest-card, #230D0F)',
        borderColor: 'var(--fest-border, rgba(255, 255, 255, 0.14))',
        borderRadius: 'var(--fest-radius, 0.875rem)',
      }}
    >
      <div className="mb-6">
        <p
          className="text-sm font-bold text-[#F2F3E6]"
          style={{ fontFamily: 'var(--fest-heading-font, var(--festival-name-font, "Sora", sans-serif))' }}
        >
          Judge Authentication
        </p>
        <p className="mt-1 text-xs leading-5 text-[#F2F3E6]/75">
          Enter the official credentials issued by the fest convener.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-400/40 bg-rose-500/15 px-4 py-3 text-xs leading-5 text-rose-100"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
          <span>{error}</span>
        </div>
      )}

      <form className="space-y-4" onSubmit={handleSubmit}>
        <div
          className="rounded-xl border px-4 py-3.5"
          style={{
            borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.3)',
            backgroundColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.08)',
          }}
        >
          <p
            className="text-[11px] font-bold uppercase tracking-[0.14em]"
            style={{ color: 'var(--fest-accent, #FDBF0F)' }}
          >
            Assigned Stage Competition
          </p>
          <p className="mt-1 text-sm font-semibold leading-5 text-[#F2F3E6]">
            {assignedCompetition ? assignedCompetition.name : 'Automatically linked to your access code'}
          </p>
          <p className="mt-1 text-xs leading-5 text-[#F2F3E6]/70">
            {assignedCompetition
              ? `${assignedCompetition.code} · ${assignedCompetition.categoryName || 'Assigned stage competition'}`
              : 'Your assigned competition is verified securely from your official Juror Access Code. No manual selection is required.'}
          </p>
        </div>

        <div>
          <label htmlFor="judge-access-code" className="block text-xs font-semibold text-[#F2F3E6]/90 mb-1.5">
            Official Juror Access Code
          </label>
          <div className="relative">
            <Key
              className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#F2F3E6]/50"
              aria-hidden="true"
            />
            <input
              id="judge-access-code"
              type="text"
              value={accessCode}
              onChange={(e) => setAccessCode(e.target.value)}
              required
              placeholder="JRY-XXXX (e.g. JRY-4101)"
              className="w-full rounded-xl border border-white/15 bg-black/30 pl-10 pr-3.5 py-2.5 text-sm text-[#F2F3E6] placeholder-[#F2F3E6]/40 focus:border-[var(--fest-accent,#FDBF0F)] focus:outline-none"
              disabled={loading}
            />
          </div>
          <p className="mt-1 text-[11px] text-[#F2F3E6]/60">
            Provided via official WhatsApp dispatch by the fest convener.
          </p>
        </div>

        <div>
          <label htmlFor="judge-session-secret" className="block text-xs font-semibold text-[#F2F3E6]/90 mb-1.5">
            Juror Confidential Session Secret (PIN)
          </label>
          <div className="relative">
            <Lock
              className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#F2F3E6]/50"
              aria-hidden="true"
            />
            <input
              id="judge-session-secret"
              type="password"
              autoComplete="current-password"
              value={sessionSecret}
              onChange={(e) => setSessionSecret(e.target.value)}
              placeholder="Enter your one-time PIN"
              className="w-full rounded-xl border border-white/15 bg-black/30 pl-10 pr-3.5 py-2.5 text-sm text-[#F2F3E6] placeholder-[#F2F3E6]/40 focus:border-[var(--fest-accent,#FDBF0F)] focus:outline-none"
              disabled={loading}
            />
          </div>
          <p className="mt-1 text-[11px] text-[#F2F3E6]/60">
            Keep this verification credential confidential.
          </p>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="mt-2 w-full inline-flex items-center justify-center gap-2 h-11 rounded-xl px-5 text-sm font-bold shadow-lg transition-all hover:opacity-95 disabled:opacity-60 cursor-pointer"
          style={{
            backgroundColor: 'var(--fest-accent, #FDBF0F)',
            color: 'var(--fest-on-accent, #1A080B)',
            borderRadius: 'var(--fest-radius, 0.75rem)',
          }}
        >
          <span>{loading ? 'Authenticating...' : 'Authenticate Jury Session'}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>

      <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-white/10 bg-black/25 px-3.5 py-3 text-xs leading-5 text-[#F2F3E6]/75">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--fest-accent, #FDBF0F)' }} />
        <span>Access is restricted to your assigned judging session.</span>
      </div>
    </section>
  );
}

export default function JudgeLoginPage() {
  const { localizedTheme, theme, portalUrls, festivalScope } = useFest();
  const heroBgClass = festivalScope.isLegacyRoot ? 'hero-ruby-bg' : 'client-hero-bg';
  const festivalName = localizedTheme.festivalName?.trim() || theme.festivalName;

  return (
    <PublicLayout fullBleed allowDraftAccess>
      <section className={`${heroBgClass} relative overflow-hidden py-12 sm:py-16`}>
        <div
          className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full blur-3xl opacity-30"
          style={{ backgroundColor: 'var(--fest-accent, #FDBF0F)' }}
          aria-hidden="true"
        />
        <div className="relative z-10 mx-auto max-w-[460px] px-4 sm:px-6">
          <div className="mb-6 flex items-center justify-between gap-2">
            <Link
              href={portalUrls.publicHome}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold text-[#F2F3E6] hover:bg-black/25 transition-colors"
              style={{
                borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.35)',
                backgroundColor: 'rgba(var(--fest-surface-rgb, 27, 9, 11), 0.45)',
              }}
            >
              <ArrowLeft className="h-3.5 w-3.5" style={{ color: 'var(--fest-accent, #FDBF0F)' }} />
              <span>Public Website</span>
            </Link>
            <FestivalStatusBadge />
          </div>

          <header className="mb-6 text-center">
            <div className="mb-3 flex justify-center">
              <FestivalLogo size={56} className="shadow-md" />
            </div>
            <h1
              className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F2F3E6]"
              style={{
                fontFamily: 'var(--fest-heading-font, var(--festival-name-font, "Sora", sans-serif))',
              }}
            >
              Secure Jury Access
            </h1>
            <p className="mt-1.5 text-xs text-[#F2F3E6]/75">
              <span className="festival-name font-semibold text-[#F2F3E6]">{festivalName}</span>
              <span className="px-1.5 opacity-50">·</span>
              Adjudicator Session Portal
            </p>
          </header>

          <Suspense
            fallback={
              <div className="public-dynamic-card rounded-2xl border border-white/15 bg-black/30 p-8 text-center text-sm text-[#F2F3E6]/75">
                Loading jury credentials...
              </div>
            }
          >
            <JudgeLoginForm />
          </Suspense>
        </div>
      </section>
    </PublicLayout>
  );
}
