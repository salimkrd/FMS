'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  LayoutDashboard,
  Users,
  ClipboardCheck,
  Award,
  LogOut,
  Trophy,
  FileDown
} from 'lucide-react';
import { useFest } from '@/context/FestContext';
import { FestivalLogo, FestivalStatusBadge } from '@/components/domain/FestivalBrand';
import { DemoSandboxBanner } from '@/components/domain/DemoSandboxBanner';
import { FestioPlatformBadge } from '@/components/brand/FestioLogo';
import { auth } from '@/lib/firebase/client';
import { signOut } from 'firebase/auth';
import { resolveFestivalLoginUrl } from '@/lib/authRoutes';

interface TeamLayoutProps {
  children: React.ReactNode;
}

export const TeamLayout: React.FC<TeamLayoutProps> = ({ children }) => {
  const pathname = usePathname();
  const router = useRouter();
  const { currentTeamUser, teams, setCurrentTeamUser, theme, themeSyncState, festivalScope, portalUrls } = useFest();
  const [authChecking, setAuthChecking] = React.useState(true);
  const [verifiedRole, setVerifiedRole] = React.useState<string | null>(null);
  const loginRedirectRoute = resolveFestivalLoginUrl(festivalScope);
  const disabledLoginRoute = resolveFestivalLoginUrl(festivalScope, { error: 'disabled' });

  const matchedTeam = currentTeamUser
    ? teams.find(candidate => candidate.id === currentTeamUser.id) || currentTeamUser
    : null;
  const team = matchedTeam || (verifiedRole === 'ADMIN' || verifiedRole === 'SUPER_ADMIN' ? teams[0] || null : null);

  React.useEffect(() => {
    if (!auth) {
      setAuthChecking(false);
      router.replace(loginRedirectRoute);
      return;
    }
    const clientAuth = auth;
    let active = true;
    const unsubscribe = clientAuth.onAuthStateChanged(async (user) => {
      if (!user) {
        if (!active) return;
        setCurrentTeamUser(null);
        setVerifiedRole(null);
        setAuthChecking(false);
        router.replace(loginRedirectRoute);
        return;
      }
      try {
        let tokenResult = await user.getIdTokenResult();
        let role = tokenResult.claims.role as string | undefined;

        if (role !== 'TEAM_MANAGER' && role !== 'ADMIN' && role !== 'SUPER_ADMIN') {
          try {
            const syncRes = await fetch('/api/auth/sync-claims', {
              method: 'POST',
              headers: { Authorization: 'Bearer ' + await user.getIdToken() },
            });
            if (syncRes.ok) {
              tokenResult = await user.getIdTokenResult(true);
              role = tokenResult.claims.role as string | undefined;
            }
          } catch (syncErr) {
            console.warn('[TeamLayout] Claims auto-sync warning:', syncErr);
          }
        }

        const teamId = tokenResult.claims.teamId as string | undefined;
        const claimFestivalId = tokenResult.claims.festivalId as string | undefined;
        const claimFestivalSlug = tokenResult.claims.festivalSlug as string | undefined;

        if (role !== 'TEAM_MANAGER' && role !== 'ADMIN' && role !== 'SUPER_ADMIN') {
          await signOut(clientAuth);
          if (!active) return;
          setCurrentTeamUser(null);
          setVerifiedRole(null);
          setAuthChecking(false);
          router.replace(loginRedirectRoute);
          return;
        }

        const userIsLegacyRoot = !claimFestivalId || claimFestivalId === 'default';
        if (role !== 'SUPER_ADMIN') {
          if (festivalScope.isLegacyRoot && !userIsLegacyRoot) {
            if (claimFestivalSlug && claimFestivalSlug !== 'default') {
              router.replace(`/${encodeURIComponent(claimFestivalSlug)}/team`);
              return;
            }
            await signOut(clientAuth);
            if (!active) return;
            setCurrentTeamUser(null);
            setAuthChecking(false);
            router.replace(loginRedirectRoute);
            return;
          }
          if (!festivalScope.isLegacyRoot && claimFestivalId !== festivalScope.festivalId) {
            if (userIsLegacyRoot) {
              router.replace('/team');
              return;
            }
            if (claimFestivalSlug && claimFestivalSlug !== 'default') {
              router.replace(`/${encodeURIComponent(claimFestivalSlug)}/team`);
              return;
            }
            await signOut(clientAuth);
            if (!active) return;
            setCurrentTeamUser(null);
            setAuthChecking(false);
            router.replace(loginRedirectRoute);
            return;
          }
        }

        if (role === 'TEAM_MANAGER') {
          if (currentTeamUser && teamId && currentTeamUser.id !== teamId) {
            await signOut(clientAuth);
            if (!active) return;
            setCurrentTeamUser(null);
            setAuthChecking(false);
            router.replace(loginRedirectRoute);
            return;
          }

          if (!currentTeamUser || currentTeamUser.id !== teamId) {
            const idToken = await user.getIdToken();
            const verifyRes = await fetch('/api/auth/staff-login', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${idToken}`,
              },
              body: JSON.stringify(
                !festivalScope.isLegacyRoot && festivalScope.slug
                  ? { expectedFestivalSlug: festivalScope.slug }
                  : {}
              ),
            });
            const verifyData = await verifyRes.json().catch(() => ({}));
            if (!verifyRes.ok || !verifyData.success || !verifyData.team) {
              await signOut(clientAuth);
              if (!active) return;
              setCurrentTeamUser(null);
              setAuthChecking(false);
              const errMsg = String(verifyData.error || '');
              router.replace(errMsg.toLowerCase().includes('disabled') ? disabledLoginRoute : loginRedirectRoute);
              return;
            }
            if (!active) return;
            setCurrentTeamUser(verifyData.team);
          } else if (
            currentTeamUser.portalAccess === false ||
            (currentTeamUser as { status?: string }).status === 'DISABLED'
          ) {
            await signOut(clientAuth);
            if (!active) return;
            setCurrentTeamUser(null);
            setAuthChecking(false);
            router.replace(disabledLoginRoute);
            return;
          }
        }

        if (!active) return;
        setVerifiedRole(role);
        setAuthChecking(false);
      } catch (err) {
        console.warn('[TeamLayout] Token check error:', err);
        if (!active) return;
        setAuthChecking(false);
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [
    currentTeamUser,
    router,
    setCurrentTeamUser,
    festivalScope.festivalId,
    festivalScope.isLegacyRoot,
    festivalScope.slug,
    loginRedirectRoute,
    disabledLoginRoute,
  ]);

  const teamBase = portalUrls.teamPortal;
  const teamNavItems = [
    { name: 'Team Dashboard', href: teamBase, icon: LayoutDashboard },
    { name: 'My Participants', href: `${teamBase}/participants`, icon: Users },
    { name: 'Competition Registration', href: `${teamBase}/registration`, icon: ClipboardCheck },
    { name: 'Team Results & Standings', href: `${teamBase}/results`, icon: Award },
    { name: 'Export Page', href: `${teamBase}/export`, icon: FileDown },
  ];

  if (authChecking || !team) {
    return (
      <div className="festio-workspace-canvas min-h-screen flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-[#4F46E5] border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-xs text-[#475569] font-semibold">Loading Team Contingent Workspace...</p>
          <FestioPlatformBadge compact />
        </div>
      </div>
    );
  }

  return (
    <div className="festio-workspace-canvas flex min-h-dvh flex-col print:block print:min-h-0 print:bg-none print:bg-white">
      <header className="festio-app-header print:hidden sticky top-0 z-30 border-b border-[#DCE4F7] bg-white/90 shadow-xs shadow-indigo-950/[0.03] backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
          <div className="flex min-h-[68px] items-center justify-between gap-3 py-3">
            <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
              <FestivalLogo size={34} />
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[11px] font-extrabold text-white shadow-sm"
                style={{ backgroundColor: team.color || '#4F46E5' }}
                aria-label={`Team code ${team.code}`}
              >
                {team.code}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-2">
                  <h1 className="truncate text-sm font-bold leading-tight text-[#1E1B4B] sm:text-[15px]">
                    {team.name}
                  </h1>
                  <span className="hidden shrink-0 rounded-full border border-[#C7D2FE] bg-[#EEF2FF] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#4F46E5] sm:inline-flex">
                    Contingent
                  </span>
                </div>
                <p className="mt-1 hidden truncate text-[11px] font-medium text-[#475569] sm:block">
                  <span className="festival-name">{theme.festivalName || (themeSyncState === 'loading' ? 'Loading festival…' : 'Festival name unavailable')}</span>
                  <span className="px-1.5 text-[#CBD5E1]">·</span>
                  {theme.institutionName || (themeSyncState === 'loading' ? 'Loading institution…' : 'Institution unavailable')}
                </p>
                <p className="mt-1 truncate text-[10px] font-medium text-[#475569] sm:hidden">
                  <span className="festival-name">{theme.festivalName || (themeSyncState === 'loading' ? 'Loading festival…' : 'Festival name unavailable')}</span>
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <FestivalStatusBadge className="hidden md:inline-flex" />

              <div className="hidden items-center gap-3 rounded-xl border border-[#DCE4F7] bg-[#F8FAFF] px-3 py-2 text-xs lg:flex">
                <div className="flex items-center gap-1.5">
                  <Trophy className="h-3.5 w-3.5 text-[#F59E0B]" />
                  <span className="text-[#475569]">Rank</span>
                  <span className="font-bold text-[#1E1B4B]">#{team.rank || 1}</span>
                </div>
                <span className="h-4 w-px bg-[#DCE4F7]" />
                <div>
                  <span className="text-[#475569]">Points</span>
                  <span className="ml-1.5 font-bold text-[#4F46E5]">{team.totalPoints ?? 0}</span>
                </div>
              </div>

              <span className="hidden sm:inline-block max-w-44 truncate rounded-xl border border-[#DCE4F7] bg-white px-3 py-2 text-xs font-semibold text-[#1E1B4B]">
                {team.name} ({team.code})
              </span>

              {verifiedRole === 'SUPER_ADMIN' && (
                <Link
                  href="/super-admin"
                  aria-label="Return to Super Admin"
                  title="Return to Super Admin"
                  className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#C7D2FE] bg-[#EEF2FF] px-2.5 py-1.5 text-xs font-semibold text-[#4338CA] transition hover:border-[#A5B4FC] hover:bg-[#E0E7FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] sm:px-3"
                >
                  <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">Return to Super Admin</span>
                </Link>
              )}

              <button
                type="button"
                onClick={async () => {
                  if (auth) {
                    try {
                      await signOut(auth);
                    } catch (error) {
                      console.warn('Sign out error:', error);
                    }
                  }
                  setCurrentTeamUser(null);
                  router.push(loginRedirectRoute);
                }}
                aria-label="Sign out of Team Workspace"
                title="Sign out of Team Workspace"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DCE4F7] bg-white text-[#475569] transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>

          <nav aria-label="Team Manager navigation" className="-mx-3 flex items-center gap-1 overflow-x-auto border-t border-[#EEF2FF] px-3 sm:mx-0 sm:px-0">
            {teamNavItems.map(item => {
              const isActive = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex min-h-12 shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-xs font-semibold whitespace-nowrap transition-colors sm:px-4 ${
                    isActive
                      ? 'border-[#4F46E5] bg-[#EEF2FF]/75 text-[#4F46E5]'
                      : 'border-transparent text-[#475569] hover:border-[#C7D2FE] hover:bg-[#F8FAFF] hover:text-[#1E1B4B]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.name}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <DemoSandboxBanner />
      <main className="festio-app-main mx-auto w-full max-w-7xl flex-1 px-3 py-5 sm:px-6 sm:py-7 lg:px-8 lg:py-8 print:m-0 print:max-w-none print:p-0">
        {children}
      </main>
      <footer className="print:hidden border-t border-[#DCE4F7] bg-white/80 backdrop-blur-sm">
        <div className="mx-auto max-w-7xl px-3 py-3 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#475569]">
          <span className="truncate font-medium">
            {team.name} · {theme.festivalName || 'Team Contingent Portal'}
          </span>
          <FestioPlatformBadge compact />
        </div>
      </footer>
    </div>
  );
};
