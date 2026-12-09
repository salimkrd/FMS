'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, Lock, Key, ArrowRight, AlertCircle, ArrowLeft } from 'lucide-react';
import { useFest } from '@/context/FestContext';
import { FestivalLogo, FestivalStatusBadge } from '@/components/domain/FestivalBrand';
import { FestioLogo, FestioPlatformBadge } from '@/components/brand/FestioLogo';
import { resolveActiveJudgeDestination } from '@/lib/activeSessionRedirect';
import styles from '@/components/landing/landing.module.css';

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

  useEffect(() => {
    if (urlCode || urlSecret || urlCompId) return;
    let active = true;
    resolveActiveJudgeDestination(scopedHeaders()).then((session) => {
      if (active && session) {
        router.replace(
          `${portalUrls.judgeMarking}?assignmentId=${encodeURIComponent(session.assignmentId)}&competitionId=${encodeURIComponent(session.competitionId)}`
        );
      }
    });
    return () => {
      active = false;
    };
  }, [urlCode, urlSecret, urlCompId, router, portalUrls.judgeMarking, scopedHeaders]);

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
    <section className="rounded-2xl border border-[#DCE4F7] bg-white/95 p-6 sm:p-8 shadow-xl shadow-indigo-950/10 backdrop-blur-md">
      <div className="mb-6">
        <p className="text-base font-bold text-[#1E1B4B]">
          Judge Authentication
        </p>
        <p className="mt-1 text-xs leading-5 text-[#475569]">
          Enter the official credentials issued by the fest convener.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs leading-5 text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      <form className="space-y-4" onSubmit={handleSubmit}>
        <div className="rounded-xl border border-[#C7D2FE] bg-[#EEF2FF]/75 px-4 py-3.5">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#4F46E5]">
            Assigned Stage Competition
          </p>
          <p className="mt-1 text-sm font-bold leading-5 text-[#1E1B4B]">
            {assignedCompetition ? assignedCompetition.name : 'Automatically linked to your access code'}
          </p>
          <p className="mt-1 text-xs leading-5 text-[#475569]">
            {assignedCompetition
              ? `${assignedCompetition.code} · ${assignedCompetition.categoryName || 'Assigned stage competition'}`
              : 'Your assigned competition is verified securely from your official Juror Access Code. No manual selection is required.'}
          </p>
        </div>

        <div>
          <label htmlFor="judge-access-code" className="block text-xs font-semibold text-[#1E1B4B] mb-1.5">
            Official Juror Access Code
          </label>
          <div className="relative">
            <Key
              className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <input
              id="judge-access-code"
              type="text"
              value={accessCode}
              onChange={(e) => setAccessCode(e.target.value)}
              required
              placeholder="JRY-XXXX (e.g. JRY-4101)"
              className="w-full rounded-xl border border-[#DCE4F7] bg-white pl-10 pr-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/20 focus:outline-none"
              disabled={loading}
            />
          </div>
          <p className="mt-1 text-[11px] text-[#475569]">
            Provided via official WhatsApp dispatch by the fest convener.
          </p>
        </div>

        <div>
          <label htmlFor="judge-session-secret" className="block text-xs font-semibold text-[#1E1B4B] mb-1.5">
            Juror Confidential Session Secret (PIN)
          </label>
          <div className="relative">
            <Lock
              className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <input
              id="judge-session-secret"
              type="password"
              autoComplete="current-password"
              value={sessionSecret}
              onChange={(e) => setSessionSecret(e.target.value)}
              placeholder="Enter your one-time PIN"
              className="w-full rounded-xl border border-[#DCE4F7] bg-white pl-10 pr-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/20 focus:outline-none"
              disabled={loading}
            />
          </div>
          <p className="mt-1 text-[11px] text-[#475569]">
            Keep this verification credential confidential.
          </p>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="mt-2 w-full inline-flex items-center justify-center gap-2 min-h-11 py-2.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] px-5 text-sm font-bold text-white text-center shadow-md shadow-indigo-600/20 transition-all disabled:opacity-60 cursor-pointer"
        >
          <span className="min-w-0 break-words leading-snug">{loading ? 'Authenticating...' : 'Authenticate Jury Session'}</span>
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      </form>

      <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#DCE4F7] bg-[#F8FAFF] px-3.5 py-3 text-xs leading-5 text-[#475569]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0D9488]" />
        <span>Access is restricted to your assigned judging session.</span>
      </div>
    </section>
  );
}

export default function JudgeLoginPage() {
  const { localizedTheme, theme, portalUrls } = useFest();
  const festivalName = localizedTheme.festivalName?.trim() || theme.festivalName;

  return (
    <main className={`${styles.landingRoot} ${styles.heroCanvas} relative min-h-screen flex flex-col justify-between overflow-hidden`}>
      <div className={`${styles.subtleGrid} pointer-events-none absolute inset-0 opacity-60`} aria-hidden="true" />
      <div className={styles.prismRayOne} aria-hidden="true" />
      <div className={styles.prismRayTwo} aria-hidden="true" />

      <div className="relative z-10 mx-auto w-full max-w-[480px] px-4 py-8 sm:px-6 sm:py-12">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2.5">
          <Link
            href="/"
            aria-label="FESTIO Home"
            className="inline-flex max-w-full items-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
          >
            <FestioLogo variant="horizontal" size="sm" showProductName />
          </Link>
          <Link
            href={portalUrls.publicHome}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#DCE4F7] bg-white/90 px-3 py-2 text-xs font-semibold text-[#1E1B4B] hover:bg-[#EEF2FF] transition-colors shadow-2xs"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-[#4F46E5]" />
            <span>Festival Home</span>
          </Link>
        </div>

        <header className="mb-6 text-center">
          <div className="mb-3 flex flex-wrap items-center justify-center gap-2.5">
            <FestivalLogo size={48} className="shadow-md rounded-2xl" />
            <FestivalStatusBadge />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1E1B4B]">
            Secure Jury Access
          </h1>
          <p className="mt-1.5 text-xs text-[#475569]">
            <span className="festival-name font-bold text-[#1E1B4B]">{festivalName}</span>
            <span className="px-1.5 opacity-50">·</span>
            Adjudicator Session Portal
          </p>
        </header>

        <Suspense
          fallback={
            <div className="rounded-2xl border border-[#DCE4F7] bg-white/90 p-8 text-center text-sm text-[#475569] shadow-sm">
              Loading jury credentials...
            </div>
          }
        >
          <JudgeLoginForm />
        </Suspense>

        <div className="mt-5 flex justify-center">
          <FestioPlatformBadge tone="light" compact />
        </div>
      </div>
    </main>
  );
}
