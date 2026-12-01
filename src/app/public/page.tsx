'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useFest } from '@/context/FestContext';
import { PosterDownloadDialog } from '@/components/domain/PosterDownloadDialog';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { PublicIcon, formatPublicFestivalDates } from '@/components/layout/PublicIcon';
import { AnimatedBrandRibbon } from '@/components/domain/AnimatedBrandRibbon';
import type { CompetitionResult, ResultRank } from '@/types/fest';
import { getPodiumResultRanks } from '@/domain/publicResults';
import { calculateTopScorers, type TopScorerRow } from '@/domain/topScorers';
import { PUBLIC_I18N, isPublicSectionVisible } from '@/domain/publicI18n';

export default function FestivalPublicHomePage() {
  const {
    theme,
    localizedTheme,
    activeLocale,
    teams,
    results,
    categories,
    competitions,
    registrations,
    participants,
    schedules,
    teamsSyncState,
    resultsSyncState,
    portalUrls,
    festivalScope,
  } = useFest();

  const t = PUBLIC_I18N[activeLocale];
  const isLegacy = festivalScope.isLegacyRoot;

  // Visibility toggles from theme.publicSections
  const showHero = isPublicSectionVisible(theme, 'hero');
  const showChampionship = isPublicSectionVisible(theme, 'championship');
  const showResults = isPublicSectionVisible(theme, 'results');
  const showSchedule = isPublicSectionVisible(theme, 'schedule');
  const showTopScorers = isPublicSectionVisible(theme, 'topScorers');
  const showPosters = isPublicSectionVisible(theme, 'posters');
  const showGallery = isPublicSectionVisible(theme, 'gallery');
  const showDirectory = isPublicSectionVisible(theme, 'directory');

  // Active Division Tab for Latest Results Gazette
  const [activeDivisionTab, setActiveDivisionTab] = useState<string>('ALL');

  // Quick Competition Result Finder form state
  const [finderCategory, setFinderCategory] = useState<string>('all');
  const [finderEvent, setFinderEvent] = useState<string>('all');
  const [finderInput, setFinderInput] = useState<string>('');
  const [finderHasSearched, setFinderHasSearched] = useState<boolean>(false);
  const [matchedRecord, setMatchedRecord] = useState<{
    result: CompetitionResult;
    rank: ResultRank;
  } | null>(null);

  const publishedResults = useMemo(
    () => results.filter(r => r.resultStatus === 'PUBLISHED'),
    [results]
  );

  const sortedTeams = useMemo(
    () => [...teams].sort((a, b) => (b.totalPoints || 0) - (a.totalPoints || 0)),
    [teams]
  );

  const leaderMargin = useMemo(() => {
    if (sortedTeams.length < 2) return 0;
    return (sortedTeams[0]?.totalPoints || 0) - (sortedTeams[1]?.totalPoints || 0);
  }, [sortedTeams]);

  const availableFinderEvents = useMemo(() => {
    if (finderCategory === 'all') return competitions;
    return competitions.filter(
      c => c.categoryId === finderCategory || c.categoryName.toLowerCase() === finderCategory.toLowerCase()
    );
  }, [competitions, finderCategory]);

  const topScorers = useMemo(() => {
    if (!showTopScorers) return [];
    const merged = new Map<string, TopScorerRow>();
    for (const mode of ['STAGE', 'OFF_STAGE'] as const) {
      for (const row of calculateTopScorers(mode, competitions, results, registrations, participants)) {
        const existing = merged.get(row.participantId);
        if (!existing) {
          merged.set(row.participantId, { ...row });
        } else {
          existing.totalPoints += row.totalPoints;
          existing.competitionsCount += row.competitionsCount;
        }
      }
    }
    return Array.from(merged.values())
      .sort((a, b) => b.totalPoints - a.totalPoints)
      .slice(0, 6);
  }, [showTopScorers, competitions, results, registrations, participants]);

  const upcomingSchedules = useMemo(
    () => schedules.slice(0, 6),
    [schedules]
  );

  const handleQuickSearch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setFinderHasSearched(true);

    const query = finderInput.trim().toLowerCase();
    if (!query && finderCategory === 'all' && finderEvent === 'all') {
      setMatchedRecord(null);
      return;
    }

    for (const res of publishedResults) {
      if (finderCategory !== 'all') {
        if (res.categoryName.toLowerCase() !== finderCategory.toLowerCase()) continue;
      }

      if (finderEvent !== 'all') {
        const eventMatch =
          res.competitionId === finderEvent ||
          res.competitionCode.toLowerCase() === finderEvent.toLowerCase() ||
          res.competitionName.toLowerCase() === finderEvent.toLowerCase();
        if (!eventMatch) continue;
      }

      if (query) {
        const foundRank = res.ranks.find(rk => {
          const nameMatch = rk.candidateName.toLowerCase().includes(query);
          const bibMatch = rk.bib.toLowerCase().includes(query) || (`#${rk.bib.toLowerCase()}`).includes(query);
          const teamMatch = rk.teamName.toLowerCase().includes(query) || rk.teamCode.toLowerCase().includes(query);
          return nameMatch || bibMatch || teamMatch;
        });

        if (foundRank) {
          setMatchedRecord({ result: res, rank: foundRank });
          return;
        }

        if (
          res.competitionName.toLowerCase().includes(query) ||
          res.competitionCode.toLowerCase().includes(query)
        ) {
          const rank1 = res.ranks.find(rk => rk.rank === 1) || res.ranks[0];
          if (rank1) {
            setMatchedRecord({ result: res, rank: rank1 });
            return;
          }
        }
      } else {
        const rank1 = res.ranks.find(rk => rk.rank === 1) || res.ranks[0];
        if (rank1) {
          setMatchedRecord({ result: res, rank: rank1 });
          return;
        }
      }
    }

    setMatchedRecord(null);
  };

  const filteredLatestResults = useMemo(() => {
    if (activeDivisionTab === 'ALL') return publishedResults;
    return publishedResults.filter(res => {
      const catLower = res.categoryName.toLowerCase();
      const tabLower = activeDivisionTab.toLowerCase();
      return catLower === tabLower || catLower.includes(tabLower);
    });
  }, [publishedResults, activeDivisionTab]);

  const formattedDates = useMemo(
    () => formatPublicFestivalDates(localizedTheme.festivalStartDate, localizedTheme.festivalEndDate),
    [localizedTheme.festivalStartDate, localizedTheme.festivalEndDate]
  );

  const festivalTitle = localizedTheme.festivalName?.trim() || 'Festival';
  const institutionTitle = localizedTheme.institutionName?.trim() || t.venuePending;
  const taglineTitle = localizedTheme.tagline?.trim() || '';
  const heroNarrative = localizedTheme.heroBannerText?.trim() || '';

  const heroLayout = theme.heroLayout || 'split';
  const containerMode = theme.containerMode || 'full-bleed';
  const showHeroBadge = theme.showHeroBadge !== false;
  const showHeroStats = theme.showHeroStats !== false;

  return (
    <PublicLayout fullBleed>
      <div
        className="font-body antialiased text-[#1A080B] w-full"
        style={{ backgroundColor: containerMode === 'full-bleed' ? 'var(--fest-accent, #FDBF0F)' : 'var(--fest-surface, #1B090B)' }}
      >
        <div
          className={
            containerMode === 'boxed'
              ? 'max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 space-y-6'
              : containerMode === 'floating'
                ? 'max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-6 space-y-6'
                : 'w-full'
          }
        >
          {/* HERO SECTION */}
          {showHero && (
            <section
              className={`relative z-20 w-full text-[#FFF8EE] overflow-x-clip overflow-y-visible border ${
                isLegacy ? 'inspirath-halftone-hero' : 'client-hero-bg'
              }`}
              style={{
                borderRadius: containerMode === 'full-bleed' ? '0px' : 'var(--fest-radius, 0.875rem)',
                borderColor: 'var(--fest-container-border, #2A0C0C)',
              }}
              id="home"
            >
              <div className={`max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 relative z-10 ${heroLayout === 'compact' ? 'pt-10 pb-12' : 'pt-14 sm:pt-20 pb-20 sm:pb-24'}`}>
                <div className={`grid grid-cols-1 gap-10 items-center ${heroLayout === 'centered' ? 'text-center justify-items-center' : 'lg:grid-cols-12'}`}>
                  {/* Left Hero Identity Column */}
                  <div className={`${heroLayout === 'centered' ? 'flex flex-col items-center max-w-3xl' : 'lg:col-span-7 flex flex-col items-start'}`}>
                    {/* Institution / Host Badge */}
                    {showHeroBadge && <div
                      className="inline-flex items-center gap-2 max-w-full px-3.5 py-1.5 rounded border shadow-sm mb-7"
                      style={{
                        backgroundColor: 'rgba(var(--fest-primary-rgb, 74, 10, 28), 0.92)',
                        borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.55)',
                      }}
                    >
                      <span
                        className="w-2 h-2 rounded-full animate-pulse"
                        style={{ backgroundColor: 'var(--fest-accent, #FDBF0F)' }}
                      />
                      <span className="font-body text-sm sm:text-base font-semibold tracking-[0.04em] leading-snug text-[#FFF8EE]">
                        {institutionTitle}
                      </span>
                    </div>}

                    {isLegacy ? (
                      <div className="w-full max-w-3xl mb-10">
                        <Image
                          src="/images/theme.png"
                          alt="Proactive Paradigms"
                          width={512}
                          height={179}
                          priority
                          className="w-full h-auto object-contain select-none"
                        />
                      </div>
                    ) : (
                      <div className="w-full max-w-3xl mb-8 space-y-3">
                        <h1 className="font-brand festival-name text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white uppercase leading-tight">
                          {festivalTitle}
                        </h1>
                        {taglineTitle && (
                          <p
                            className="text-base sm:text-xl font-bold tracking-wide"
                            style={{ color: 'var(--fest-accent, #FDBF0F)' }}
                          >
                            {taglineTitle}
                          </p>
                        )}
                        {heroNarrative && heroLayout !== 'compact' && (
                          <p className="text-sm sm:text-base text-white/85 leading-relaxed max-w-2xl">
                            {heroNarrative}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Dates & Location Badges */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-w-lg w-full mb-9">
                      <div
                        className="flex items-center gap-3.5 py-3 px-4 rounded-xl bg-[#1A080B]/75 border backdrop-blur-md shadow-md min-w-0 w-full"
                        style={{ borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.35)' }}
                      >
                        <div
                          className="w-10 h-10 rounded-lg border flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.14)',
                            borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.4)',
                          }}
                        >
                          <PublicIcon name="calendar_month" className="text-[var(--fest-accent,#FDBF0F)] text-[22px]" />
                        </div>
                        <div className="flex flex-col min-w-0 justify-center">
                          <span className="text-xs sm:text-[13px] font-bold text-[#FFF8EE] tracking-tight leading-snug whitespace-nowrap">
                            {formattedDates}
                          </span>
                        </div>
                      </div>

                      <div
                        className="flex items-center gap-3.5 py-3 px-4 rounded-xl bg-[#1A080B]/75 border backdrop-blur-md shadow-md min-w-0 w-full"
                        style={{ borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.35)' }}
                      >
                        <div
                          className="w-10 h-10 rounded-lg border flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.14)',
                            borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.4)',
                          }}
                        >
                          <PublicIcon name="location_on" className="text-[var(--fest-accent,#FDBF0F)] text-[22px]" />
                        </div>
                        <div className="flex flex-col min-w-0 justify-center">
                          <span className="text-xs sm:text-[13px] font-bold text-[#FFF8EE] tracking-tight leading-snug whitespace-normal break-words">
                            {isLegacy ? (
                              <>
                                Madin Suffa Campus
                                <br />
                                Vavoor Edavannapara
                              </>
                            ) : (
                              institutionTitle
                            )}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Primary CTAs */}
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full sm:w-auto">
                      {showResults && (
                        <Link
                          className="px-7 py-3.5 rounded text-[#1A080B] font-body text-sm sm:text-base uppercase tracking-wider font-bold shadow-lg border-2 inline-flex items-center justify-center gap-2.5 group cursor-pointer leading-none whitespace-nowrap w-full sm:w-auto transition-transform hover:scale-[1.01]"
                          style={{
                            backgroundColor: 'var(--fest-accent, #FDBF0F)',
                            borderColor: 'var(--fest-accent, #FDBF0F)',
                          }}
                          data-path="results-directory"
                          href="#results-directory"
                        >
                          <PublicIcon name="verified" className="text-[20px] text-[#1A080B]" />
                          <span className="tracking-wide">{t.exploreResults}</span>
                        </Link>
                      )}

                      {showChampionship && (
                        <Link
                          className="px-7 py-3.5 rounded text-[#FFF8EE] font-body text-sm sm:text-base uppercase tracking-wider font-bold border-2 backdrop-blur-md inline-flex items-center justify-center gap-2.5 group shadow-lg cursor-pointer leading-none whitespace-nowrap w-full sm:w-auto bg-black/30 hover:bg-black/45 transition-colors"
                          style={{ borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.7)' }}
                          data-path="team-championship"
                          href="#team-championship"
                        >
                          <PublicIcon name="leaderboard" className="text-[20px] text-[var(--fest-accent,#FDBF0F)]" />
                          <span className="tracking-wide">{t.teamChampionship}</span>
                        </Link>
                      )}
                    </div>
                  </div>

                  {/* Right Hero Visual */}
                  {(isLegacy || (showHeroStats && heroLayout !== 'compact')) && (
                  <div className={`${heroLayout === 'centered' ? 'w-full max-w-md' : 'lg:col-span-5'} relative flex items-center justify-center py-2`}>
                    {isLegacy ? (
                      <>
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <div className="sm:w-[450px] sm:h-[450px] rounded-full border border-[#FDBF0F]/30 opacity-50 w-[460px] h-[460px] animated-halo" />
                          <div className="rounded-full border border-[#FDBF0F]/15 opacity-30 w-[520px] h-[520px]" />
                        </div>
                        <div className="relative z-10 w-full flex flex-col items-center max-w-lg">
                          <div
                            className="w-full flex justify-center pendulum-lamp"
                            style={{
                              transformOrigin: 'center top',
                              animation: '4.2s ease-in-out 0s infinite alternate none running lampSwing',
                            }}
                          >
                            <Image
                              src="/images/lamp.png"
                              alt={`The Scholar's Lamp of ${festivalTitle}`}
                              width={512}
                              height={512}
                              priority
                              className="w-full h-auto object-contain select-none animated-lamp"
                              style={{
                                transformOrigin: 'top center',
                                animation: 'lampFlameGlow 3.6s ease-in-out infinite',
                              }}
                            />
                          </div>
                        </div>
                      </>
                    ) : (
                      <div
                        className="public-dynamic-card w-full max-w-sm border p-8 bg-[#12060A]/75 text-center shadow-2xl space-y-5"
                        style={{
                          borderRadius: 'var(--fest-radius, 1.5rem)',
                          borderColor: 'var(--fest-container-border, rgba(var(--fest-accent-rgb, 253, 191, 15), 0.45))',
                        }}
                      >
                        {localizedTheme.logoUrl ? (
                          <img
                            src={localizedTheme.logoUrl}
                            alt={festivalTitle}
                            className="mx-auto h-36 w-36 rounded-2xl object-contain bg-white/95 p-3 shadow-lg"
                          />
                        ) : (
                          <div
                            className="mx-auto h-32 w-32 rounded-3xl flex items-center justify-center text-5xl font-extrabold text-[#1A080B] shadow-xl"
                            style={{ backgroundColor: 'var(--fest-accent, #FDBF0F)' }}
                          >
                            {festivalTitle.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="space-y-1">
                          <p className="font-brand festival-name text-xl font-bold text-white uppercase tracking-wider">
                            {festivalTitle}
                          </p>
                          <p className="text-xs text-white/70">{formattedDates}</p>
                        </div>
                        <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/10 text-center">
                          <div>
                            <p className="text-lg font-extrabold text-white">{competitions.length}</p>
                            <p className="text-[10px] uppercase tracking-wider text-white/60">Events</p>
                          </div>
                          <div>
                            <p className="text-lg font-extrabold" style={{ color: 'var(--fest-accent, #FDBF0F)' }}>
                              {publishedResults.length}
                            </p>
                            <p className="text-[10px] uppercase tracking-wider text-white/60">{t.publishedBadge}</p>
                          </div>
                          <div>
                            <p className="text-lg font-extrabold text-white">{teams.length}</p>
                            <p className="text-[10px] uppercase tracking-wider text-white/60">Teams</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                  )}
                </div>
              </div>

              {isLegacy && <AnimatedBrandRibbon />}
            </section>
          )}

          {/* Legacy Thematic Exposition */}
          {isLegacy && showHero && (
            <section
              className="relative z-0 w-full border-b border-[#D69700] pt-24 sm:pt-28 pb-14 sm:pb-16"
              style={{ backgroundColor: 'var(--fest-accent, #FDBF0F)' }}
            >
              <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
                <div className="max-w-4xl mx-auto text-center">
                  <div className="inline-flex items-center gap-2.5 mb-5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#4A0A1C]" />
                    <span className="font-body text-xs uppercase tracking-[0.24em] text-[#4A0A1C] font-extrabold px-3 py-1 rounded border border-[#4A0A1C]/30 bg-[#F5B300]/80">
                      The Idea Behind the Theme
                    </span>
                    <span className="w-1.5 h-1.5 rounded-full bg-[#4A0A1C]" />
                  </div>
                  <h2 className="font-cinematic-editorial text-2xl sm:text-4xl font-extrabold text-[#1A080B] tracking-[0.16em] mb-4 uppercase drop-shadow-sm">
                    Proactive Paradigms
                  </h2>
                  <div className="w-16 h-1 bg-[#4A0A1C] mx-auto mb-8 rounded-full opacity-30" />
                  <p className="font-editorial text-base md:text-lg text-[#2D1217] leading-relaxed max-w-3xl mx-auto font-medium text-center">
                    “Proactive Paradigms” represents a shift from reacting to problems after they emerge to anticipating
                    challenges and preparing meaningful solutions in advance. It calls upon Ulama to understand changing
                    realities and create relevant approaches across education, public life, human rights and media.
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* RESULTS & STANDINGS CONSOLE */}
          {(showChampionship || showResults) && (
            <section
              className="w-full console-dark-bg text-[#FFF8EE] border-b border-black/40 py-10 sm:py-12"
              id="team-championship"
            >
              <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
                <div
                  className="flex items-center justify-between mb-8 pb-4 border-b"
                  style={{ borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.25)' }}
                >
                  <div>
                    <span
                      className="text-sm uppercase tracking-[0.2em] font-bold"
                      style={{ color: 'var(--fest-accent, #FDBF0F)' }}
                    >
                      {t.ratifiedPortal}
                    </span>
                    <h2 className="font-cinematic-editorial text-lg sm:text-2xl font-bold text-[#FFF8EE] mt-1 tracking-[0.12em] uppercase">
                      {t.resultsAndStandings}
                    </h2>
                  </div>
                  <div className="hidden sm:flex items-center gap-2 text-[13px] text-[#FFF8EE]/80 font-medium">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                    <span>
                      {t.officialLiveStanding} • {localizedTheme.year || localizedTheme.festivalStartDate?.slice(0, 4) || 'Live'}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                  {/* House Championship Standings */}
                  {showChampionship && (
                    <div className={`${showResults ? 'lg:col-span-6' : 'lg:col-span-12'} flex flex-col gap-4`}>
                      <div className="flex items-center justify-between mb-1">
                        <h3 className="font-cinematic-editorial text-lg font-bold text-[#FFF8EE] flex items-center gap-2 tracking-[0.1em] uppercase">
                          <PublicIcon name="trophy" className="text-[var(--fest-accent,#FDBF0F)] text-[24px]" />
                          <span>{t.houseStandings}</span>
                        </h3>
                        <Link
                          href={portalUrls.publicChampionship}
                          className="text-sm font-bold uppercase tracking-wider hover:underline"
                          style={{ color: 'var(--fest-accent, #FDBF0F)' }}
                        >
                          {t.viewAllTeams} &rarr;
                        </Link>
                      </div>

                      {teamsSyncState === 'loading' ? (
                        <div className="public-dynamic-card p-5 sm:p-6 rounded-lg bg-[#4A0A1C]/60 border border-white/15 text-center">
                          <p className="text-sm font-semibold text-[#FFF8EE]">{t.loadingText}</p>
                        </div>
                      ) : teamsSyncState === 'error' ? (
                        <div className="public-dynamic-card p-5 sm:p-6 rounded-lg bg-[#4A0A1C]/60 border border-white/15 text-center">
                          <p className="text-sm font-semibold text-[#FFF8EE]">Championship standings are temporarily unavailable.</p>
                        </div>
                      ) : sortedTeams.length === 0 ? (
                        <div className="public-dynamic-card p-5 sm:p-6 rounded-lg bg-[#4A0A1C]/60 border border-white/15 text-center">
                          <PublicIcon name="leaderboard" className="text-[var(--fest-accent,#FDBF0F)] text-[36px] mb-2 inline-block" />
                          <h4 className="text-base font-bold text-[#FFF8EE]">Championship Standings Awaiting Tabulation</h4>
                        </div>
                      ) : (
                        sortedTeams.slice(0, 4).map((team, idx) => {
                          const isLeader = idx === 0;
                          return (
                            <div
                              key={team.id}
                              className={`public-dynamic-card bg-[#4A0A1C]/85 text-[#FFF8EE] rounded-lg p-3 sm:p-4 shadow-lg flex items-center justify-between gap-3 ${
                                isLeader ? 'border-2' : 'border'
                              }`}
                              style={{
                                borderColor: isLeader
                                  ? 'var(--fest-accent, #FDBF0F)'
                                  : 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.3)',
                              }}
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                <div
                                  className={`w-12 h-12 shrink-0 rounded-lg flex flex-col items-center justify-center font-bold ${
                                    isLeader ? 'text-[#1A080B]' : 'bg-[#1D0B0F] text-[#FDBF0F] border border-white/20'
                                  }`}
                                  style={isLeader ? { backgroundColor: 'var(--fest-accent, #FDBF0F)' } : undefined}
                                >
                                  <span className="text-[10px] uppercase leading-none font-bold">{t.rankLabel}</span>
                                  <span className="text-lg font-extrabold leading-none mt-1">
                                    {String(idx + 1).padStart(2, '0')}
                                  </span>
                                </div>
                                <div className="min-w-0 flex-1">
                                  <h4 className="truncate text-sm sm:text-lg font-bold text-[#FFF8EE]">{team.name}</h4>
                                  <p className="truncate text-xs text-[#FFF8EE]/80 mt-0.5 font-medium">
                                    {team.zone || team.code || 'House'} {isLeader && leaderMargin > 0 ? `• +${leaderMargin} pts` : ''}
                                  </p>
                                </div>
                              </div>
                              <div className="shrink-0 text-right tabular-nums">
                                <span
                                  className="block text-xl sm:text-2xl leading-none font-extrabold"
                                  style={{ color: isLeader ? 'var(--fest-accent, #FDBF0F)' : '#FFF8EE' }}
                                >
                                  {team.totalPoints || 0}
                                </span>
                                <span className="block text-[10px] sm:text-xs text-[#FFF8EE]/80 uppercase tracking-wider font-bold">
                                  {t.pointsLabel}
                                </span>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}

                  {/* Quick Competition Result Finder */}
                  {showResults && (
                    <div className={`${showChampionship ? 'lg:col-span-6' : 'lg:col-span-12'} flex flex-col`}>
                      <div className="flex items-center justify-between mb-1">
                        <h3 className="font-cinematic-editorial text-lg font-bold text-[#FFF8EE] flex items-center gap-2 tracking-[0.1em] uppercase">
                          <PublicIcon name="manage_search" className="text-[var(--fest-accent,#FDBF0F)] text-[24px]" />
                          <span>{t.quickResultFinder}</span>
                        </h3>
                        <span className="text-sm font-bold" style={{ color: 'var(--fest-accent, #FDBF0F)' }}>
                          {t.instantTabulation}
                        </span>
                      </div>

                      <div
                        className="public-dynamic-card bg-[#4A0A1C]/90 text-[#FFF8EE] rounded-lg p-4 sm:p-5 border shadow-lg mt-1"
                        style={{ borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.35)' }}
                      >
                        <p className="text-[13px] text-[#FFF8EE]/90 mb-4">{t.finderHelp}</p>

                        <form className="space-y-4" onSubmit={handleQuickSearch}>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <label
                                className="block text-xs uppercase tracking-wider font-bold mb-1.5"
                                style={{ color: 'var(--fest-accent, #FDBF0F)' }}
                                htmlFor="finder-category"
                              >
                                {t.categoryDivision}
                              </label>
                              <select
                                className="w-full bg-[#1A080B] border border-white/25 rounded px-3.5 py-3 text-sm font-body text-[#FFF8EE] font-medium focus:outline-none cursor-pointer"
                                id="finder-category"
                                value={finderCategory}
                                onChange={e => {
                                  setFinderCategory(e.target.value);
                                  setFinderEvent('all');
                                }}
                              >
                                <option value="all">{t.allCategories}</option>
                                {categories.map(cat => (
                                  <option key={cat.id} value={cat.name}>
                                    {cat.name}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label
                                className="block text-xs uppercase tracking-wider font-bold mb-1.5"
                                style={{ color: 'var(--fest-accent, #FDBF0F)' }}
                                htmlFor="finder-event"
                              >
                                {t.competitionEvent}
                              </label>
                              <select
                                className="w-full bg-[#1A080B] border border-white/25 rounded px-3.5 py-3 text-sm font-body text-[#FFF8EE] font-medium focus:outline-none cursor-pointer"
                                id="finder-event"
                                value={finderEvent}
                                onChange={e => setFinderEvent(e.target.value)}
                              >
                                <option value="all">{t.allRatifiedEvents}</option>
                                {availableFinderEvents.map(comp => (
                                  <option key={comp.id} value={comp.id}>
                                    {comp.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div className="flex gap-2 pt-1">
                            <div className="relative flex-1">
                              <input
                                className="w-full bg-[#1A080B] border border-white/25 rounded px-4 py-3 text-sm font-body text-[#FFF8EE] placeholder:text-[#FFF8EE]/50 focus:outline-none"
                                id="finder-input"
                                placeholder={t.finderPlaceholder}
                                type="text"
                                value={finderInput}
                                onChange={e => setFinderInput(e.target.value)}
                              />
                            </div>
                            <button
                              className="px-5 sm:px-7 py-3 border rounded font-body text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-md cursor-pointer text-[#1A080B] whitespace-nowrap"
                              style={{
                                backgroundColor: 'var(--fest-accent, #FDBF0F)',
                                borderColor: 'var(--fest-accent, #FDBF0F)',
                              }}
                              type="submit"
                            >
                              <PublicIcon name="search" className="text-[20px] text-[#1A080B]" />
                              <span>{t.lookupButton}</span>
                            </button>
                          </div>
                        </form>

                        <div
                          className="mt-4 sm:mt-5 p-3 sm:p-4 rounded bg-[#1A080B] border"
                          style={{ borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.35)' }}
                          id="finder-preview"
                        >
                          {matchedRecord ? (
                            <div>
                              <div className="flex items-center justify-between pb-2 border-b border-white/10 mb-3">
                                <span
                                  className="text-xs uppercase font-bold tracking-wider"
                                  style={{ color: 'var(--fest-accent, #FDBF0F)' }}
                                >
                                  {t.matchedRecord}
                                </span>
                                <span className="px-2.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-bold uppercase">
                                  {t.publishedBadge}
                                </span>
                              </div>
                              <div className="flex items-start justify-between gap-4">
                                <div>
                                  <h5 className="text-lg font-bold text-[#FFF8EE]">{matchedRecord.rank.candidateName}</h5>
                                  <p className="text-[13px] text-[#FFF8EE]/90 mt-0.5 font-medium">
                                    Bib #{matchedRecord.rank.bib} • {matchedRecord.rank.teamName} • {matchedRecord.result.categoryName}
                                  </p>
                                  <p className="text-sm font-semibold mt-1" style={{ color: 'var(--fest-accent, #FDBF0F)' }}>
                                    {matchedRecord.result.competitionName}
                                  </p>
                                </div>
                                <div className="text-right shrink-0">
                                  <span
                                    className="inline-block px-3 py-1 text-[#1A080B] text-sm font-bold rounded shadow-sm"
                                    style={{ backgroundColor: 'var(--fest-accent, #FDBF0F)' }}
                                  >
                                    {matchedRecord.rank.rank ? `${t.rankLabel} ${matchedRecord.rank.rank}` : 'Contestant'} • {t.gradeLabel} {matchedRecord.rank.grade || '—'}
                                  </span>
                                </div>
                              </div>
                            </div>
                          ) : finderHasSearched && (finderInput.trim() || finderCategory !== 'all' || finderEvent !== 'all') ? (
                            <div className="text-center py-4">
                              <PublicIcon name="search_off" className="text-[var(--fest-accent,#FDBF0F)] text-[32px] block mb-1" />
                              <p className="text-[13px] font-bold text-[#FFF8EE]">{t.noMatchingRecord}</p>
                              <p className="text-xs text-[#FFF8EE]/70 mt-1">{t.noMatchingHint}</p>
                            </div>
                          ) : (
                            <div className="text-center py-4">
                              <PublicIcon name="manage_search" className="text-[var(--fest-accent,#FDBF0F)] text-[30px] block mb-1 opacity-60" />
                              <p className="text-xs text-[#FFF8EE]/80 font-medium">{t.finderPrompt}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* LATEST RESULTS GAZETTE */}
          {showResults && (
            <section
              className="w-full border-b border-black/15 py-10 sm:py-12"
              style={{ backgroundColor: 'var(--fest-accent, #FDBF0F)' }}
              id="results-directory"
            >
              <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
                <div className="text-center max-w-3xl mx-auto mb-10">
                  <div className="inline-flex items-center gap-2 mb-3">
                    <span className="w-2 h-2 rounded-full bg-[#4A0A1C] animate-pulse" />
                    <span className="font-body text-xs uppercase tracking-[0.2em] text-[#4A0A1C] font-extrabold bg-black/5 px-3.5 py-1 rounded border border-black/15">
                      {t.latestResultsEyebrow}
                    </span>
                    <span className="w-2 h-2 rounded-full bg-[#4A0A1C] animate-pulse" />
                  </div>
                  <h2 className="font-cinematic-editorial text-2xl sm:text-4xl font-extrabold text-[#1A080B] tracking-[0.12em] uppercase">
                    {t.latestResultsTitle}
                  </h2>
                  <div className="w-16 h-1 bg-[#4A0A1C] mx-auto my-3 rounded-full opacity-30" />
                  <p className="font-body text-sm sm:text-base text-[#2D1217] font-medium leading-relaxed">
                    {t.latestResultsSubtitle}
                  </p>

                  <div className="flex flex-wrap items-center justify-center gap-2 mt-6">
                    <button
                      type="button"
                      onClick={() => setActiveDivisionTab('ALL')}
                      className={`px-4 py-1.5 rounded-full font-body text-xs uppercase tracking-wider transition-all cursor-pointer ${
                        activeDivisionTab === 'ALL'
                          ? 'bg-[#1A080B] text-white font-bold shadow-sm'
                          : 'bg-black/10 text-[#1A080B] hover:bg-[#1A080B] hover:text-white font-semibold'
                      }`}
                    >
                      {t.allEventsTab}
                    </button>

                    {categories.map(cat => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setActiveDivisionTab(cat.name)}
                        className={`px-4 py-1.5 rounded-full font-body text-xs uppercase tracking-wider transition-all cursor-pointer ${
                          activeDivisionTab === cat.name
                            ? 'bg-[#1A080B] text-white font-bold shadow-sm'
                            : 'bg-black/10 text-[#1A080B] hover:bg-[#1A080B] hover:text-white font-semibold'
                        }`}
                      >
                        {cat.name}
                      </button>
                    ))}
                  </div>
                </div>

                {resultsSyncState === 'loading' ? (
                  <div className="max-w-md mx-auto text-center py-12 px-6 rounded-xl bg-black/10 border border-black/15">
                    <p className="text-sm font-semibold text-[#1A080B]">{t.loadingText}</p>
                  </div>
                ) : filteredLatestResults.length === 0 ? (
                  <div className="max-w-md mx-auto text-center py-12 px-6 rounded-xl bg-black/10 border border-black/15">
                    <PublicIcon name="rate_review" className="text-[#1A080B] text-[40px] block mb-2" />
                    <h4 className="text-lg font-bold text-[#1A080B]">{t.noResultsTitle}</h4>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-6xl mx-auto">
                    {filteredLatestResults.slice(0, 6).map(res => {
                      const podiumRanks = getPodiumResultRanks(res.ranks);
                      return (
                        <div
                          key={res.id}
                          className="public-dynamic-card text-[#FFF8EE] rounded-xl p-4 sm:p-5 border shadow-xl flex flex-col justify-between"
                          style={{
                            background: 'linear-gradient(145deg, var(--fest-primary, #4A0A1C) 0%, #1F0D12 100%)',
                            borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.35)',
                          }}
                        >
                          <div>
                            <div className="flex items-center justify-between pb-3 border-b border-white/15 mb-4">
                              <span
                                className="text-xs uppercase font-extrabold tracking-wider"
                                style={{ color: 'var(--fest-accent, #FDBF0F)' }}
                              >
                                {res.categoryName} • #{res.competitionCode}
                              </span>
                              <span className="px-2.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-bold uppercase">
                                {t.publishedBadge}
                              </span>
                            </div>

                            <h3 className="font-cinematic-editorial text-lg font-bold text-[#FFF8EE] mb-2 tracking-[0.08em] uppercase">
                              {res.competitionName}
                            </h3>

                            <div className="space-y-2 mt-3">
                              {podiumRanks.map(rk => (
                                <div
                                  key={rk.registrationId}
                                  className="flex items-center justify-between p-2 rounded bg-[#1A080B]/80 border border-white/10"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <span
                                      className={`w-6 h-6 rounded-full font-bold text-xs flex items-center justify-center shrink-0 ${
                                        rk.rank === 1 ? 'text-[#1A080B]' : rk.rank === 2 ? 'bg-[#D8C8B7] text-[#1A080B]' : 'bg-white/15 text-white'
                                      }`}
                                      style={rk.rank === 1 ? { backgroundColor: 'var(--fest-accent, #FDBF0F)' } : undefined}
                                    >
                                      {rk.rank}
                                    </span>
                                    <div className="min-w-0">
                                      <h4 className="text-[13px] font-bold text-[#FFF8EE] truncate">{rk.candidateName}</h4>
                                      <p className="text-xs text-[#FFF8EE]/80 truncate">
                                        Bib #{rk.bib} • {rk.teamName}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="text-right shrink-0 pl-2">
                                    <span
                                      className="text-xs font-bold block"
                                      style={rk.rank === 1 ? { color: 'var(--fest-accent, #FDBF0F)' } : undefined}
                                    >
                                      {t.gradeLabel} {rk.grade || '—'}
                                    </span>
                                    <span className="text-[11px] text-[#FFF8EE]/70 font-medium">
                                      {t.rankLabel} {rk.rank}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>

                          <div className="mt-6 pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3">
                            <span className="text-[11px] text-[#FFF8EE]/70">
                              {res.publishedDate ? `${t.publishedLabel}: ${res.publishedDate}` : t.publishedBadge}
                            </span>
                            <div className="flex items-center gap-4">
                              {showPosters && <PosterDownloadDialog result={res} theme={localizedTheme} />}
                              <Link
                                href={`${portalUrls.publicCompetition}/${res.competitionId}`}
                                className="text-xs font-bold hover:text-white flex items-center gap-1 group transition-colors"
                                style={{ color: 'var(--fest-accent, #FDBF0F)' }}
                              >
                                <span>{t.fullResultLabel}</span>
                                <PublicIcon name="arrow_forward" className="text-[16px]" />
                              </Link>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {showDirectory && (
                  <div className="text-center mt-10">
                    <Link
                      className="inline-flex items-center justify-center gap-2 px-6 sm:px-8 py-3.5 rounded bg-[#1A080B] hover:bg-black text-white border-2 border-[#1A080B] font-body text-xs sm:text-sm font-bold uppercase tracking-wider shadow-lg transition-colors cursor-pointer max-w-full"
                      href={portalUrls.publicDirectory}
                    >
                      <PublicIcon name="menu_book" className="text-[20px] shrink-0" />
                      <span className="whitespace-nowrap">
                        {t.viewAllResults} ({publishedResults.length})
                      </span>
                    </Link>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* LIVE & UPCOMING SCHEDULE SECTION */}
          {showSchedule && upcomingSchedules.length > 0 && (
            <section className="w-full bg-[#15080C] text-[#FFF8EE] border-b border-white/10 py-10 sm:py-12">
              <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
                <div className="mb-7">
                  <h2 className="font-cinematic-editorial text-xl sm:text-2xl font-bold text-white uppercase tracking-wider">
                    {t.scheduleSectionTitle}
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-white/70">{t.scheduleSectionSubtitle}</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {upcomingSchedules.map((slot) => (
                    <div
                      key={slot.id}
                      className="public-dynamic-card rounded-xl border border-white/15 bg-white/5 p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold uppercase tracking-wider" style={{ color: 'var(--fest-accent, #FDBF0F)' }}>
                          {slot.stageName}
                        </span>
                        <span className="rounded px-2 py-0.5 text-[10px] font-bold uppercase bg-white/10 text-white/90">
                          {slot.status}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-white">{slot.competitionName}</h3>
                      <p className="text-xs text-white/70">
                        {slot.categoryName} • {slot.date} {slot.startTime}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* TOP SCORERS SECTION */}
          {showTopScorers && topScorers.length > 0 && (
            <section className="w-full bg-[#1C0B10] text-[#FFF8EE] border-b border-white/10 py-10 sm:py-12">
              <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
                <div className="mb-7">
                  <h2 className="font-cinematic-editorial text-xl sm:text-2xl font-bold text-white uppercase tracking-wider">
                    {t.topScorersSectionTitle}
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-white/70">{t.topScorersSectionSubtitle}</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {topScorers.map((entry, idx) => (
                    <div
                      key={entry.participantId || `${entry.bib}-${idx}`}
                      className="public-dynamic-card rounded-xl border border-white/15 bg-black/35 p-4 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="h-9 w-9 rounded-full flex items-center justify-center font-extrabold text-xs text-[#1A080B] shrink-0"
                          style={{ backgroundColor: 'var(--fest-accent, #FDBF0F)' }}
                        >
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-white truncate">{entry.name}</h3>
                          <p className="text-xs text-white/70 truncate">
                            {entry.bib} • {entry.teamName}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-lg font-extrabold" style={{ color: 'var(--fest-accent, #FDBF0F)' }}>
                          {entry.totalPoints}
                        </p>
                        <p className="text-[10px] uppercase text-white/60">{t.pointsLabel}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* POSTERS & GALLERY SHOWCASE STRIP */}
          {(showPosters || showGallery) && (
            <section className="w-full bg-[#12060A] text-[#FFF8EE] border-b border-white/10 py-10">
              <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-2 gap-6">
                {showPosters && (
                  <div className="public-dynamic-card rounded-xl border border-white/15 bg-white/5 p-6 flex flex-col justify-between gap-4">
                    <div>
                      <h3 className="text-lg font-bold text-white uppercase tracking-wide">{t.postersSectionTitle}</h3>
                      <p className="mt-1 text-xs sm:text-sm text-white/75">{t.postersSectionSubtitle}</p>
                    </div>
                    <div>
                      <Link
                        href={portalUrls.publicPosters}
                        className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#1A080B]"
                        style={{ backgroundColor: 'var(--fest-accent, #FDBF0F)' }}
                      >
                        <span>{t.openPostersGallery}</span>
                      </Link>
                    </div>
                  </div>
                )}

                {showGallery && (
                  <div className="public-dynamic-card rounded-xl border border-white/15 bg-white/5 p-6 flex flex-col justify-between gap-4">
                    <div>
                      <h3 className="text-lg font-bold text-white uppercase tracking-wide">{t.gallerySectionTitle}</h3>
                      <p className="mt-1 text-xs sm:text-sm text-white/75">{t.gallerySectionSubtitle}</p>
                    </div>
                    <div>
                      <Link
                        href={portalUrls.publicGallery}
                        className="inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10"
                        style={{ borderColor: 'var(--fest-accent, #FDBF0F)' }}
                      >
                        <span>{t.openPhotoGallery}</span>
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* OFFICIAL PUBLISHED RESULTS DIRECTORY BANNER */}
          {showDirectory && (
            <section className="w-full banner-ruby-bg text-[#FFF8EE] border-b border-black/30 py-8 sm:py-10">
              <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
                <div
                  className="public-dynamic-card max-w-4xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6 bg-black/35 border rounded-xl p-5 sm:p-6 backdrop-blur-sm shadow-2xl"
                  style={{ borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.55)' }}
                >
                  <div>
                    <div className="inline-flex items-center gap-2 mb-2">
                      <PublicIcon name="badge" className="text-[var(--fest-accent,#FDBF0F)] text-[22px]" />
                      <span
                        className="text-sm uppercase tracking-widest font-bold"
                        style={{ color: 'var(--fest-accent, #FDBF0F)' }}
                      >
                        {t.directoryBannerEyebrow}
                      </span>
                    </div>
                    <h3 className="font-cinematic-editorial text-lg sm:text-2xl font-bold text-[#FFF8EE] tracking-[0.12em] uppercase">
                      {t.directoryBannerTitle}
                    </h3>
                    <p className="text-xs sm:text-[13px] text-[#FFF8EE]/90 font-normal mt-1 max-w-xl leading-relaxed">
                      {t.directoryBannerDesc}
                    </p>
                  </div>

                  <Link
                    className="px-8 py-4 whitespace-nowrap rounded bg-[#1A080B] border-2 text-white hover:text-[#1A080B] font-body text-sm uppercase tracking-wider font-bold shadow-lg flex items-center gap-2 group cursor-pointer transition-colors"
                    style={{ borderColor: 'var(--fest-accent, #FDBF0F)' }}
                    data-path="results-directory"
                    href={portalUrls.publicDirectory}
                  >
                    <PublicIcon name="verified" className="text-[20px] text-[var(--fest-accent,#FDBF0F)]" />
                    <span>{t.openDirectory}</span>
                  </Link>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </PublicLayout>
  );
}
