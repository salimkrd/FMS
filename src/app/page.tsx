import Link from 'next/link';
import type { Metadata } from 'next';
import { FestivalService } from '@/services/festivalService';
import { ThemeService } from '@/services/themeService';
import { resolveFestivalScope } from '@/lib/firebase/festivalScope';
import type { PublicThemeSettings } from '@/types/fest';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Festival Platform | Multi-Client Festival Management',
  description: 'Single-domain multi-client festival management platform with isolated portals for each festival.',
};

export default async function PlatformLandingPage() {
  let activeFestivals: Awaited<ReturnType<typeof FestivalService.listFestivals>> = [];
  let primaryFestival: Awaited<ReturnType<typeof FestivalService.getPrimaryRootFestival>> | null = null;
  let primaryTheme: PublicThemeSettings | null = null;

  try {
    const [allFestivals, rootFest, rootTheme] = await Promise.all([
      FestivalService.listFestivals(),
      FestivalService.getPrimaryRootFestival(),
      ThemeService.getPublishedTheme(resolveFestivalScope(null)),
    ]);
    activeFestivals = allFestivals.filter(
      (fest) => fest.status === 'ACTIVE' && !fest.isLegacyRoot
    );
    primaryFestival = rootFest;
    primaryTheme = rootTheme;
  } catch {
    activeFestivals = [];
  }

  const primaryName = primaryTheme?.festivalName?.trim() || primaryFestival?.name || 'Sahithyolsav';
  const primaryTagline =
    primaryTheme?.tagline?.trim() ||
    primaryTheme?.heroBannerText?.trim() ||
    'Official Festival Results, Standings & Showcase Portal';
  const primaryLocation = primaryTheme?.location?.trim() || primaryTheme?.institutionName?.trim() || '';
  const primaryYear = primaryTheme?.year?.trim() || primaryFestival?.year || '';
  const primaryAccent = primaryTheme?.accentColor || '#FDBF0F';
  const primaryBg = primaryTheme?.primaryColor || '#86152C';

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <header className="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto max-w-6xl px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-300 font-bold text-sm">
              FP
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight text-white">Festival Platform</p>
              <p className="text-xs text-slate-400">Multi-Client Festival Management</p>
            </div>
          </div>

          <nav className="flex items-center gap-3">
            <Link
              href="/public"
              className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 transition-colors"
            >
              {primaryName} Portal
            </Link>
            <Link
              href="/login"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 transition-colors"
            >
              Sign In
            </Link>
          </nav>
        </div>
      </header>

      <section className="mx-auto max-w-6xl w-full px-6 py-14 flex-1">
        <div className="max-w-2xl">
          <span className="inline-flex items-center rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
            Single-Domain Platform
          </span>
          <h1 className="mt-4 text-3xl sm:text-4xl font-bold tracking-tight text-white">
            Isolated Festival Portals Under One Domain
          </h1>
          <p className="mt-3 text-slate-300 text-base leading-relaxed">
            Each client festival runs in its own isolated workspace with dedicated public results, admin controls, team manager portal, green-room console, judge marking, and participant access.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors"
            >
              Unified Portal Sign In
            </Link>
            <Link
              href="/public"
              className="rounded-lg border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800 transition-colors"
            >
              Open {primaryName} Public Site
            </Link>
          </div>
        </div>

        <div className="mt-14">
          <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-3">
            <h2 className="text-lg font-semibold text-white">Active Festivals</h2>
            <span className="text-xs text-slate-400">
              {activeFestivals.length + 1} live
            </span>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div
              className="rounded-xl border border-slate-700/80 p-5 flex flex-col justify-between gap-4 transition-colors"
              style={{
                background: primaryTheme?.heroBackgroundImageUrl && primaryTheme?.heroBackdropStyle === 'custom-image'
                  ? `linear-gradient(135deg, rgba(15, 23, 42, 0.86), rgba(15, 23, 42, 0.72)), url("${primaryTheme.heroBackgroundImageUrl}") center/cover no-repeat`
                  : `linear-gradient(135deg, ${primaryBg}CC 0%, #0F172A 100%)`,
              }}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-semibold" style={{ color: primaryAccent }}>
                    /public · Primary
                  </span>
                  {primaryYear ? (
                    <span className="rounded bg-black/40 border border-white/10 px-2 py-0.5 text-xs text-slate-200">
                      {primaryYear}
                    </span>
                  ) : null}
                </div>
                <h3 className="mt-2 text-base font-bold text-white">{primaryName}</h3>
                <p className="mt-1 text-xs text-slate-200/85 line-clamp-2">{primaryTagline}</p>
                {primaryLocation && (
                  <p className="mt-1.5 text-[11px] text-slate-300/80 truncate">{primaryLocation}</p>
                )}
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                <Link
                  href="/public"
                  className="flex-1 text-center rounded-lg px-3 py-2 text-xs font-bold text-slate-950 transition-opacity hover:opacity-90"
                  style={{ backgroundColor: primaryAccent }}
                >
                  Public Portal
                </Link>
                <Link
                  href="/login"
                  className="rounded-lg border border-white/20 bg-black/25 px-3 py-2 text-xs font-medium text-white hover:bg-black/40 transition-colors"
                >
                  Portal Login
                </Link>
              </div>
            </div>

            {activeFestivals.map((fest) => {
              const encodedSlug = encodeURIComponent(fest.slug);
              return (
                <div
                  key={fest.id}
                  className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 flex flex-col justify-between gap-4 hover:border-slate-700 transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono text-indigo-300">/{fest.slug}</span>
                      {fest.year ? (
                        <span className="rounded bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
                          {fest.year}
                        </span>
                      ) : null}
                    </div>
                    <h3 className="mt-2 text-base font-semibold text-white">{fest.name}</h3>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-800/80">
                    <Link
                      href={`/${encodedSlug}`}
                      className="flex-1 text-center rounded-lg bg-slate-800 px-3 py-2 text-xs font-medium text-white hover:bg-slate-700 transition-colors"
                    >
                      Public Portal
                    </Link>
                    <Link
                      href="/login"
                      className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors"
                    >
                      Portal Login
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-800/80 py-5 px-6 text-center text-xs text-slate-500">
        Multi-Client Festival Management Platform
      </footer>
    </main>
  );
}

