import Link from 'next/link';
import type { Metadata } from 'next';
import { FestivalService } from '@/services/festivalService';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Festival Platform | Multi-Client Festival Management',
  description: 'Single-domain multi-client festival management platform with isolated portals for each festival.',
};

export default async function PlatformLandingPage() {
  let activeFestivals: Awaited<ReturnType<typeof FestivalService.listFestivals>> = [];
  try {
    const allFestivals = await FestivalService.listFestivals();
    activeFestivals = allFestivals.filter(
      (fest) => fest.status === 'ACTIVE' && !fest.isLegacyRoot
    );
  } catch {
    activeFestivals = [];
  }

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
              href="/login"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/super-admin"
              className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 transition-colors"
            >
              Super Admin Console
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
              href="/super-admin"
              className="rounded-lg border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800 transition-colors"
            >
              Open Super Admin Console
            </Link>
          </div>
        </div>

        <div className="mt-14">
          <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-3">
            <h2 className="text-lg font-semibold text-white">Active Festivals</h2>
            <span className="text-xs text-slate-400">
              {activeFestivals.length} {activeFestivals.length === 1 ? 'festival' : 'festivals'} live
            </span>
          </div>

          {activeFestivals.length === 0 ? (
            <div className="mt-6 rounded-xl border border-slate-800 bg-slate-900/60 p-8 text-center">
              <p className="text-sm font-medium text-slate-200">No active client festivals published yet.</p>
              <p className="mt-1 text-xs text-slate-400">
                Use the Super Admin Console to set up and activate a new festival workspace.
              </p>
            </div>
          ) : (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
                        href={`/${encodedSlug}/login`}
                        className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors"
                      >
                        Portal Login
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <footer className="border-t border-slate-800/80 py-5 px-6 text-center text-xs text-slate-500">
        Multi-Client Festival Management Platform
      </footer>
    </main>
  );
}

