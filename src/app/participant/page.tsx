'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, Award, CalendarDays, CheckCircle2, Clock3, CloudCheck, DoorOpen, IdCard, LoaderCircle, LogOut, Medal, RefreshCw, Trophy, Users2 } from 'lucide-react';
import { ParticipantProfileEditor } from '@/components/domain/ParticipantProfileEditor';
import { DigitalIdCard } from '@/components/domain/DigitalIdCard';
import { ParticipantPhoto } from '@/components/domain/ParticipantPhoto';
import { useFest } from '@/context/FestContext';
import { FestivalLogo, FestivalStatusBadge } from '@/components/domain/FestivalBrand';
import { FestioPlatformBadge } from '@/components/brand/FestioLogo';
import { buildThemeCssVariables, contrastTextColor } from '@/domain/publicI18n';
import { collectThemeFontNames, festivalFontStylesheet } from '@/domain/festivalFonts';
import type { Participant } from '@/types/fest';

type Profile = Pick<Participant, 'id' | 'bib' | 'name' | 'place' | 'teamId' | 'teamName' | 'teamCode' | 'categoryName' | 'categoryId' | 'classGrade' | 'photoUrl' | 'idStatus' | 'email' | 'phone' | 'remarks'>;
type Entry = {
  registrationId: string; name: string; code: string; type: 'SOLO' | 'GROUP';
  mode: 'STAGE' | 'OFF_STAGE' | null; date: string; timeSlot: string;
  stageName: string; registrationStatus: string; groupName?: string;
  scheduleStatus: 'SCHEDULED' | 'LIVE' | 'COMPLETED';
  codeLetter?: string | null;
  published: boolean; score: number | null; grade: string | null;
  position: number | null; individualPoints: number; groupTeamPoints: number;
};
type PortalData = { profile: Profile; events: Entry[]; summary: {
  competitions: number; soloEvents: number; groupEvents: number; individualPoints: number
} };

export default function ParticipantDashboard() {
  const router = useRouter();
  const { theme, themeSyncState, portalUrls, scopedHeaders } = useFest();
  const cssVars = useMemo(() => buildThemeCssVariables(theme), [theme]);
  const themeFontsKey = useMemo(() => collectThemeFontNames(theme).join('|'), [theme]);
  const isLightSurface = contrastTextColor(cssVars['--fest-surface'] || '#1E1B19') === '#1A080B';
  const themedCanvasStyle = useMemo(
    () =>
      ({
        ...cssVars,
        backgroundColor: 'var(--fest-surface, #1E1B19)',
        color: 'var(--fest-text, #FFF8EE)',
        fontFamily: "var(--fest-body-font, 'Sora', sans-serif)",
        backgroundImage:
          'radial-gradient(760px 520px at 12% 8%, rgba(var(--fest-primary-rgb, 134, 21, 44), 0.2), transparent 65%), radial-gradient(680px 460px at 90% 14%, rgba(var(--fest-accent-rgb, 253, 191, 15), 0.14), transparent 65%), linear-gradient(180deg, var(--fest-surface, #1E1B19) 0%, rgba(var(--fest-surface-rgb, 27, 9, 11), 0.98) 100%)',
      }) as React.CSSProperties,
    [cssVars]
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const fontHref = festivalFontStylesheet(themeFontsKey ? themeFontsKey.split('|') : []);
    if (!fontHref) return;
    let themeLink = document.getElementById('fest-theme-fonts') as HTMLLinkElement | null;
    if (!themeLink) {
      themeLink = document.createElement('link');
      themeLink.id = 'fest-theme-fonts';
      themeLink.rel = 'stylesheet';
      document.head.appendChild(themeLink);
    }
    if (themeLink.href !== fontHref) {
      themeLink.href = fontHref;
    }
  }, [themeFontsKey]);

  const [data, setData] = useState<PortalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [error, setError] = useState('');
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [idOpen, setIdOpen] = useState(false);
  const requestInFlight = useRef(false);
  const hasLoadedOnce = useRef(false);

  const refresh = useCallback(async () => {
    if (requestInFlight.current) return;
    requestInFlight.current = true;
    if (hasLoadedOnce.current) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await fetch('/api/participant/me', {
        cache: 'no-store',
        credentials: 'same-origin',
        headers: scopedHeaders({ Accept: 'application/json' })
      });
      if (res.status === 401) {
        setData(null);
        hasLoadedOnce.current = false;
        setError('');
        router.replace(portalUrls.participantLogin);
        return;
      }
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Could not load dashboard.');
      if (!json.profile || !Array.isArray(json.events) || !json.summary) {
        throw new Error('The participant dashboard returned incomplete data. Please retry.');
      }
      setData(json);
      hasLoadedOnce.current = true;
      setLastSyncedAt(new Date());
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load participant details.');
    } finally {
      requestInFlight.current = false;
    setLoading(false);
    setRefreshing(false);
  }
}, [router, portalUrls.participantLogin, scopedHeaders]);

  useEffect(() => { void refresh(); }, [refresh]);

  // Participant data stays behind the authenticated API. Refresh on focus and
  // periodically so new registrations and published results appear without reload.
  useEffect(() => {
    let lastSyncedMs = Date.now();
    const refreshWhenVisible = (force = false) => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (!force && now - lastSyncedMs < 25_000) return;
      lastSyncedMs = now;
      void refresh();
    };
    const onFocusOrVisible = () => refreshWhenVisible(false);
    const interval = window.setInterval(() => refreshWhenVisible(true), 60_000);
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [refresh]);

  const logout = async () => {
    if (logoutLoading) return;
    setLogoutLoading(true);
    try {
      const response = await fetch('/api/participant/logout', { method: 'POST', credentials: 'same-origin', cache: 'no-store' });
      if (!response.ok) throw new Error('Unable to end the session. Please try again.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to end the session.');
      setLogoutLoading(false);
      return;
    }
    setData(null);
    router.replace(portalUrls.participantLogin);
    router.refresh();
  };

  if (loading) return (
    <div className="festio-workspace-canvas min-h-screen px-4 py-8" style={themedCanvasStyle}>
      <div className="mx-auto max-w-6xl animate-pulse space-y-5">
        <div className="h-[68px] rounded-2xl border" style={{ borderColor: 'var(--fest-container-border)', backgroundColor: 'var(--fest-card)' }} />
        <div className="h-44 rounded-2xl border" style={{ borderColor: 'var(--fest-container-border)', backgroundColor: 'var(--fest-card)' }} />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map(item => <div key={item} className="h-28 rounded-2xl border" style={{ borderColor: 'var(--fest-container-border)', backgroundColor: 'var(--fest-card)' }} />)}</div>
        <div className="h-64 rounded-2xl border" style={{ borderColor: 'var(--fest-container-border)', backgroundColor: 'var(--fest-card)' }} />
        <p className="text-center text-xs font-semibold" style={{ color: 'var(--fest-text-muted)' }}>Loading your Participant Portal…</p>
      </div>
    </div>
  );
  if (!data) return (
    <div className="festio-workspace-canvas min-h-screen flex items-center justify-center p-5" style={themedCanvasStyle}>
      <div
        className="border p-7 rounded-2xl max-w-md w-full space-y-4 text-center shadow-xl"
        style={{
          borderColor: 'var(--fest-container-border)',
          backgroundColor: 'var(--fest-card)',
          color: 'var(--fest-card-text)',
          borderRadius: 'var(--fest-radius, 1rem)',
        }}
      >
        <h1 className="font-extrabold text-xl" style={{ fontFamily: 'var(--fest-heading-font)' }}>Participant Portal</h1>
        <p className="text-sm text-rose-500">{error || 'Your session has expired. Please sign in again.'}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => { setLoading(true); void refresh(); }}
            className="text-sm font-bold rounded-xl border px-4 py-2 transition hover:opacity-90"
            style={{ borderColor: 'var(--fest-container-border)', color: 'var(--fest-card-text)' }}
          >
            Retry
          </button>
          <Link
            href={portalUrls.participantLogin}
            className="text-sm font-bold rounded-xl px-4 py-2 transition hover:opacity-90"
            style={{
              background: 'linear-gradient(135deg, var(--fest-primary), var(--fest-secondary))',
              color: 'var(--fest-on-primary, #FFFDF8)',
            }}
          >
            Sign In
          </Link>
        </div>
      </div>
    </div>
  );

  const { profile, events, summary } = data;
  const cardParticipant: Participant = {
    ...profile, email: '', phone: '', dob: '', remarks: '',
    registeredEventIds: events.map(e => e.registrationId)
  };
  const summaryCards = [
    { label: 'My Competitions', value: summary.competitions, icon: Trophy },
    { label: 'Individual Competitions', value: summary.soloEvents, icon: Medal },
    { label: 'Group Competitions', value: summary.groupEvents, icon: Users2 },
    { label: 'My Official Points', value: summary.individualPoints, icon: Award }
  ];

  return (
    <div className="festio-workspace-canvas min-h-screen flex flex-col" style={themedCanvasStyle}>
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          borderColor: 'var(--fest-container-border)',
          backgroundColor: 'rgba(var(--fest-nav-bg-rgb, 30, 27, 25), 0.9)',
          color: 'var(--fest-nav-text, var(--fest-text))',
        }}
      >
        <div className="mx-auto flex min-h-[68px] max-w-7xl items-center justify-between gap-2 px-3 sm:min-h-[76px] sm:gap-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <FestivalLogo size={38} />
            <div className="min-w-0">
              <span className="block truncate text-sm font-extrabold sm:text-base" style={{ color: 'var(--fest-nav-text, var(--fest-text))' }}>
                <span className="festival-name" style={{ fontFamily: 'var(--festival-name-font, var(--fest-heading-font))' }}>
                  {theme.festivalName || (themeSyncState === 'loading' ? 'Loading festival…' : 'Festival name unavailable')}
                </span>
              </span>
              <span className="block text-[11px] font-bold uppercase tracking-[0.12em]" style={{ color: 'var(--fest-accent)' }}>
                Participant Dashboard
              </span>
            </div>
          </div>
          <div className="hidden shrink-0 sm:block"><FestivalStatusBadge /></div>
          <button
            type="button"
            onClick={() => void logout()}
            disabled={logoutLoading}
            className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold transition hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 disabled:cursor-wait disabled:opacity-60 sm:px-3.5"
            style={{
              borderColor: 'var(--fest-container-border)',
              backgroundColor: 'rgba(var(--fest-surface-rgb, 30, 27, 25), 0.45)',
              color: 'var(--fest-nav-text, var(--fest-text))',
            }}
          >
            {logoutLoading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}<span>{logoutLoading ? 'Signing out…' : 'Logout'}</span>
          </button>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-3 py-5 sm:space-y-6 sm:px-6 sm:py-7 lg:px-8">
        {error && <div role="alert" className="flex items-start gap-2.5 rounded-2xl border border-amber-300/60 bg-amber-50/95 px-3.5 py-3 text-xs leading-5 text-amber-950 sm:px-4"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span>Could not refresh the latest portal data. Showing the last successfully loaded information. {error}</span></div>}
        <section
          className="flex flex-col gap-4 border p-4 shadow-sm sm:flex-row sm:flex-wrap sm:items-center sm:gap-5 sm:p-6 lg:p-7"
          style={{
            borderColor: 'var(--fest-container-border)',
            backgroundColor: 'var(--fest-card)',
            color: 'var(--fest-card-text)',
            borderRadius: 'var(--fest-radius, 1rem)',
          }}
        >
          <ParticipantPhoto
            photoUrl={profile.photoUrl}
            name={profile.name}
            shape="rounded"
            size="lg"
            className="shrink-0 border shadow-xs"
          />
          <div className="min-w-0 flex-1 basis-56">
            <p className="text-xs font-bold uppercase tracking-widest" style={{ color: 'var(--fest-accent)' }}>My Participant Profile</p>
            <h1 className="mt-1 break-words text-xl font-extrabold tracking-tight sm:text-2xl" style={{ fontFamily: 'var(--fest-heading-font)', color: 'var(--fest-card-text)' }}>
              {profile.name}
            </h1>
            <p className="mt-1 break-words text-sm opacity-80">{profile.teamName} ({profile.teamCode}) · {profile.categoryName}</p>
            <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-semibold sm:text-xs">
              {[
                `ID: ${profile.id}`,
                `Chest No: ${profile.bib}`,
                `Place: ${profile.place || 'Not added'}`,
                `Class: ${profile.classGrade || '—'}`,
              ].map((chip) => (
                <span
                  key={chip}
                  className="max-w-full break-words rounded-xl border px-2.5 py-1.5"
                  style={{
                    borderColor: 'var(--fest-container-border)',
                    backgroundColor: 'rgba(var(--fest-primary-rgb, 134, 21, 44), 0.1)',
                    color: 'var(--fest-card-text)',
                  }}
                >
                  {chip}
                </span>
              ))}
            </div>
          </div>
          <div className="grid w-full grid-cols-1 gap-2 sm:ml-auto sm:w-auto sm:min-w-[190px] sm:shrink-0">
            <ParticipantProfileEditor participantId={profile.id} profile={profile} onSaved={refresh} />
            <button
              type="button"
              onClick={() => setIdOpen(true)}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-center text-sm font-bold shadow-sm transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 cursor-pointer"
              style={{
                background: 'linear-gradient(135deg, var(--fest-primary), var(--fest-secondary))',
                color: 'var(--fest-on-primary, #FFFDF8)',
              }}
            >
              <IdCard className="h-5 w-5 shrink-0" /> <span className="min-w-0 break-words leading-snug">My Digital ID Card</span>
            </button>
          </div>
        </section>

        <section aria-label="Participant summary" className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 xl:grid-cols-4 sm:gap-4">
          {summaryCards.map(({ label, value, icon: Icon }) => (
            <div
              key={label}
              className="min-w-0 border p-3.5 shadow-sm sm:p-5"
              style={{
                borderColor: 'var(--fest-container-border)',
                backgroundColor: 'var(--fest-card)',
                color: 'var(--fest-card-text)',
                borderRadius: 'var(--fest-radius, 1rem)',
              }}
            >
              <div
                className="w-9 h-9 rounded-xl border flex items-center justify-center mb-3"
                style={{
                  borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.4)',
                  backgroundColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.14)',
                  color: 'var(--fest-accent)',
                }}
              >
                <Icon className="w-5 h-5" />
              </div>
              <p className="text-2xl font-black tabular-nums sm:text-3xl" style={{ fontFamily: 'var(--fest-heading-font)', color: 'var(--fest-card-text)' }}>{value}</p>
              <p className="text-xs font-medium opacity-75 mt-1">{label}</p>
            </div>
          ))}
        </section>

        <div
          className="flex items-start gap-3 border px-4 py-3.5 sm:px-5 sm:py-4"
          style={{
            borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.45)',
            backgroundColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.1)',
            color: 'var(--fest-text)',
            borderRadius: 'var(--fest-radius, 1rem)',
          }}
        >
          <CheckCircle2 className="w-5 h-5 shrink-0" style={{ color: 'var(--fest-accent)' }} />
          <p className="text-xs leading-relaxed">
            Individual points come from <strong>published Individual results only</strong>.
            Group competition awards count toward the team championship and never increase your individual points.
            Unpublished results remain confidential.
          </p>
        </div>

        <section
          className="border shadow-sm overflow-hidden"
          style={{
            borderColor: 'var(--fest-container-border)',
            backgroundColor: 'var(--fest-card)',
            color: 'var(--fest-card-text)',
            borderRadius: 'var(--fest-radius, 1rem)',
          }}
        >
          <div
            className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
            style={{
              borderColor: 'var(--fest-container-border)',
              backgroundColor: 'rgba(var(--fest-primary-rgb, 134, 21, 44), 0.08)',
            }}
          >
            <div className="min-w-0">
              <h2 className="text-lg font-extrabold" style={{ fontFamily: 'var(--fest-heading-font)', color: 'var(--fest-card-text)' }}>My Competitions &amp; Results</h2>
              <p className="text-xs opacity-75 mt-1">Events assigned to your participant record; published grades and awarded points are shown here.</p>
            </div>
            <div className="flex w-full shrink-0 flex-col gap-1.5 sm:w-auto sm:items-end">
              <button
                type="button"
                onClick={() => void refresh()}
                disabled={refreshing}
                className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 disabled:cursor-wait disabled:opacity-60 sm:w-auto cursor-pointer"
                style={{
                  borderColor: 'var(--fest-container-border)',
                  backgroundColor: 'rgba(var(--fest-surface-rgb, 30, 27, 25), 0.4)',
                  color: 'var(--fest-accent)',
                }}
              >
                {refreshing ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                {refreshing ? 'Refreshing…' : 'Refresh Portal'}
              </button>
              <span className="inline-flex items-center gap-1.5 text-[10px] opacity-75">
                <CloudCheck className="h-3.5 w-3.5" style={{ color: 'var(--fest-accent)' }} />
                {lastSyncedAt ? 'Updated at ' + lastSyncedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' · Auto-sync on' : 'Connecting to your latest data…'}
              </span>
            </div>
          </div>
          {events.length ? (
            <div className="divide-y" style={{ borderColor: 'var(--fest-container-border)' }}>
              {events.map(event => {
                const isCompleted = event.scheduleStatus === 'COMPLETED' || event.published;
                return (
                <article
                  key={event.registrationId}
                  className="flex flex-col gap-3.5 p-4 sm:gap-4 sm:p-5 md:flex-row md:items-center md:justify-between"
                  style={{ borderColor: 'var(--fest-container-border)' }}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap gap-2 items-center">
                      <span className="text-xs font-mono font-bold" style={{ color: 'var(--fest-accent)' }}>{event.code}</span>
                      <span
                        className="text-[10px] font-bold px-2 py-1 rounded-full border"
                        style={{
                          borderColor: 'rgba(var(--fest-primary-rgb, 134, 21, 44), 0.35)',
                          backgroundColor: 'rgba(var(--fest-primary-rgb, 134, 21, 44), 0.14)',
                          color: 'var(--fest-card-text)',
                        }}
                      >
                        {event.type === 'SOLO' ? 'Individual' : 'Group · Team points only'}
                      </span>
                      <span
                        className="text-[10px] font-semibold rounded-full px-2 py-1 border"
                        style={{ borderColor: 'var(--fest-container-border)' }}
                      >
                        {event.mode === 'STAGE' ? 'STAGE' : event.mode === 'OFF_STAGE' ? 'OFF STAGE' : 'UNCLASSIFIED'}
                      </span>
                      <span className={'text-[10px] font-bold rounded-full px-2 py-1 ' + (
                        event.scheduleStatus === 'LIVE' ? 'bg-rose-500/20 text-rose-400' :
                        event.scheduleStatus === 'COMPLETED' ? 'bg-emerald-500/20 text-emerald-400' :
                        'bg-slate-500/20 text-slate-300'
                      )}>
                        {event.scheduleStatus}
                      </span>
                      {isCompleted && event.codeLetter && (
                        <span
                          data-testid="participant-code-letter-badge"
                          className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-bold"
                          style={{
                            borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.45)',
                            backgroundColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.15)',
                            color: 'var(--fest-accent)',
                          }}
                        >
                          <span>Code Letter:</span>
                          <span className="font-mono font-black">{event.codeLetter}</span>
                        </span>
                      )}
                    </div>
                    <h3 className="break-words font-bold mt-2" style={{ fontFamily: 'var(--fest-heading-font)', color: 'var(--fest-card-text)' }}>{event.name}</h3>
                    {event.groupName && <p className="text-xs opacity-75 mt-0.5">{event.groupName}</p>}
                    <div className="text-xs opacity-80 mt-2 flex flex-wrap gap-x-4 gap-y-1">
                      {event.date && <span className="flex items-center gap-1"><CalendarDays className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--fest-accent)' }} /> {event.date}</span>}
                      {event.timeSlot && <span className="flex items-center gap-1"><Clock3 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--fest-accent)' }} /> {event.timeSlot}</span>}
                      {event.stageName && <span className="flex items-center gap-1"><DoorOpen className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--fest-accent)' }} /> {event.stageName}</span>}
                    </div>
                  </div>
                  <div className="shrink-0 rounded-xl p-3 md:bg-transparent md:p-0 md:text-right">
                    {event.published ? (
                      <>
                        <p className="text-sm font-black" style={{ color: 'var(--fest-card-text)' }}>Grade {event.grade || '—'}</p>
                        <p className="text-xs opacity-75 mt-0.5">
                          {event.position ? 'Position #' + event.position : 'No Prize'}
                        </p>
                        <p className="text-sm font-bold mt-1" style={{ color: 'var(--fest-accent)' }}>
                          +{event.type === 'SOLO' ? event.individualPoints : event.groupTeamPoints} {event.type === 'SOLO' ? 'individual pts' : 'team pts'}
                        </p>
                      </>
                    ) : (
                      <span
                        className="inline-flex max-w-full items-center text-xs font-semibold px-3 py-2 rounded-xl border"
                        style={{
                          borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.35)',
                          backgroundColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.1)',
                          color: 'var(--fest-accent)',
                        }}
                      >
                        {event.registrationStatus === 'APPROVED' ? 'Result Not Published' : 'Registration Pending'}
                      </span>
                    )}
                  </div>
                </article>
                );
              })}
            </div>
          ) : (
            <div className="px-4 py-12 text-center text-sm opacity-75 sm:py-14">
              No registrations are linked to this Participant ID yet. Contact your Team Manager.
            </div>
          )}
        </section>
        <p className="px-3 pb-1 text-center text-[11px] leading-5 sm:text-xs" style={{ color: 'var(--fest-text-muted)' }}>This is a read-only participant workspace. Competition registration is managed by the authorized Team Manager.</p>
        <div className="print:hidden pb-4 flex justify-center">
          <FestioPlatformBadge tone={isLightSurface ? 'light' : 'dark'} compact />
        </div>
      </main>
      <DigitalIdCard participant={cardParticipant} isOpen={idOpen} onClose={() => setIdOpen(false)} authMode="participant" />
    </div>
  );
}
