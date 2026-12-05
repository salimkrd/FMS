'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useFest } from '@/context/FestContext';
import { PosterDownloadDialog } from '@/components/domain/PosterDownloadDialog';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { PublicIcon, formatPublicFestivalDates } from '@/components/layout/PublicIcon';
import { AnimatedBrandRibbon } from '@/components/domain/AnimatedBrandRibbon';
import { DynamicHeroRibbon } from '@/components/domain/DynamicHeroRibbon';
import { ElementorSectionRenderer } from '@/components/domain/ElementorSectionRenderer';
import type { CompetitionResult, ResultRank } from '@/types/fest';
import { getPodiumResultRanks } from '@/domain/publicResults';
import { calculateTopScorers, type TopScorerRow } from '@/domain/topScorers';
import { PUBLIC_I18N, buildWidgetAnimationStyle, isPublicSectionVisible } from '@/domain/publicI18n';
import { resolveGoogleFontFamily } from '@/domain/festivalFonts';

export default function FestivalPublicHomePage() {
  const {
    theme,
    localizedTheme,
    themeSyncState,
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
  const locationTitle = localizedTheme.location?.trim() || institutionTitle;
  const taglineTitle = localizedTheme.tagline?.trim() || '';
  const heroNarrative = localizedTheme.heroBannerText?.trim() || '';

  const heroLayout = theme.heroLayout || 'split';
  const containerMode = theme.containerMode || 'full-bleed';
  const isThemeLoading = themeSyncState === 'loading';
  const showHeroBadge = !isThemeLoading && theme.showHeroBadge !== false;
  const showHeroStats = theme.showHeroStats !== false;
  const heroBackdropStyle = isThemeLoading ? 'gradient' : theme.heroBackdropStyle || (isLegacy ? 'halftone' : 'gradient');
  const hasCustomHeroBg = !isThemeLoading && heroBackdropStyle === 'custom-image' && Boolean(theme.heroBackgroundImageUrl);
  const useHalftoneHero = !isThemeLoading && heroBackdropStyle === 'halftone';
  const heroShowHalo = !isThemeLoading && (theme.heroShowHalo ?? isLegacy);
  const hasDisabledRibbonTrack = Boolean(theme.heroRibbonTracks?.some(tr => tr?.enabled === false));
  const hasVisibleRibbonTrack = [0, 1, 2].some(i => theme.heroRibbonTracks?.[i]?.enabled !== false);
  const hasCustomRibbonScale =
    Boolean(theme.heroRibbonScalePercent && theme.heroRibbonScalePercent !== 100) ||
    Boolean(theme.heroRibbonTracks?.some(tr => tr?.scalePercent !== undefined && tr.scalePercent !== 100));
  const hasCustomRibbonTilt = Boolean(theme.heroRibbonTracks?.some(tr => tr?.rotationDeg !== undefined));
  const hasCustomRibbonTracks = Boolean(
    hasDisabledRibbonTrack ||
      hasCustomRibbonScale ||
      hasCustomRibbonTilt ||
      theme.heroRibbonTracks?.some(tr => Boolean(tr?.imageUrl?.trim() || tr?.backgroundColor?.trim() || tr?.textColor?.trim()))
  );
  const showDynamicRibbon =
    !isThemeLoading &&
    theme.heroRibbonEnabled !== false &&
    hasVisibleRibbonTrack &&
    Boolean(theme.heroRibbonText?.trim() || hasCustomRibbonTracks || (!isLegacy && theme.heroRibbonEnabled));
  const showLegacyBrandRibbon = !isThemeLoading && isLegacy && theme.heroRibbonEnabled !== false && !hasCustomRibbonTracks;
  const hasAnyRibbon = showDynamicRibbon || showLegacyBrandRibbon;
  const exposition = theme.themeExposition;
  const showExpositionBand =
    !isThemeLoading && showHero && ((isLegacy && exposition?.enabled !== false) || (!isLegacy && Boolean(exposition?.enabled)));
  const resp = theme.responsive;
  const sec2Align = exposition?.textAlign || 'center';
  const sec2ContainerMax =
    exposition?.containerWidth === 'narrow'
      ? 'max-w-2xl'
      : exposition?.containerWidth === 'wide'
        ? 'max-w-6xl'
        : 'max-w-4xl';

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
          {/* ABOVE-HERO ELEMENTOR BUILDER CONTAINERS */}
          <ElementorSectionRenderer
            sections={theme.builderSections}
            placement="above-hero"
            locale={activeLocale}
          />

          {/* HERO SECTION */}
          {showHero && (
            <section
              className={`relative z-20 w-full text-[#FFF8EE] overflow-x-clip overflow-y-visible border ${
                useHalftoneHero ? 'inspirath-halftone-hero' : 'client-hero-bg'
              }`}
              style={{
                borderRadius: containerMode === 'full-bleed' ? '0px' : 'var(--fest-radius, 0.875rem)',
                borderColor: 'var(--fest-container-border, #2A0C0C)',
                ...(hasCustomHeroBg
                  ? {
                      backgroundColor: 'var(--fest-primary, #1B090B)',
                      backgroundImage: `url("${theme.heroBackgroundImageUrl}")`,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                      backgroundRepeat: 'no-repeat',
                    }
                  : {}),
              }}
              id="home"
            >
              <div className={`max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 relative z-10 ${heroLayout === 'compact' ? 'pt-10 pb-12' : hasAnyRibbon ? 'pt-14 sm:pt-20 pb-24 sm:pb-28' : 'pt-14 sm:pt-20 pb-20 sm:pb-24'}`}>
                <div className={`grid grid-cols-1 gap-8 sm:gap-10 items-center ${heroLayout === 'centered' ? 'text-center justify-items-center' : 'lg:grid-cols-12'}`}>
                  {/* Left Hero Identity Column */}
                  <div
                    data-mob-align={resp?.mobile?.heroTextAlign}
                    data-tab-align={resp?.tablet?.heroTextAlign}
                    data-desk-align={resp?.desktop?.heroTextAlign}
                    className={`min-w-0 w-full ${heroLayout === 'centered' ? 'flex flex-col items-center max-w-3xl' : 'lg:col-span-7 flex flex-col items-start'}`}
                  >
                    {/* Institution / Host Badge */}
                    {showHeroBadge && <div
                      className="inline-flex items-center gap-2 max-w-full px-3.5 py-1.5 rounded border shadow-sm mb-7"
                      style={{
                        backgroundColor: 'rgba(var(--fest-primary-rgb, 74, 10, 28), 0.92)',
                        borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.55)',
                      }}
                    >
                      <span
                        className="w-2 h-2 rounded-full animate-pulse shrink-0"
                        style={{ backgroundColor: 'var(--fest-accent, #FDBF0F)' }}
                      />
                      <span className="font-body text-sm sm:text-base font-semibold tracking-[0.04em] leading-snug text-[#FFF8EE] break-words [overflow-wrap:anywhere]">
                        {institutionTitle}
                      </span>
                    </div>}

                    {theme.heroTitleImageUrl ? (
                      <div className="w-full max-w-3xl mb-8 space-y-3 min-w-0">
                        <img
                          src={theme.heroTitleImageUrl}
                          alt={festivalTitle}
                          className="w-full h-auto max-h-52 object-contain object-left select-none"
                        />
                        {taglineTitle && (
                          <p
                            className="text-base sm:text-xl font-bold tracking-wide break-words [overflow-wrap:anywhere]"
                            style={{ color: 'var(--fest-accent, #FDBF0F)' }}
                          >
                            {taglineTitle}
                          </p>
                        )}
                        {heroNarrative && heroLayout !== 'compact' && (
                          <p className="fest-hero-body text-white/85 leading-relaxed max-w-2xl whitespace-pre-line break-words [overflow-wrap:anywhere]">
                            {heroNarrative}
                          </p>
                        )}
                      </div>
                    ) : isThemeLoading ? (
                      <div className="w-full max-w-2xl mb-8 space-y-4">
                        <div className="h-12 sm:h-16 w-3/4 rounded-xl bg-white/10 animate-pulse" />
                        <div className="h-5 w-1/2 rounded-lg bg-white/10 animate-pulse" />
                      </div>
                    ) : isLegacy && !theme.updatedAt ? (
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
                      <div className="w-full max-w-3xl mb-8 space-y-3 min-w-0">
                        <h1 className="font-brand festival-name fest-hero-title font-extrabold tracking-tight text-white uppercase leading-tight break-words [overflow-wrap:anywhere]">
                          {festivalTitle}
                        </h1>
                        {taglineTitle && (
                          <p
                            className="text-base sm:text-xl font-bold tracking-wide break-words [overflow-wrap:anywhere]"
                            style={{ color: 'var(--fest-accent, #FDBF0F)' }}
                          >
                            {taglineTitle}
                          </p>
                        )}
                        {heroNarrative && heroLayout !== 'compact' && (
                          <p className="fest-hero-body text-white/85 leading-relaxed max-w-2xl whitespace-pre-line break-words [overflow-wrap:anywhere]">
                            {heroNarrative}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Dates & Location Badges */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-w-lg w-full mb-9">
                      <div
                        className="flex items-center gap-3.5 py-3 px-4 rounded-xl bg-[rgba(var(--fest-surface-rgb,26,8,11),0.75)] border backdrop-blur-md shadow-md min-w-0 w-full"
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
                        className="flex items-center gap-3.5 py-3 px-4 rounded-xl bg-[rgba(var(--fest-surface-rgb,26,8,11),0.75)] border backdrop-blur-md shadow-md min-w-0 w-full"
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
                            {localizedTheme.location?.trim() ? (
                              locationTitle
                            ) : isThemeLoading ? (
                              <span className="opacity-70">{t.venuePending}</span>
                            ) : isLegacy ? (
                              <>
                                Madin Suffa Campus
                                <br />
                                Vavoor Edavannapara
                              </>
                            ) : (
                              locationTitle
                            )}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Primary CTAs */}
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full sm:w-auto">
                      {showResults && (
                        <Link
                          className="px-7 py-3.5 rounded text-[var(--fest-on-accent,#1A080B)] font-body text-sm sm:text-base uppercase tracking-wider font-bold shadow-lg border-2 inline-flex items-center justify-center gap-2.5 group cursor-pointer leading-none whitespace-nowrap w-full sm:w-auto transition-transform hover:scale-[1.01]"
                          style={{
                            backgroundColor: 'var(--fest-accent, #FDBF0F)',
                            borderColor: 'var(--fest-accent, #FDBF0F)',
                          }}
                          data-path="results-directory"
                          href="#results-directory"
                        >
                          <PublicIcon name="verified" className="text-[20px] text-[var(--fest-on-accent,#1A080B)]" />
                          <span className="tracking-wide">{theme.heroPrimaryCtaLabel?.trim() || t.exploreResults}</span>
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
                          <span className="tracking-wide">{theme.heroSecondaryCtaLabel?.trim() || t.teamChampionship}</span>
                        </Link>
                      )}
                    </div>
                  </div>

                  {/* Right Hero Visual */}
                  {(() => {
                    const hasHeroRightBuilder = (theme.builderSections || []).some(
                      s => s.placement === 'hero-right' && s.visible !== false
                    );
                    if (!isLegacy && !hasHeroRightBuilder && !theme.heroArtworkUrl && (!showHeroStats || heroLayout === 'compact')) {
                      return null;
                    }
                    return (
                  <div
                    data-mob-hide={resp?.mobile?.hideHeroArtwork ? 'true' : undefined}
                    data-tab-hide={resp?.tablet?.hideHeroArtwork ? 'true' : undefined}
                    data-desk-hide={resp?.desktop?.hideHeroArtwork ? 'true' : undefined}
                    className={`${heroLayout === 'centered' ? 'w-full max-w-md' : 'lg:col-span-5'} relative flex flex-col items-center justify-center gap-4 py-2 min-w-0`}
                  >
                    {heroShowHalo && (
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <div className="sm:w-[450px] sm:h-[450px] rounded-full border border-[rgba(var(--fest-accent-rgb,253,191,15),0.3)] opacity-50 w-[460px] h-[460px] animated-halo" />
                        <div className="rounded-full border border-[rgba(var(--fest-accent-rgb,253,191,15),0.15)] opacity-30 w-[520px] h-[520px]" />
                      </div>
                    )}
                    {hasHeroRightBuilder ? (
                      <div className="relative z-10 w-full">
                        <ElementorSectionRenderer
                          sections={theme.builderSections}
                          placement="hero-right"
                          locale={activeLocale}
                        />
                      </div>
                    ) : theme.heroArtworkUrl ? (
                      <div className="relative z-10 w-full flex flex-col items-center max-w-lg">
                        <img
                          src={theme.heroArtworkUrl}
                          alt={`${festivalTitle} Artwork`}
                          className="w-full max-w-md h-auto object-contain select-none drop-shadow-2xl"
                          style={buildWidgetAnimationStyle(
                            theme.heroArtworkAnimation || {
                              preset: 'float-slow',
                              durationMs: 3800,
                              delayMs: 0,
                              iteration: 'infinite',
                            }
                          )}
                        />
                      </div>
                    ) : isThemeLoading ? (
                      <div className="relative z-10 w-full max-w-sm aspect-square rounded-3xl border border-white/10 bg-white/5 animate-pulse" />
                    ) : isLegacy ? (
                      <>
                        <div className="relative z-10 w-full flex flex-col items-center max-w-lg">
                          <div
                            className="w-full flex justify-center pendulum-lamp"
                            style={
                              theme.heroArtworkAnimation
                                ? {
                                    transformOrigin: 'center top',
                                    ...buildWidgetAnimationStyle(theme.heroArtworkAnimation),
                                  }
                                : {
                                    transformOrigin: 'center top',
                                    animation: '4.2s ease-in-out 0s infinite alternate none running lampSwing',
                                  }
                            }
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
                        className="relative z-10 public-dynamic-card w-full max-w-sm border p-8 bg-[rgba(var(--fest-surface-rgb,18,6,10),0.75)] text-center shadow-2xl space-y-5"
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
                            className="mx-auto h-32 w-32 rounded-3xl flex items-center justify-center text-5xl font-extrabold text-[var(--fest-on-accent,#1A080B)] shadow-xl"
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
                    );
                  })()}
                </div>
              </div>

              <div
                data-mob-hide={resp?.mobile?.hideHeroRibbon ? 'true' : undefined}
                data-tab-hide={resp?.tablet?.hideHeroRibbon ? 'true' : undefined}
                data-desk-hide={resp?.desktop?.hideHeroRibbon ? 'true' : undefined}
              >
                {showLegacyBrandRibbon && <AnimatedBrandRibbon />}
                {showDynamicRibbon && (
                  <DynamicHeroRibbon
                    text={theme.heroRibbonText || festivalTitle}
                    tracks={theme.heroRibbonTracks}
                    scalePercent={theme.heroRibbonScalePercent}
                  />
                )}
              </div>
            </section>
          )}

          {/* Thematic Exposition Band ("The Idea Behind the Theme") */}
          {showExpositionBand && (
            <section
              className={`relative z-0 w-full border-b border-black/15 pb-12 sm:pb-16 overflow-x-clip ${
                hasAnyRibbon ? 'pt-24 sm:pt-28' : 'pt-12 sm:pt-16'
              }`}
              style={{
                backgroundColor: exposition?.backgroundColor || 'var(--fest-accent, #FDBF0F)',
                color: exposition?.textColor || '#1A080B',
              }}
            >
              <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
                <div
                  data-mob-align={resp?.mobile?.section2TextAlign || sec2Align}
                  data-tab-align={resp?.tablet?.section2TextAlign || sec2Align}
                  data-desk-align={resp?.desktop?.section2TextAlign || sec2Align}
                  className={`${sec2ContainerMax} mx-auto flex flex-col min-w-0 ${
                    sec2Align === 'left'
                      ? 'text-left items-start'
                      : sec2Align === 'right'
                        ? 'text-right items-end'
                        : 'text-center items-center'
                  }`}
                >
                  <div className="inline-flex items-center gap-2.5 mb-4 max-w-full">
                    <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80 shrink-0" />
                    <span className="font-body text-[11px] sm:text-xs uppercase tracking-[0.16em] sm:tracking-[0.24em] font-extrabold px-3 py-1 rounded border border-current/25 bg-black/5 break-words [overflow-wrap:anywhere]">
                      {exposition?.eyebrow?.trim() || 'The Idea Behind the Theme'}
                    </span>
                    <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80 shrink-0" />
                  </div>
                  <h2
                    className="font-cinematic-editorial fest-sec2-head font-extrabold tracking-[0.06em] sm:tracking-[0.14em] mb-4 uppercase drop-shadow-sm max-w-full break-words [overflow-wrap:anywhere]"
                    style={
                      exposition?.headingFont
                        ? { fontFamily: resolveGoogleFontFamily(exposition.headingFont, 'var(--fest-heading-font)') }
                        : undefined
                    }
                  >
                    {exposition?.heading?.trim() || (isLegacy ? 'Proactive Paradigms' : festivalTitle)}
                  </h2>
                  <div className="w-16 h-1 bg-current mb-6 sm:mb-8 rounded-full opacity-30" />
                  <p
                    className="font-editorial fest-sec2-body opacity-90 leading-relaxed max-w-3xl font-medium whitespace-pre-line break-words [overflow-wrap:anywhere]"
                    style={
                      exposition?.bodyFont
                        ? { fontFamily: resolveGoogleFontFamily(exposition.bodyFont, 'var(--fest-body-font)') }
                        : undefined
                    }
                  >
                    {exposition?.body?.trim() ||
                      (isLegacy
                        ? '“Proactive Paradigms” represents a shift from reacting to problems after they emerge to anticipating challenges and preparing meaningful solutions in advance. It calls upon Ulama to understand changing realities and create relevant approaches across education, public life, human rights and media.'
                        : heroNarrative || `${festivalTitle} celebrates creativity, literature, stage artistry, and healthy team competition.`)}
                  </p>

                  {Array.isArray(exposition?.blocks) && exposition.blocks.length > 0 && (
                    <div
                      className={`mt-8 w-full grid grid-cols-1 gap-4 ${
                        exposition.blocks.length >= 2 ? 'md:grid-cols-2' : ''
                      }`}
                    >
                      {exposition.blocks.map(blk => (
                        <div
                          key={blk.id}
                          className={`min-w-0 rounded-2xl border border-black/15 p-5 shadow-sm overflow-hidden ${
                            blk.align === 'left'
                              ? 'text-left'
                              : blk.align === 'right'
                                ? 'text-right'
                                : 'text-center'
                          }`}
                          style={{
                            backgroundColor: blk.backgroundColor || 'rgba(255,255,255,0.28)',
                            color: blk.textColor || exposition?.textColor || '#1A080B',
                          }}
                        >
                          {blk.heading && (
                            <h3
                              className="font-cinematic-editorial text-base sm:text-lg font-extrabold uppercase tracking-wide mb-2 break-words [overflow-wrap:anywhere]"
                              style={
                                exposition?.headingFont
                                  ? { fontFamily: resolveGoogleFontFamily(exposition.headingFont, 'var(--fest-heading-font)') }
                                  : undefined
                              }
                            >
                              {blk.heading}
                            </h3>
                          )}
                          {blk.body && (
                            <p
                              className="font-editorial text-sm sm:text-base leading-relaxed opacity-90 whitespace-pre-line break-words [overflow-wrap:anywhere]"
                              style={
                                exposition?.bodyFont
                                  ? { fontFamily: resolveGoogleFontFamily(exposition.bodyFont, 'var(--fest-body-font)') }
                                  : undefined
                              }
                            >
                              {blk.body}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* AFTER-HERO ELEMENTOR BUILDER CONTAINERS */}
          <ElementorSectionRenderer
            sections={theme.builderSections}
            placement="after-hero"
            locale={activeLocale}
          />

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
                        <div className="public-dynamic-card p-5 sm:p-6 rounded-lg bg-[rgba(var(--fest-primary-rgb,74,10,28),0.6)] border border-white/15 text-center">
                          <p className="text-sm font-semibold text-[#FFF8EE]">{t.loadingText}</p>
                        </div>
                      ) : teamsSyncState === 'error' ? (
                        <div className="public-dynamic-card p-5 sm:p-6 rounded-lg bg-[rgba(var(--fest-primary-rgb,74,10,28),0.6)] border border-white/15 text-center">
                          <p className="text-sm font-semibold text-[#FFF8EE]">Championship standings are temporarily unavailable.</p>
                        </div>
                      ) : sortedTeams.length === 0 ? (
                        <div className="public-dynamic-card p-5 sm:p-6 rounded-lg bg-[rgba(var(--fest-primary-rgb,74,10,28),0.6)] border border-white/15 text-center">
                          <PublicIcon name="leaderboard" className="text-[var(--fest-accent,#FDBF0F)] text-[36px] mb-2 inline-block" />
                          <h4 className="text-base font-bold text-[#FFF8EE]">Championship Standings Awaiting Tabulation</h4>
                        </div>
                      ) : (
                        sortedTeams.slice(0, 4).map((team, idx) => {
                          const isLeader = idx === 0;
                          return (
                            <div
                              key={team.id}
                              className={`public-dynamic-card bg-[rgba(var(--fest-primary-rgb,74,10,28),0.85)] text-[#FFF8EE] rounded-lg p-3 sm:p-4 shadow-lg flex items-center justify-between gap-3 ${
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
                                    isLeader ? 'text-[var(--fest-on-accent,#1A080B)]' : 'bg-[var(--fest-surface,#1D0B0F)] text-[var(--fest-accent,#FDBF0F)] border border-white/20'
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
                        className="public-dynamic-card bg-[rgba(var(--fest-primary-rgb,74,10,28),0.9)] text-[#FFF8EE] rounded-lg p-4 sm:p-5 border shadow-lg mt-1"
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
                                className="w-full bg-[var(--fest-surface,#1A080B)] border border-white/25 rounded px-3.5 py-3 text-sm font-body text-[#FFF8EE] font-medium focus:outline-none cursor-pointer"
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
                                className="w-full bg-[var(--fest-surface,#1A080B)] border border-white/25 rounded px-3.5 py-3 text-sm font-body text-[#FFF8EE] font-medium focus:outline-none cursor-pointer"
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
                                className="w-full bg-[var(--fest-surface,#1A080B)] border border-white/25 rounded px-4 py-3 text-sm font-body text-[#FFF8EE] placeholder:text-[#FFF8EE]/50 focus:outline-none"
                                id="finder-input"
                                placeholder={t.finderPlaceholder}
                                type="text"
                                value={finderInput}
                                onChange={e => setFinderInput(e.target.value)}
                              />
                            </div>
                            <button
                              className="px-5 sm:px-7 py-3 border rounded font-body text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-md cursor-pointer text-[var(--fest-on-accent,#1A080B)] whitespace-nowrap"
                              style={{
                                backgroundColor: 'var(--fest-accent, #FDBF0F)',
                                borderColor: 'var(--fest-accent, #FDBF0F)',
                              }}
                              type="submit"
                            >
                              <PublicIcon name="search" className="text-[20px] text-[var(--fest-on-accent,#1A080B)]" />
                              <span>{t.lookupButton}</span>
                            </button>
                          </div>
                        </form>

                        <div
                          className="mt-4 sm:mt-5 p-3 sm:p-4 rounded bg-[var(--fest-surface,#1A080B)] border"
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
                                    Chest #{matchedRecord.rank.bib} • {matchedRecord.rank.teamName} • {matchedRecord.result.categoryName}
                                  </p>
                                  <p className="text-sm font-semibold mt-1" style={{ color: 'var(--fest-accent, #FDBF0F)' }}>
                                    {matchedRecord.result.competitionName}
                                  </p>
                                </div>
                                <div className="text-right shrink-0">
                                  <span
                                    className="inline-block px-3 py-1 text-[var(--fest-on-accent,#1A080B)] text-sm font-bold rounded shadow-sm"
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
                    <span className="w-2 h-2 rounded-full bg-[var(--fest-primary,#4A0A1C)] animate-pulse" />
                    <span className="font-body text-xs uppercase tracking-[0.2em] text-[var(--fest-on-accent,#4A0A1C)] font-extrabold bg-black/5 px-3.5 py-1 rounded border border-black/15">
                      {t.latestResultsEyebrow}
                    </span>
                    <span className="w-2 h-2 rounded-full bg-[var(--fest-primary,#4A0A1C)] animate-pulse" />
                  </div>
                  <h2 className="font-cinematic-editorial text-2xl sm:text-4xl font-extrabold text-[var(--fest-on-accent,#1A080B)] tracking-[0.12em] uppercase">
                    {t.latestResultsTitle}
                  </h2>
                  <div className="w-16 h-1 bg-[var(--fest-primary,#4A0A1C)] mx-auto my-3 rounded-full opacity-30" />
                  <p className="font-body text-sm sm:text-base text-[var(--fest-on-accent,#2D1217)] font-medium leading-relaxed">
                    {t.latestResultsSubtitle}
                  </p>

                  <div className="flex flex-wrap items-center justify-center gap-2 mt-6">
                    <button
                      type="button"
                      onClick={() => setActiveDivisionTab('ALL')}
                      className={`px-4 py-1.5 rounded-full font-body text-xs uppercase tracking-wider transition-all cursor-pointer ${
                        activeDivisionTab === 'ALL'
                          ? 'bg-[var(--fest-surface,#1A080B)] text-white font-bold shadow-sm'
                          : 'bg-black/10 text-[var(--fest-on-accent,#1A080B)] hover:bg-[var(--fest-surface,#1A080B)] hover:text-white font-semibold'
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
                            ? 'bg-[var(--fest-surface,#1A080B)] text-white font-bold shadow-sm'
                            : 'bg-black/10 text-[var(--fest-on-accent,#1A080B)] hover:bg-[var(--fest-surface,#1A080B)] hover:text-white font-semibold'
                        }`}
                      >
                        {cat.name}
                      </button>
                    ))}
                  </div>
                </div>

                {resultsSyncState === 'loading' ? (
                  <div className="max-w-md mx-auto text-center py-12 px-6 rounded-xl bg-black/10 border border-black/15">
                    <p className="text-sm font-semibold text-[var(--fest-on-accent,#1A080B)]">{t.loadingText}</p>
                  </div>
                ) : filteredLatestResults.length === 0 ? (
                  <div className="max-w-md mx-auto text-center py-12 px-6 rounded-xl bg-black/10 border border-black/15">
                    <PublicIcon name="rate_review" className="text-[var(--fest-on-accent,#1A080B)] text-[40px] block mb-2" />
                    <h4 className="text-lg font-bold text-[var(--fest-on-accent,#1A080B)]">{t.noResultsTitle}</h4>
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
                            background: 'linear-gradient(145deg, var(--fest-primary, #4A0A1C) 0%, var(--fest-surface, #1F0D12) 100%)',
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
                                  className="flex items-center justify-between p-2 rounded bg-[rgba(var(--fest-surface-rgb,26,8,11),0.8)] border border-white/10"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <span
                                      className={`w-6 h-6 rounded-full font-bold text-xs flex items-center justify-center shrink-0 ${
                                        rk.rank === 1 ? 'text-[var(--fest-on-accent,#1A080B)]' : rk.rank === 2 ? 'bg-[#D8C8B7] text-[var(--fest-on-accent,#1A080B)]' : 'bg-white/15 text-white'
                                      }`}
                                      style={rk.rank === 1 ? { backgroundColor: 'var(--fest-accent, #FDBF0F)' } : undefined}
                                    >
                                      {rk.rank}
                                    </span>
                                    <div className="min-w-0">
                                      <h4 className="text-[13px] font-bold text-[#FFF8EE] truncate">{rk.candidateName}</h4>
                                      <p className="text-xs text-[#FFF8EE]/80 truncate">
                                        Chest #{rk.bib} • {rk.teamName}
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
                      className="inline-flex items-center justify-center gap-2 px-6 sm:px-8 py-3.5 rounded bg-[var(--fest-surface,#1A080B)] hover:bg-black text-white border-2 border-[var(--fest-surface,#1A080B)] font-body text-xs sm:text-sm font-bold uppercase tracking-wider shadow-lg transition-colors cursor-pointer max-w-full"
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
            <section className="w-full bg-[var(--fest-surface,#15080C)] text-[#FFF8EE] border-b border-white/10 py-10 sm:py-12">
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
            <section className="w-full bg-[var(--fest-card,#1C0B10)] text-[#FFF8EE] border-b border-white/10 py-10 sm:py-12">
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
                          className="h-9 w-9 rounded-full flex items-center justify-center font-extrabold text-xs text-[var(--fest-on-accent,#1A080B)] shrink-0"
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
            <section className="w-full bg-[var(--fest-footer,#12060A)] text-[#FFF8EE] border-b border-white/10 py-10">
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
                        className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold uppercase tracking-wider text-[var(--fest-on-accent,#1A080B)]"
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

          {/* BEFORE-FOOTER ELEMENTOR BUILDER CONTAINERS */}
          <ElementorSectionRenderer
            sections={theme.builderSections}
            placement="before-footer"
            locale={activeLocale}
          />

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
                    className="px-8 py-4 whitespace-nowrap rounded bg-[var(--fest-surface,#1A080B)] border-2 text-white hover:text-[var(--fest-accent,#FDBF0F)] font-body text-sm uppercase tracking-wider font-bold shadow-lg flex items-center gap-2 group cursor-pointer transition-colors"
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
