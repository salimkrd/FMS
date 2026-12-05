'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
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
import { auth } from '@/lib/firebase/client';
import { signOut } from 'firebase/auth';
import { UNIFIED_LOGIN_ROUTE, UNIFIED_STAFF_LOGIN_ROUTE, buildFestivalLoginUrl, buildUnifiedLoginUrl } from '@/lib/authRoutes';

interface TeamLayoutProps {
  children: React.ReactNode;
}

export const TeamLayout: React.FC<TeamLayoutProps> = ({ children }) => {
  const pathname = usePathname();
  const router = useRouter();
  const { currentTeamUser, teams, setCurrentTeamUser, theme, themeSyncState, festivalScope, portalUrls } = useFest();
  const [authChecking, setAuthChecking] = React.useState(true);
  const [verifiedRole, setVerifiedRole] = React.useState<string | null>(null);
  const loginRedirectRoute = pathname?.startsWith('/x/')
    ? UNIFIED_STAFF_LOGIN_ROUTE
    : !festivalScope.isLegacyRoot
      ? portalUrls.login
      : UNIFIED_LOGIN_ROUTE;
  const disabledLoginRoute =
    !festivalScope.isLegacyRoot && festivalScope.slug
      ? buildFestivalLoginUrl(festivalScope.slug, { error: 'disabled' })
      : buildUnifiedLoginUrl({ error: 'disabled' });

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
              body: JSON.stringify({}),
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
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-xs text-[#526070] font-medium">Loading Team Contingent Workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
          <div className="flex min-h-[68px] items-center justify-between gap-3 py-3">
            <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
              <FestivalLogo size={34} />
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[11px] font-extrabold text-white shadow-sm"
                style={{ backgroundColor: team.color || '#2563EB' }}
                aria-label={`Team code ${team.code}`}
              >
                {team.code}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-2">
                  <h1 className="truncate text-sm font-bold leading-tight text-slate-950 sm:text-[15px]">
                    {team.name}
                  </h1>
                  <span className="hidden shrink-0 rounded-full border border-blue-100 bg-blue-50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-blue-700 sm:inline-flex">
                    Contingent
                  </span>
                </div>
                <p className="mt-1 hidden truncate text-[11px] font-medium text-slate-500 sm:block">
                  <span className="festival-name">{theme.festivalName || (themeSyncState === 'loading' ? 'Loading festival…' : 'Festival name unavailable')}</span>
                  <span className="px-1.5 text-slate-300">·</span>
                  {theme.institutionName || (themeSyncState === 'loading' ? 'Loading institution…' : 'Institution unavailable')}
                </p>
                <p className="mt-1 truncate text-[10px] font-medium text-slate-500 sm:hidden">
                  <span className="festival-name">{theme.festivalName || (themeSyncState === 'loading' ? 'Loading festival…' : 'Festival name unavailable')}</span>
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <FestivalStatusBadge className="hidden md:inline-flex" />

              <div className="hidden items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs lg:flex">
                <div className="flex items-center gap-1.5">
                  <Trophy className="h-3.5 w-3.5 text-amber-500" />
                  <span className="text-slate-500">Rank</span>
                  <span className="font-bold text-slate-900">#{team.rank || 1}</span>
                </div>
                <span className="h-4 w-px bg-slate-200" />
                <div>
                  <span className="text-slate-500">Points</span>
                  <span className="ml-1.5 font-bold text-blue-700">{team.totalPoints ?? 0}</span>
                </div>
              </div>

              <span className="hidden min-[375px]:inline-flex max-w-40 truncate rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 sm:px-3 sm:py-2">
                {team.name} ({team.code})
              </span>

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
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>

          <nav aria-label="Team Manager navigation" className="-mx-3 flex items-center gap-1 overflow-x-auto border-t border-slate-100 px-3 sm:mx-0 sm:px-0">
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
                      ? 'border-blue-600 bg-blue-50/60 text-blue-700'
                      : 'border-transparent text-slate-500 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900'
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

      <main className="mx-auto w-full max-w-7xl flex-1 px-3 py-5 sm:px-6 sm:py-7 lg:px-8 lg:py-8">
        {children}
      </main>
    </div>
  );
};
