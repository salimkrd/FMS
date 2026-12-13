'use client';

import '@/app/public/public.css';
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Eye,
  EyeOff,
  IdCard,
  Key,
  Lock,
  LogIn,
  Loader2,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { useFest } from '@/context/FestContext';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { FestivalLogo, FestivalStatusBadge } from '@/components/domain/FestivalBrand';
import { FestioPlatformBadge } from '@/components/brand/FestioLogo';
import { formatPublicFestivalDates } from '@/components/layout/PublicIcon';
import { auth } from '@/lib/firebase/client';
import { resolveActiveStaffDestination } from '@/lib/activeSessionRedirect';

export function FestivalThemedLoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    theme,
    localizedTheme,
    themeSyncState,
    portalUrls,
    festivalScope,
    setCurrentTeamUser,
  } = useFest();

  const [email, setEmail] = useState(() => searchParams.get('email') || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(() =>
    searchParams.get('error') === 'disabled'
      ? 'Access denied: Your account or team contingent is currently disabled by administration.'
      : ''
  );
  const [notice] = useState(() => {
    const onboarding = searchParams.get('onboarding');
    if (onboarding === 'true' || onboarding === 'complete') {
      return 'Your Team Manager account is active. Sign in with your email and password to open your Team Portal.';
    }
    return '';
  });

  const festivalName =
    localizedTheme.festivalName?.trim() ||
    (themeSyncState === 'loading' ? 'Loading festival…' : 'Festival Portal');
  const institutionName =
    localizedTheme.institutionName?.trim() ||
    (themeSyncState === 'loading' ? 'Loading institution…' : 'Official Festival Portal');
  const tagline = localizedTheme.tagline?.trim() || '';
  const formattedDates = useMemo(
    () => formatPublicFestivalDates(localizedTheme.festivalStartDate, localizedTheme.festivalEndDate),
    [localizedTheme.festivalStartDate, localizedTheme.festivalEndDate]
  );

  const heroBgClass = festivalScope.isLegacyRoot ? 'hero-ruby-bg' : 'client-hero-bg';

  useEffect(() => {
    if (searchParams.get('error')) return;
    let active = true;
    resolveActiveStaffDestination({
      expectedFestivalSlug: festivalScope.isLegacyRoot ? undefined : festivalScope.slug,
    }).then((destination) => {
      if (active && destination) {
        router.replace(destination);
      }
    });
    return () => {
      active = false;
    };
  }, [router, searchParams, festivalScope.isLegacyRoot, festivalScope.slug]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter your email and password.');
      return;
    }

    if (!auth) {
      setError('Authentication service is currently unavailable.');
      return;
    }

    setSubmitting(true);
    try {
      const userCred = await signInWithEmailAndPassword(auth, trimmedEmail, password);
      const user = userCred.user;
      const initialIdToken = await user.getIdToken();

      const scopedSlug = !festivalScope.isLegacyRoot && festivalScope.slug ? festivalScope.slug : undefined;
      const verifyRequest = async (token: string) =>
        fetch('/api/auth/staff-login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(scopedSlug ? { expectedFestivalSlug: scopedSlug } : {}),
        });

      let res = await verifyRequest(initialIdToken);
      let data = await res.json().catch(() => ({}));

      if (res.ok && data.needsTokenRefresh) {
        const refreshedToken = await user.getIdToken(true);
        res = await verifyRequest(refreshedToken);
        data = await res.json().catch(() => ({}));
      }

      if (!res.ok || !data.success || typeof data.redirectUrl !== 'string') {
        await signOut(auth);
        setCurrentTeamUser(null);
        setError(data.error || 'Access denied: Unable to verify authorization.');
        setSubmitting(false);
        return;
      }

      if (data.role === 'TEAM_MANAGER' && data.team) {
        setCurrentTeamUser(data.team);
        try {
          localStorage.setItem('fest_current_team_user_v2', JSON.stringify(data.team));
        } catch {
          // ignore storage error
        }
      } else {
        setCurrentTeamUser(null);
        try {
          localStorage.removeItem('fest_current_team_user_v2');
        } catch {
          // ignore storage error
        }
      }

      router.replace(data.redirectUrl);
      router.refresh();
    } catch (authErr: unknown) {
      if (auth) await signOut(auth).catch(() => {});
      const code =
        authErr && typeof authErr === 'object' && 'code' in authErr
          ? String((authErr as { code?: unknown }).code)
          : '';
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found' ||
        code === 'auth/invalid-email'
      ) {
        setError('Invalid email or password.');
      } else if (code === 'auth/user-disabled') {
        setError('This account has been disabled by administration.');
      } else {
        setError(authErr instanceof Error ? authErr.message : 'Sign-in failed. Please try again.');
      }
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout fullBleed allowDraftAccess>
      <section className={`${heroBgClass} relative overflow-hidden py-12 sm:py-16 lg:py-20`}>
        {/* Subtle accent glows matching the public hero */}
        <div
          className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full blur-3xl opacity-30"
          style={{ backgroundColor: 'var(--fest-accent, #FDBF0F)' }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full blur-3xl opacity-25"
          style={{ backgroundColor: 'var(--fest-secondary, #BA1912)' }}
          aria-hidden="true"
        />

        <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
            <Link
              href={portalUrls.publicHome}
              className="inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold text-[#F2F3E6] transition-colors hover:bg-black/25"
              style={{
                borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.35)',
                backgroundColor: 'rgba(var(--fest-surface-rgb, 27, 9, 11), 0.45)',
              }}
            >
              <ArrowLeft className="h-3.5 w-3.5" style={{ color: 'var(--fest-accent, #FDBF0F)' }} />
              <span>Back to {festivalName}</span>
            </Link>
            <FestivalStatusBadge />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Left: Festival Identity matching the public page */}
            <div className="lg:col-span-6 space-y-6">
              <div className="flex items-center gap-4">
                <FestivalLogo size={68} className="shadow-lg" />
                <div className="min-w-0">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wider"
                    style={{
                      borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.4)',
                      backgroundColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.14)',
                      color: 'var(--fest-accent, #FDBF0F)',
                    }}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Portal Sign In</span>
                  </span>
                  <p className="mt-2 text-xs font-medium text-[#F2F3E6]/75 truncate">
                    {institutionName}
                  </p>
                </div>
              </div>

              <div>
                <h1
                  className="festival-name font-brand text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#F2F3E6] leading-[1.1]"
                >
                  {festivalName}
                </h1>
                {tagline && (
                  <p className="mt-3 text-sm sm:text-base text-[#F2F3E6]/80 leading-relaxed max-w-lg">
                    {tagline}
                  </p>
                )}
                <div className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-[#F2F3E6]/75">
                  <CalendarDays
                    className="h-4 w-4 shrink-0"
                    style={{ color: 'var(--fest-accent, #FDBF0F)' }}
                    aria-hidden="true"
                  />
                  <span>{formattedDates}</span>
                </div>
              </div>

              {/* Other portal shortcuts for this festival */}
              <div className="pt-2 flex flex-wrap items-center gap-2.5">
                <Link
                  href={portalUrls.participantLogin}
                  className="inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold text-[#F2F3E6] transition-colors hover:bg-black/25"
                  style={{
                    borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.3)',
                    backgroundColor: 'rgba(var(--fest-surface-rgb, 27, 9, 11), 0.4)',
                  }}
                >
                  <IdCard className="h-3.5 w-3.5" style={{ color: 'var(--fest-accent, #FDBF0F)' }} />
                  <span>Participant Login</span>
                </Link>
                <Link
                  href={portalUrls.judgeLogin}
                  className="inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold text-[#F2F3E6] transition-colors hover:bg-black/25"
                  style={{
                    borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.3)',
                    backgroundColor: 'rgba(var(--fest-surface-rgb, 27, 9, 11), 0.4)',
                  }}
                >
                  <Key className="h-3.5 w-3.5" style={{ color: 'var(--fest-accent, #FDBF0F)' }} />
                  <span>Judge Access</span>
                </Link>
              </div>
            </div>

            {/* Right: Festival-Themed Login Card */}
            <div className="lg:col-span-6">
              <div
                className="public-dynamic-card mx-auto w-full max-w-md border p-6 sm:p-8 shadow-2xl"
                style={{
                  backgroundColor: 'var(--fest-card, #230D0F)',
                  borderColor: 'var(--fest-border, rgba(255, 255, 255, 0.14))',
                  borderRadius: 'var(--fest-radius, 0.875rem)',
                }}
              >
                <div className="mb-6">
                  <span
                    className="text-[11px] font-bold uppercase tracking-[0.14em]"
                    style={{ color: 'var(--fest-accent, #FDBF0F)' }}
                  >
                    {theme.year ? `${festivalName} · ${theme.year}` : festivalName}
                  </span>
                  <h2
                    className="mt-1 text-2xl font-bold text-[#F2F3E6]"
                    style={{
                      fontFamily:
                        'var(--fest-heading-font, var(--festival-name-font, "Sora", sans-serif))',
                    }}
                  >
                    Sign In
                  </h2>
                  <p className="mt-1 text-xs text-[#F2F3E6]/75">
                    Sign in with your Festival Admin or Team Manager email and password to access your portal.
                  </p>
                </div>

                {notice && (
                  <div
                    role="status"
                    className="mb-4 flex items-start gap-2.5 rounded-xl border border-emerald-400/35 bg-emerald-500/15 p-3 text-xs text-emerald-100"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-300" />
                    <span>{notice}</span>
                  </div>
                )}

                {error && (
                  <div
                    role="alert"
                    className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-400/40 bg-rose-500/15 p-3 text-xs text-rose-100"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-300" />
                    <span>{error}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="fest-login-email"
                      className="block text-xs font-semibold text-[#F2F3E6]/90 mb-1.5"
                    >
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail
                        className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#F2F3E6]/50"
                        aria-hidden="true"
                      />
                      <input
                        id="fest-login-email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@festival.com"
                        className="w-full rounded-xl border border-white/15 bg-black/30 pl-10 pr-3.5 py-2.5 text-sm text-[#F2F3E6] placeholder-[#F2F3E6]/40 focus:border-[var(--fest-accent,#FDBF0F)] focus:outline-none"
                        disabled={submitting}
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="fest-login-password"
                      className="block text-xs font-semibold text-[#F2F3E6]/90 mb-1.5"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <Lock
                        className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#F2F3E6]/50"
                        aria-hidden="true"
                      />
                      <input
                        id="fest-login-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full rounded-xl border border-white/15 bg-black/30 pl-10 pr-10 py-2.5 text-sm text-[#F2F3E6] placeholder-[#F2F3E6]/40 focus:border-[var(--fest-accent,#FDBF0F)] focus:outline-none"
                        disabled={submitting}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#F2F3E6]/60 hover:text-[#F2F3E6]"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 h-11 rounded-xl px-5 text-sm font-bold shadow-lg transition-all hover:opacity-95 disabled:opacity-60 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--fest-accent, #FDBF0F)',
                      color: 'var(--fest-on-accent, #1A080B)',
                      borderRadius: 'var(--fest-radius, 0.75rem)',
                    }}
                  >
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
                    <span>{submitting ? 'Verifying...' : 'Sign In'}</span>
                  </button>
                </form>
              </div>
              <div className="mt-4 flex justify-center">
                <FestioPlatformBadge tone="dark" compact />
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
