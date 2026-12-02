'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Plus,
  ExternalLink,
  ShieldCheck,
  LogOut,
  Loader2,
  Globe,
  Settings,
  AlertCircle,
  CheckCircle2,
  Users,
  Download,
  Palette,
} from 'lucide-react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase/client';
import type { FestivalLocale, FestivalRecord } from '@/types/fest';

export default function SuperAdminPage() {
  const router = useRouter();
  const [authChecking, setAuthChecking] = useState(true);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [festivals, setFestivals] = useState<FestivalRecord[]>([]);
  const [primaryFestival, setPrimaryFestival] = useState<FestivalRecord | null>(null);
  const [loadingList, setLoadingList] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [createdFestivalForBuilder, setCreatedFestivalForBuilder] = useState<{ id: string; name: string } | null>(null);

  // Create Festival modal/panel state
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [slug, setSlug] = useState('');
  const [institutionName, setInstitutionName] = useState('');
  const [defaultLocale, setDefaultLocale] = useState<FestivalLocale>('en');
  const [scoringPreset, setScoringPreset] = useState<'sahithyolsav-v1' | 'custom-blank'>('sahithyolsav-v1');
  const [createAdminAccount, setCreateAdminAccount] = useState(true);
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminDisplayName, setAdminDisplayName] = useState('');

  const loadFestivals = useCallback(async (user: User) => {
    setLoadingList(true);
    setError('');
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/super-admin/festivals', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not load festivals.');
      }
      setFestivals(Array.isArray(data.festivals) ? data.festivals : []);
      setPrimaryFestival(data.primaryFestival || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch festivals.');
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    if (!auth) {
      router.replace('/login');
      return;
    }

    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        try {
          const bootRes = await fetch('/api/super-admin/bootstrap', { cache: 'no-store' });
          const bootData = await bootRes.json().catch(() => ({}));
          if (bootRes.ok && bootData.initialized === false) {
            setAuthChecking(false);
            router.replace('/super-admin/setup');
            return;
          }
        } catch {
          // fall through to /login
        }
        setAuthChecking(false);
        router.replace('/login');
        return;
      }

      try {
        const tokenRes = await user.getIdTokenResult();
        const claimRole = tokenRes.claims.role as string | undefined;

        if (db) {
          const userSnap = await getDoc(doc(db, 'users', user.uid));
          const uData = userSnap.data();
          const isAllowed =
            userSnap.exists() &&
            uData?.status === 'ACTIVE' &&
            uData?.disabled !== true &&
            uData?.role === 'SUPER_ADMIN';
          if (!isAllowed || claimRole !== 'SUPER_ADMIN') {
            await signOut(auth!);
            router.replace('/login');
            return;
          }
        } else if (claimRole !== 'SUPER_ADMIN') {
          await signOut(auth!);
          router.replace('/login');
          return;
        }

        setCurrentUser(user);
        setAuthChecking(false);
        await loadFestivals(user);
      } catch {
        if (auth) await signOut(auth).catch(() => {});
        router.replace('/login');
      }
    });

    return () => unsub();
  }, [router, loadFestivals]);

  const handleCreateFestival = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || creating) return;
    setError('');
    setSuccessMsg('');
    setCreating(true);

    try {
      const token = await currentUser.getIdToken();
      const payload = {
        name,
        year,
        slug: slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''),
        institutionName: institutionName || name,
        defaultLocale,
        enabledLocales: ['en', 'ml', 'ar'] as FestivalLocale[],
        scoringPreset,
        status: 'ACTIVE',
        ...(createAdminAccount
          ? {
              adminAccount: {
                email: adminEmail,
                password: adminPassword,
                displayName: adminDisplayName || `${name} Admin`,
              },
            }
          : {}),
      };

      const res = await fetch('/api/super-admin/festivals', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not create festival.');
      }

      setSuccessMsg(
        `Festival "${data.festival.name}" created at /${data.festival.slug}` +
          (data.admin?.email ? ` (Admin: ${data.admin.email})` : '')
      );
      setCreatedFestivalForBuilder({ id: data.festival.id, name: data.festival.name });
      setShowCreate(false);
      setName('');
      setSlug('');
      setInstitutionName('');
      setAdminEmail('');
      setAdminPassword('');
      setAdminDisplayName('');
      await loadFestivals(currentUser);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create festival.');
    } finally {
      setCreating(false);
    }
  };

  const handleStatusChange = async (festivalId: string, status: 'ACTIVE' | 'DRAFT' | 'ARCHIVED') => {
    if (!currentUser) return;
    setError('');
    try {
      const token = await currentUser.getIdToken();
      const res = await fetch(`/api/super-admin/festivals/${encodeURIComponent(festivalId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not update status.');
      await loadFestivals(currentUser);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  const handleDownloadBackup = async (targetFestival?: FestivalRecord) => {
    if (!currentUser) return;
    setError('');
    try {
      const token = await currentUser.getIdToken();
      const query = targetFestival ? `?festivalId=${encodeURIComponent(targetFestival.id)}` : '';
      const res = await fetch(`/api/super-admin/backup${query}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const pkg = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(pkg.error || 'Backup export failed.');
      const blob = new Blob([JSON.stringify(pkg, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = targetFestival
        ? `festival-backup-${targetFestival.slug}-${new Date().toISOString().slice(0, 10)}.json`
        : `platform-registry-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setSuccessMsg(
        targetFestival
          ? `Downloaded full backup for "${targetFestival.name}".`
          : 'Downloaded platform registry backup.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Backup export failed.');
    }
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center gap-2 text-sm">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>Verifying Super Admin access...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/70 backdrop-blur">
        <div className="mx-auto max-w-6xl px-4 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-blue-600 flex items-center justify-center">
              <ShieldCheck className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-base font-bold text-white">Super Admin Console</h1>
              <p className="text-xs text-slate-400">
                Chief Administrator · Multi-Festival Provisioning &amp; Control
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(prev => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 px-3.5 py-2 text-xs font-semibold text-white transition cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Add New Festival</span>
            </button>
            <button
              type="button"
              onClick={() => handleDownloadBackup()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3 py-2 text-xs font-medium text-slate-200 transition cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Platform Backup</span>
            </button>
            <button
              type="button"
              onClick={() => auth && signOut(auth).then(() => router.replace('/login'))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3 py-2 text-xs font-medium text-slate-200 transition cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 space-y-6">
        <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Chief Administrator</p>
            <p className="mt-1 truncate text-xs font-bold text-white">{currentUser?.email || 'Super Admin'}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Active Festivals</p>
            <p className="mt-1 text-lg font-bold text-emerald-300">
              {festivals.filter(f => f.status === 'ACTIVE').length}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Draft / Archived</p>
            <p className="mt-1 text-lg font-bold text-amber-300">
              {festivals.filter(f => f.status !== 'ACTIVE').length}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Unified Login URL</p>
            <p className="mt-1 text-xs font-mono text-blue-300">/login</p>
          </div>
        </section>
        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-200">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-200">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-400" />
              <span>{successMsg}</span>
            </div>
            {createdFestivalForBuilder && (
              <Link
                href={`/super-admin/festivals/${encodeURIComponent(createdFestivalForBuilder.id)}/theme-builder`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300 transition"
              >
                <Palette className="h-3.5 w-3.5" />
                <span>Open Theme Builder for {createdFestivalForBuilder.name}</span>
              </Link>
            )}
          </div>
        )}

        {showCreate && (
          <form
            onSubmit={handleCreateFestival}
            className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">Create Client Festival & Admin</h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="text-xs text-slate-400 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Festival Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (!slug) {
                      setSlug(
                        e.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, '-')
                          .replace(/^-+|-+$/g, '')
                      );
                    }
                  }}
                  placeholder="e.g. Sahithyolsav 2019"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  URL Slug (domain.com/{slug || 'slug'})
                </label>
                <input
                  type="text"
                  required
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                  placeholder="e.g. 2019 or sahithyolsav-2019"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Year</label>
                <input
                  type="text"
                  required
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  placeholder="2019"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Institution / Client Name</label>
                <input
                  type="text"
                  value={institutionName}
                  onChange={(e) => setInstitutionName(e.target.value)}
                  placeholder="Campus / Organization Name"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Default Public Language</label>
                <select
                  value={defaultLocale}
                  onChange={(e) => setDefaultLocale(e.target.value as FestivalLocale)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                >
                  <option value="en">English (en)</option>
                  <option value="ml">Malayalam (ml)</option>
                  <option value="ar">Arabic (ar)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Initial Scoring / Mark System</label>
                <select
                  value={scoringPreset}
                  onChange={(e) => setScoringPreset(e.target.value as 'sahithyolsav-v1' | 'custom-blank')}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                >
                  <option value="sahithyolsav-v1">Use Sahithyolsav Point System (Preset)</option>
                  <option value="custom-blank">Custom Mark System (Editable in Fest Admin)</option>
                </select>
              </div>
            </div>

            <div className="border-t border-slate-800 pt-4 space-y-3">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={createAdminAccount}
                  onChange={(e) => setCreateAdminAccount(e.target.checked)}
                />
                <span>Provision a dedicated Festival Admin login for this client</span>
              </label>

              {createAdminAccount && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <input
                    type="text"
                    value={adminDisplayName}
                    onChange={(e) => setAdminDisplayName(e.target.value)}
                    placeholder="Admin Name"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                  <input
                    type="email"
                    required={createAdminAccount}
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="admin@client.com"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                  <input
                    type="password"
                    required={createAdminAccount}
                    minLength={8}
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Password (min 8 chars)"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={creating}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 px-4 py-2 text-sm font-semibold text-white cursor-pointer"
              >
                {creating && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{creating ? 'Creating Festival...' : 'Create Festival'}</span>
              </button>
            </div>
          </form>
        )}

        <section className="space-y-3">
          {(() => {
            const visibleFestivals: FestivalRecord[] = [
              ...(primaryFestival && !festivals.some(f => f.isLegacyRoot || f.id === 'default')
                ? [primaryFestival]
                : []),
              ...festivals,
            ];

            return (
              <>
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-300">
                    Festivals ({visibleFestivals.length})
                  </h2>
                  {loadingList && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
                </div>

                {visibleFestivals.length === 0 && !loadingList ? (
                  <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-10 text-center">
                    <p className="text-sm font-medium text-slate-300">No festivals configured yet.</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Click &ldquo;Add New Festival&rdquo; to set up your first isolated festival workspace.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {visibleFestivals.map((fest) => {
                      const isPrimaryRoot = Boolean(fest.isLegacyRoot || fest.id === 'default');
                      const publicHref = isPrimaryRoot ? '/public' : `/${fest.slug}`;
                      const adminHref = isPrimaryRoot ? '/admin' : `/${fest.slug}/admin`;
                      return (
                        <div
                          key={fest.id}
                          className="rounded-2xl border border-slate-800 bg-slate-900 p-5 flex flex-col justify-between gap-4"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <h3 className="text-base font-bold text-white">{fest.name}</h3>
                                  {isPrimaryRoot && (
                                    <span className="rounded-full bg-blue-500/15 border border-blue-400/30 px-2 py-0.5 text-[10px] font-semibold text-blue-300">
                                      Primary Festival
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-slate-400 mt-0.5">
                                  URL: <code className="text-blue-300">{publicHref}</code> · Year: {fest.year}
                                </p>
                              </div>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                  fest.status === 'ACTIVE'
                                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                    : fest.status === 'DRAFT'
                                      ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                                      : 'bg-slate-700 text-slate-300'
                                }`}
                              >
                                {fest.status}
                              </span>
                            </div>
                            {fest.adminEmail && (
                              <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-slate-400">
                                <Users className="h-3.5 w-3.5" />
                                <span>Festival Admin: {fest.adminEmail}</span>
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-800">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                href={publicHref}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-200"
                              >
                                <Globe className="h-3.5 w-3.5" />
                                <span>Public Site</span>
                                <ExternalLink className="h-3 w-3" />
                              </Link>
                              <Link
                                href={adminHref}
                                className="inline-flex items-center gap-1 rounded-lg bg-blue-600/20 border border-blue-500/40 hover:bg-blue-600/30 px-2.5 py-1.5 text-xs font-semibold text-blue-300"
                              >
                                <Settings className="h-3.5 w-3.5" />
                                <span>Control Admin</span>
                              </Link>
                              <Link
                                href={`/super-admin/festivals/${encodeURIComponent(fest.id)}/theme-builder`}
                                className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 border border-amber-400/40 hover:bg-amber-500/25 px-2.5 py-1.5 text-xs font-semibold text-amber-300"
                              >
                                <Palette className="h-3.5 w-3.5" />
                                <span>Theme Builder</span>
                              </Link>
                              <button
                                type="button"
                                onClick={() => handleDownloadBackup(fest)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-200 cursor-pointer"
                              >
                                <Download className="h-3.5 w-3.5" />
                                <span>Backup</span>
                              </button>
                            </div>

                            {!isPrimaryRoot && (
                              <select
                                aria-label={`Status for ${fest.name}`}
                                value={fest.status}
                                onChange={(e) =>
                                  handleStatusChange(fest.id, e.target.value as 'ACTIVE' | 'DRAFT' | 'ARCHIVED')
                                }
                                className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-200"
                              >
                                <option value="ACTIVE">ACTIVE</option>
                                <option value="DRAFT">DRAFT</option>
                                <option value="ARCHIVED">ARCHIVED</option>
                              </select>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            );
          })()}
        </section>
      </main>
    </div>
  );
}
