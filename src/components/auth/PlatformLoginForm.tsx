'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Lock,
  Mail,
  Eye,
  EyeOff,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ArrowLeft,
  LogIn,
} from 'lucide-react';
import { useFest } from '@/context/FestContext';
import { WhatsAppEnquiryButton } from '@/components/brand/WhatsAppEnquiryButton';
import { auth } from '@/lib/firebase/client';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';

export function PlatformLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setCurrentTeamUser } = useFest();

  const [email, setEmail] = useState(() => searchParams.get('email') || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [needsSuperAdminSetup, setNeedsSuperAdminSetup] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/super-admin/bootstrap', { cache: 'no-store' })
      .then(res => res.json())
      .then(data => {
        if (active && data && data.initialized === false) {
          setNeedsSuperAdminSetup(true);
        }
      })
      .catch(() => {
        // ignore check failure on offline login screen
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const emailParam = searchParams.get('email');
    const onboardingParam = searchParams.get('onboarding');
    const errorParam = searchParams.get('error');

    if (emailParam && !email) {
      setEmail(emailParam);
    }
    if (onboardingParam === 'true' || onboardingParam === 'complete') {
      setNotice('Your Team Manager account is active. Sign in with your email and password to open your Team Portal.');
    }
    if (errorParam === 'disabled') {
      setError('Access denied: Your account or team contingent is currently disabled by administration.');
    }
  }, [searchParams, email]);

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

      const verifyRequest = async (token: string) =>
        fetch('/api/auth/staff-login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({}),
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
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/90 p-7 shadow-2xl">
        <div className="flex items-center justify-between mb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/10 border border-blue-500/30 px-2.5 py-1 text-[11px] font-semibold text-blue-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Unified Portal Login</span>
          </span>
        </div>

        <div className="mb-6">
          <h1 className="text-xl font-bold text-white">
            Festival Platform Sign In
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            One login portal for Super Admin, Festival Admin, Sahithyolsav Admin, Team Manager &amp; Green Room Staff.
          </p>
        </div>

        {needsSuperAdminSetup && (
          <div className="mb-4 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-200 space-y-2">
            <p className="font-semibold text-amber-300">
              No Super Admin account is configured in this database yet.
            </p>
            <p className="text-[11px] text-amber-100/80">
              Initial setup is required (or the local emulator restarted with an empty database). Create your Super Admin login first:
            </p>
            <Link
              href="/super-admin/setup"
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 px-3 py-1.5 text-xs font-bold text-slate-950 transition"
            >
              <span>Set Up Super Admin Account</span>
            </Link>
          </div>
        )}

        {notice && (
          <div className="mb-4 flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-400" />
            <span>{notice}</span>
          </div>
        )}

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="platform-login-email" className="block text-xs font-semibold text-slate-300 mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="platform-login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@festival.com"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 pl-9 pr-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                disabled={submitting}
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="platform-login-password" className="block text-xs font-semibold text-slate-300 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="platform-login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 pl-9 pr-10 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                disabled={submitting}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(prev => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 px-4 py-2.5 text-sm font-semibold text-white transition cursor-pointer"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
            <span>{submitting ? 'Verifying...' : 'Sign In'}</span>
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-800 space-y-2.5">
          <p className="text-xs text-slate-400 text-center">
            Need a new festival portal or login assistance?
          </p>
          <WhatsAppEnquiryButton variant="dark" label="WhatsApp Enquiry" />
        </div>
      </div>
    </div>
  );
}
