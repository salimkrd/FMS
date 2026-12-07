'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useFest } from '@/context/FestContext';
import { PosterDownloadDialog } from '@/components/domain/PosterDownloadDialog';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { PublicIcon, formatPublicFestivalDates } from '@/components/layout/PublicIcon';
import { AnimatedBrandRibbon } from '@/components/domain/AnimatedBrandRibbon';
import { DynamicHeroRibbon } from '@/components/domain/DynamicHeroRibbon';
import { ElementorSectionRenderer } from '@/components/domain/ElementorSectionRenderer';
import type {
  BuiltInSectionStyleConfig,
  CompetitionResult,
  HeroArtworkItem,
  ResultRank,
} from '@/types/fest';
import type { PublicGalleryImage } from '@/domain/gallery';
import { getPodiumResultRanks } from '@/domain/publicResults';
import { calculateTopScorers, type TopScorerRow } from '@/domain/topScorers';
import {
  PUBLIC_I18N,
  buildResponsiveBoxStyle,
  buildWidgetAnimationStyle,
  getDeviceHideAttrs,
  isPublicSectionVisible,
  resolveHeroThemeForDevice,
} from '@/domain/publicI18n';
import { resolveGoogleFontFamily } from '@/domain/festivalFonts';

function buildSectionSurfaceStyle(
  secStyle?: BuiltInSectionStyleConfig
): React.CSSProperties {
  if (!secStyle) return {};
  const style: React.CSSProperties = {};
  if (secStyle.backgroundColor && secStyle.gradientEndColor) {
    style.backgroundImage = `linear-gradient(160deg, ${secStyle.backgroundColor} 0%, ${secStyle.gradientEndColor} 100%)`;
  } else if (secStyle.backgroundColor) {
    style.background = secStyle.backgroundColor;
  }
  if (secStyle.textColor) style.color = secStyle.textColor;
  return style;
}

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
    stages,
    teamsSyncState,
    resultsSyncState,
    portalUrls,
    festivalScope,
    scopedHeaders,
  } = useFest();

  const t = PUBLIC_I18N[activeLocale];
  const isLegacy = festivalScope.isLegacyRoot;

  // Visibility toggles from theme.publicSections
  const showHero = isPublicSectionVisible(theme, 'hero');
  const showChampionship = isPublicSectionVisible(theme, 'championship');
  const showResults = isPublicSectionVisible(theme, 'results');
  const showSchedule = isPublicSectionVisible(theme, 'schedule');
  const showStages = isPublicSectionVisible(theme, 'stages');
  const showTopScorers = isPublicSectionVisible(theme, 'topScorers');
  const showPosters = isPublicSectionVisible(theme, 'posters');
  const showGallery = isPublicSectionVisible(theme, 'gallery');
  const showDirectory = isPublicSectionVisible(theme, 'directory');

  const [masonryPhotos, setMasonryPhotos] = useState<PublicGalleryImage[]>([]);
  useEffect(() => {
    if (!showGallery || theme.galleryLayout !== 'masonry') return;
    let active = true;
    const params = new URLSearchParams({ offset: '0', limit: '8' });
    if (!festivalScope.isLegacyRoot) params.set('festivalId', festivalScope.festivalId);
    fetch(`/api/gallery?${params.toString()}`, { headers: scopedHeaders(), cache: 'no-store' })
      .then(res => (res.ok ? res.json() : null))
      .then((payload: { images?: PublicGalleryImage[] } | null) => {
        if (active && payload && Array.isArray(payload.images)) {
          setMasonryPhotos(payload.images);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [showGallery, theme.galleryLayout, festivalScope.isLegacyRoot, festivalScope.festivalId, scopedHeaders]);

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
  const hasCustomRibbonPosition =
    Boolean(theme.heroRibbonOffsetX || theme.heroRibbonOffsetY) ||
    Boolean(theme.heroRibbonTracks?.some(tr => Boolean(tr?.offsetX || tr?.offsetY)));
  const hasCustomRibbonTracks = Boolean(
    hasDisabledRibbonTrack ||
      hasCustomRibbonScale ||
      hasCustomRibbonTilt ||
      hasCustomRibbonPosition ||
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
  const maxTeamPoints = useMemo(
    () => Math.max(0, ...sortedTeams.map(team => team.totalPoints || 0)),
    [sortedTeams]
  );
  const heroOverlayOpacityPct =
    typeof theme.heroOverlayOpacity === 'number'
      ? Math.min(95, Math.max(0, theme.heroOverlayOpacity))
      : hasCustomHeroBg
        ? 55
        : 0;
  const heroOverlayHex = theme.heroOverlayColor?.trim() || '#140A0C';
  const heroOverlayRgb = /^#([0-9a-fA-F]{6})$/.test(heroOverlayHex)
    ? `${parseInt(heroOverlayHex.slice(1, 3), 16)}, ${parseInt(heroOverlayHex.slice(3, 5), 16)}, ${parseInt(heroOverlayHex.slice(5, 7), 16)}`
    : '20, 10, 12';
  const isTransparentNav = theme.navStyle === 'transparent-overlay';
  const isFullscreenHero = theme.heroHeightMode === 'fullscreen';

  return (
    <PublicLayout fullBleed>
      <div
        className="font-body antialiased w-full"
        style={{
          color: 'var(--fest-text, #FFF8EE)',
          backgroundColor: containerMode === 'full-bleed' ? 'var(--fest-surface, #1B090B)' : 'var(--fest-surface, #1B090B)',
        }}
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
              className={`relative z-20 w-full overflow-x-clip overflow-y-visible border ${
                useHalftoneHero ? 'inspirath-halftone-hero' : 'client-hero-bg'
              } ${isFullscreenHero ? 'min-h-[86svh] flex flex-col justify-center' : ''}`}
              style={{
                color: 'var(--fest-hero-body-color, #FFF8EE)',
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
              {heroOverlayOpacityPct > 0 && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-0"
                  style={{
                    background: `linear-gradient(105deg, rgba(${heroOverlayRgb}, ${(heroOverlayOpacityPct / 100).toFixed(2)}) 0%, rgba(${heroOverlayRgb}, ${((heroOverlayOpacityPct * 0.6) / 100).toFixed(2)}) 45%, rgba(${heroOverlayRgb}, ${((heroOverlayOpacityPct * 0.25) / 100).toFixed(2)}) 100%)`,
                  }}
                />
              )}
              {theme.heroNoiseTexture && (
                <div aria-hidden="true" className="fest-hero-noise pointer-events-none absolute inset-0 z-0 opacity-55" />
              )}
              {/* Unified Hero Stacking Context (z-[1]): lets Behind-Text, Normal Stage, Hero Text, Extra Widgets, and In-Front layers order cleanly by zIndex */}
              <div className="relative z-[1] w-full">
              {(() => {
                const heroDesk = resolveHeroThemeForDevice(theme, 'desktop');
                const heroTab = resolveHeroThemeForDevice(theme, 'tablet');
                const heroMob = resolveHeroThemeForDevice(theme, 'mobile');
                const primaryActive = !theme.hideHeroPrimaryArtwork;

                const primaryOverrides = {
                  tablet: {
                    posX: heroTab.artworkPosX,
                    posY: heroTab.artworkPosY,
                    offsetX: heroTab.artworkOffsetX,
                    offsetY: heroTab.artworkOffsetY,
                    zIndex: heroTab.artworkZIndex,
                    opacity: heroTab.artworkOpacity,
                  },
                  mobile: {
                    posX: heroMob.artworkPosX,
                    posY: heroMob.artworkPosY,
                    offsetX: heroMob.artworkOffsetX,
                    offsetY: heroMob.artworkOffsetY,
                    zIndex: heroMob.artworkZIndex,
                    opacity: heroMob.artworkOpacity,
                  },
                };

                const renderHeroFloatingLayer = (targetLayer: 'behind-text' | 'in-front') => {
                  const defaultZ = targetLayer === 'behind-text' ? 4 : 25;
                  const entries: Array<{
                    key: string;
                    url: string;
                    alt: string;
                    dropShadow: boolean;
                    animation?: HeroArtworkItem['animation'];
                    vis: { hideOnDesktop?: boolean; hideOnTablet?: boolean; hideOnMobile?: boolean };
                    boxStyle: React.CSSProperties;
                    mediaStyle: React.CSSProperties;
                  }> = [];

                  if (primaryActive && theme.heroArtworkUrl?.trim()) {
                    const pVis = {
                      hideOnDesktop: Boolean(resp?.desktop?.hideHeroArtwork) || heroDesk.artworkLayer !== targetLayer,
                      hideOnTablet: Boolean(resp?.tablet?.hideHeroArtwork) || heroTab.artworkLayer !== targetLayer,
                      hideOnMobile: Boolean(resp?.mobile?.hideHeroArtwork) || heroMob.artworkLayer !== targetLayer,
                    };
                    if (!pVis.hideOnDesktop || !pVis.hideOnTablet || !pVis.hideOnMobile) {
                      entries.push({
                        key: `primary-hero-art-${targetLayer}`,
                        url: theme.heroArtworkUrl,
                        alt: `${festivalTitle} Artwork`,
                        dropShadow: true,
                        animation: theme.heroArtworkAnimation,
                        vis: pVis,
                        boxStyle: {
                          ...buildResponsiveBoxStyle(
                            {
                              positionMode: 'free',
                              posX: heroDesk.artworkPosX,
                              posY: heroDesk.artworkPosY,
                              offsetX: heroDesk.artworkOffsetX,
                              offsetY: heroDesk.artworkOffsetY,
                              zIndex: heroDesk.artworkZIndex ?? defaultZ,
                              opacity: heroDesk.artworkOpacity,
                            },
                            {
                              tablet: { ...primaryOverrides.tablet, positionMode: 'free' },
                              mobile: { ...primaryOverrides.mobile, positionMode: 'free' },
                            },
                            { zIndex: defaultZ }
                          ),
                          ['--rm-w' as string]: `${Math.min(140, Math.round(45 * (heroDesk.artworkScalePercent / 100)))}%`,
                          ['--rm-tab-w' as string]: `${Math.min(140, Math.round(45 * (heroTab.artworkScalePercent / 100)))}%`,
                          ['--rm-mob-w' as string]: `${Math.min(140, Math.round(45 * (heroMob.artworkScalePercent / 100)))}%`,
                          width: `var(--rm-w)`,
                        },
                        mediaStyle: {
                          ['--rm-w' as string]: '100%',
                          ['--rm-mh' as string]: `${Math.round(380 * (heroDesk.artworkScalePercent / 100))}px`,
                          ['--rm-tab-mh' as string]: `${Math.round(380 * (heroTab.artworkScalePercent / 100))}px`,
                          ['--rm-mob-mh' as string]: `${Math.round(380 * (heroMob.artworkScalePercent / 100))}px`,
                        },
                      });
                    }
                  }

                  for (const [idx, artItem] of (theme.heroArtworks || []).entries()) {
                    if (!artItem?.url?.trim()) continue;
                    const deskL = artItem.layer || 'stage';
                    const tabL = artItem.responsiveOverrides?.tablet?.layer ?? deskL;
                    const mobL = artItem.responsiveOverrides?.mobile?.layer ?? deskL;
                    const aVis = {
                      hideOnDesktop: Boolean(artItem.hideOnDesktop) || deskL !== targetLayer,
                      hideOnTablet: Boolean(artItem.hideOnTablet) || tabL !== targetLayer,
                      hideOnMobile: Boolean(artItem.hideOnMobile) || mobL !== targetLayer,
                    };
                    if (aVis.hideOnDesktop && aVis.hideOnTablet && aVis.hideOnMobile) continue;
                    entries.push({
                      key: `${artItem.id || `hero-${idx}`}-${targetLayer}`,
                      url: artItem.url,
                      alt: artItem.alt || '',
                      dropShadow: artItem.dropShadow !== false,
                      animation: artItem.animation,
                      vis: aVis,
                      boxStyle: {
                        ...buildResponsiveBoxStyle(
                          {
                            positionMode: 'free',
                            posX: artItem.posX ?? 50,
                            posY: artItem.posY ?? 50,
                            offsetX: artItem.offsetX ?? 0,
                            offsetY: artItem.offsetY ?? 0,
                            zIndex: artItem.zIndex ?? defaultZ,
                            opacity: artItem.opacity ?? 100,
                          },
                          {
                            ...(artItem.responsiveOverrides?.tablet
                              ? { tablet: { ...artItem.responsiveOverrides.tablet, positionMode: 'free' } }
                              : {}),
                            ...(artItem.responsiveOverrides?.mobile
                              ? { mobile: { ...artItem.responsiveOverrides.mobile, positionMode: 'free' } }
                              : {}),
                          },
                          { zIndex: defaultZ }
                        ),
                        width: `${Math.min(140, Math.max(10, Math.round(Number(artItem.widthPct) || 40)))}%`,
                      },
                      mediaStyle: {
                        ['--rm-w' as string]: '100%',
                        ['--rm-mh' as string]: `${Math.min(900, Math.max(40, Math.round(Number(artItem.maxHeightPx) || 340)))}px`,
                        ...(artItem.responsiveOverrides?.tablet?.maxHeightPx !== undefined
                          ? { ['--rm-tab-mh' as string]: `${artItem.responsiveOverrides.tablet.maxHeightPx}px` }
                          : {}),
                        ...(artItem.responsiveOverrides?.mobile?.maxHeightPx !== undefined
                          ? { ['--rm-mob-mh' as string]: `${artItem.responsiveOverrides.mobile.maxHeightPx}px` }
                          : {}),
                      },
                    });
                  }

                  if (entries.length === 0) return null;
                  return (
                    <div className="pointer-events-none absolute inset-0 overflow-visible" aria-hidden="true">
                      {entries.map(entry => (
                        <div
                          key={entry.key}
                          data-resp-box="true"
                          {...getDeviceHideAttrs(entry.vis)}
                          style={entry.boxStyle}
                        >
                          <img
                            src={entry.url}
                            alt={entry.alt}
                            data-resp-media="true"
                            className={`w-full h-auto object-contain select-none ${
                              entry.dropShadow ? 'drop-shadow-2xl' : ''
                            }`}
                            style={{
                              ...entry.mediaStyle,
                              ...buildWidgetAnimationStyle(
                                entry.animation || {
                                  preset: 'float-slow',
                                  durationMs: 3600,
                                  delayMs: 0,
                                  iteration: 'infinite',
                                }
                              ),
                            }}
                          />
                        </div>
                      ))}
                    </div>
                  );
                };

                return (
                  <>
                    {renderHeroFloatingLayer('behind-text')}
              <div
                className={`max-w-[1440px] mx-auto w-full px-4 sm:px-6 lg:px-8 relative fest-hero-padding ${
                  isTransparentNav ? 'pt-24 sm:pt-28' : ''
                } ${hasAnyRibbon ? 'pb-24 sm:pb-28' : ''}`}
              >
                <div className={`grid grid-cols-1 gap-8 sm:gap-10 items-center ${heroLayout === 'centered' ? 'text-center justify-items-center' : 'lg:grid-cols-12'}`}>
                  {/* Left Hero Identity Column */}
                  <div
                    data-desk-hide={resp?.desktop?.hideHeroText ? 'true' : undefined}
                    data-tab-hide={resp?.tablet?.hideHeroText ? 'true' : undefined}
                    data-mob-hide={resp?.mobile?.hideHeroText ? 'true' : undefined}
                    data-mob-align={resp?.mobile?.heroTextAlign}
                    data-tab-align={resp?.tablet?.heroTextAlign}
                    data-desk-align={resp?.desktop?.heroTextAlign}
                    data-resp-box="true"
                    style={buildResponsiveBoxStyle(
                      {
                        positionMode: 'flow',
                        offsetX: heroDesk.textOffsetX,
                        offsetY: heroDesk.textOffsetY,
                        zIndex: heroDesk.textZIndex,
                      },
                      {
                        tablet: {
                          offsetX: heroTab.textOffsetX,
                          offsetY: heroTab.textOffsetY,
                          zIndex: heroTab.textZIndex,
                        },
                        mobile: {
                          offsetX: heroMob.textOffsetX,
                          offsetY: heroMob.textOffsetY,
                          zIndex: heroMob.textZIndex,
                        },
                      }
                    )}
                    className={`min-w-0 w-full ${heroLayout === 'centered' ? 'flex flex-col items-center max-w-3xl' : 'lg:col-span-7 flex flex-col items-start'}`}
                  >
                    {/* Institution / Host Badge */}
                    {showHeroBadge && <div
                      data-desk-hide={resp?.desktop?.hideHeroBadge ? 'true' : undefined}
                      data-tab-hide={resp?.tablet?.hideHeroBadge ? 'true' : undefined}
                      data-mob-hide={resp?.mobile?.hideHeroBadge ? 'true' : undefined}
                      className="inline-flex items-center gap-2 max-w-full px-3.5 py-1.5 rounded border shadow-sm mb-7"
                      style={{
                        backgroundColor: 'var(--fest-hero-badge-bg, rgba(var(--fest-primary-rgb, 74, 10, 28), 0.92))',
                        borderColor: 'var(--fest-hero-badge-border, rgba(var(--fest-accent-rgb, 253, 191, 15), 0.55))',
                      }}
                    >
                      <span
                        className="w-2 h-2 rounded-full animate-pulse shrink-0"
                        style={{ backgroundColor: 'var(--fest-accent, #FDBF0F)' }}
                      />
                      <span
                        className="font-body text-sm sm:text-base font-semibold tracking-[0.04em] leading-snug break-words [overflow-wrap:anywhere]"
                        style={{ color: 'var(--fest-hero-badge-color, #FFF8EE)' }}
                      >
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
                            style={{ color: 'var(--fest-hero-tagline-color, var(--fest-accent, #FDBF0F))' }}
                          >
                            {taglineTitle}
                          </p>
                        )}
                        {heroNarrative && heroLayout !== 'compact' && (
                          <p
                            className="fest-hero-body opacity-90 leading-relaxed max-w-2xl whitespace-pre-line break-words [overflow-wrap:anywhere]"
                            style={{ color: 'var(--fest-hero-body-color, rgba(255,255,255,0.88))' }}
                          >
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
                        <h1
                          className="font-brand festival-name fest-hero-title font-extrabold tracking-tight uppercase leading-tight break-words [overflow-wrap:anywhere]"
                          style={{ color: 'var(--fest-hero-title-color, #FFFFFF)' }}
                        >
                          {festivalTitle}
                        </h1>
                        {taglineTitle && (
                          <p
                            data-desk-hide={resp?.desktop?.hideHeroTagline ? 'true' : undefined}
                            data-tab-hide={resp?.tablet?.hideHeroTagline ? 'true' : undefined}
                            data-mob-hide={resp?.mobile?.hideHeroTagline ? 'true' : undefined}
                            className="text-base sm:text-xl font-bold tracking-wide break-words [overflow-wrap:anywhere]"
                            style={{ color: 'var(--fest-hero-tagline-color, var(--fest-accent, #FDBF0F))' }}
                          >
                            {taglineTitle}
                          </p>
                        )}
                        {heroNarrative && heroLayout !== 'compact' && (
                          <p
                            data-desk-hide={resp?.desktop?.hideHeroBannerText ? 'true' : undefined}
                            data-tab-hide={resp?.tablet?.hideHeroBannerText ? 'true' : undefined}
                            data-mob-hide={resp?.mobile?.hideHeroBannerText ? 'true' : undefined}
                            className="fest-hero-body opacity-90 leading-relaxed max-w-2xl whitespace-pre-line break-words [overflow-wrap:anywhere]"
                            style={{ color: 'var(--fest-hero-body-color, rgba(255,255,255,0.88))' }}
                          >
                            {heroNarrative}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Dates & Location Badges */}
                    <div
                      data-desk-hide={resp?.desktop?.hideHeroChips ? 'true' : undefined}
                      data-tab-hide={resp?.tablet?.hideHeroChips ? 'true' : undefined}
                      data-mob-hide={resp?.mobile?.hideHeroChips ? 'true' : undefined}
                      className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-w-lg w-full mb-9"
                    >
                      <div
                        className="flex items-center gap-3.5 py-3 px-4 rounded-xl border backdrop-blur-md shadow-md min-w-0 w-full"
                        style={{
                          backgroundColor: 'var(--fest-hero-chip-bg, rgba(var(--fest-surface-rgb, 26, 8, 11), 0.75))',
                          borderColor: 'var(--fest-hero-chip-border, rgba(var(--fest-accent-rgb, 253, 191, 15), 0.35))',
                        }}
                      >
                        <div
                          className="w-10 h-10 rounded-lg border flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.14)',
                            borderColor: 'var(--fest-hero-chip-border, rgba(var(--fest-accent-rgb, 253, 191, 15), 0.4))',
                          }}
                        >
                          <PublicIcon name="calendar_month" className="text-[var(--fest-accent,#FDBF0F)] text-[22px]" />
                        </div>
                        <div className="flex flex-col min-w-0 justify-center">
                          <span
                            className="text-xs sm:text-[13px] font-bold tracking-tight leading-snug whitespace-nowrap"
                            style={{ color: 'var(--fest-hero-body-color, #FFF8EE)' }}
                          >
                            {formattedDates}
                          </span>
                        </div>
                      </div>

                      <div
                        className="flex items-center gap-3.5 py-3 px-4 rounded-xl border backdrop-blur-md shadow-md min-w-0 w-full"
                        style={{
                          backgroundColor: 'var(--fest-hero-chip-bg, rgba(var(--fest-surface-rgb, 26, 8, 11), 0.75))',
                          borderColor: 'var(--fest-hero-chip-border, rgba(var(--fest-accent-rgb, 253, 191, 15), 0.35))',
                        }}
                      >
                        <div
                          className="w-10 h-10 rounded-lg border flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.14)',
                            borderColor: 'var(--fest-hero-chip-border, rgba(var(--fest-accent-rgb, 253, 191, 15), 0.4))',
                          }}
                        >
                          <PublicIcon name="location_on" className="text-[var(--fest-accent,#FDBF0F)] text-[22px]" />
                        </div>
                        <div className="flex flex-col min-w-0 justify-center">
                          <span
                            className="text-xs sm:text-[13px] font-bold tracking-tight leading-snug whitespace-normal break-words"
                            style={{ color: 'var(--fest-hero-body-color, #FFF8EE)' }}
                          >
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
                    <div
                      data-desk-hide={resp?.desktop?.hideHeroCtas ? 'true' : undefined}
                      data-tab-hide={resp?.tablet?.hideHeroCtas ? 'true' : undefined}
                      data-mob-hide={resp?.mobile?.hideHeroCtas ? 'true' : undefined}
                      className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full sm:w-auto"
                    >
                      {showResults && (
                        <Link
                          className="px-7 py-3.5 rounded font-body text-sm sm:text-base uppercase tracking-wider font-bold shadow-lg border-2 inline-flex items-center justify-center gap-2.5 group cursor-pointer leading-none whitespace-nowrap w-full sm:w-auto transition-transform hover:scale-[1.01]"
                          style={{
                            backgroundColor: 'var(--fest-hero-cta-bg, var(--fest-accent, #FDBF0F))',
                            borderColor: 'var(--fest-hero-cta-bg, var(--fest-accent, #FDBF0F))',
                            color: 'var(--fest-hero-cta-text, var(--fest-on-accent, #1A080B))',
                          }}
                          data-path="results-directory"
                          href={theme.heroPrimaryCtaHref?.trim() || '#results-directory'}
                        >
                          <PublicIcon name="verified" className="text-[20px]" />
                          <span className="tracking-wide">{theme.heroPrimaryCtaLabel?.trim() || t.exploreResults}</span>
                        </Link>
                      )}

                      {showChampionship && (
                        <Link
                          className={`px-7 py-3.5 font-body text-sm sm:text-base uppercase tracking-wider font-bold border-2 backdrop-blur-md inline-flex items-center justify-center gap-2.5 group shadow-lg cursor-pointer leading-none whitespace-nowrap w-full sm:w-auto bg-black/30 hover:bg-black/45 transition-colors ${
                            theme.heroSecondaryCtaVariant === 'hand-drawn'
                              ? 'rounded-tl-2xl rounded-br-2xl rounded-tr-sm rounded-bl-sm border-dashed'
                              : 'rounded'
                          }`}
                          style={{
                            borderColor: 'var(--fest-hero-secondary-cta-border, rgba(var(--fest-accent-rgb, 253, 191, 15), 0.7))',
                            color: 'var(--fest-hero-secondary-cta-color, #FFF8EE)',
                          }}
                          data-path="team-championship"
                          href={theme.heroSecondaryCtaHref?.trim() || '#team-championship'}
                        >
                          <PublicIcon name="leaderboard" className="text-[20px] text-[var(--fest-accent,#FDBF0F)]" />
                          <span className="tracking-wide">{theme.heroSecondaryCtaLabel?.trim() || t.teamChampionship}</span>
                        </Link>
                      )}
                    </div>

                    {theme.heroAccentLine?.trim() && (
                      <p
                        className="mt-6 text-lg sm:text-2xl font-extrabold tracking-wide bg-clip-text text-transparent"
                        style={{
                          backgroundImage: `linear-gradient(90deg, ${theme.heroAccentGradientFrom || '#6EC27C'}, ${theme.heroAccentGradientTo || theme.accentColor || '#FDBC5C'})`,
                        }}
                      >
                        {theme.heroAccentLine.trim()}
                      </p>
                    )}
                  </div>

                  {/* Right Hero Visual */}
                  {(() => {
                    const hasHeroRightBuilder = (theme.builderSections || []).some(
                      s => s.placement === 'hero-right' && s.visible !== false
                    );
                    const hasAnyStageArt = (theme.heroArtworks || []).some(item => {
                      if (!item?.url?.trim()) return false;
                      const dL = item.layer || 'stage';
                      const tL = item.responsiveOverrides?.tablet?.layer ?? dL;
                      const mL = item.responsiveOverrides?.mobile?.layer ?? dL;
                      return (
                        (!item.hideOnDesktop && dL === 'stage') ||
                        (!item.hideOnTablet && tL === 'stage') ||
                        (!item.hideOnMobile && mL === 'stage')
                      );
                    });
                    const primaryHasStage =
                      primaryActive &&
                      Boolean(theme.heroArtworkUrl?.trim()) &&
                      ((!resp?.desktop?.hideHeroArtwork && heroDesk.artworkLayer === 'stage') ||
                        (!resp?.tablet?.hideHeroArtwork && heroTab.artworkLayer === 'stage') ||
                        (!resp?.mobile?.hideHeroArtwork && heroMob.artworkLayer === 'stage'));
                    const hasStageImages = primaryHasStage || hasAnyStageArt;
                    if (
                      ((theme.hideHeroPrimaryArtwork && !heroShowHalo) || (!isLegacy && !theme.hideHeroPrimaryArtwork && (!showHeroStats || heroLayout === 'compact'))) &&
                      !hasHeroRightBuilder &&
                      !hasStageImages
                    ) {
                      return null;
                    }
                    const primaryBoxStyle = buildResponsiveBoxStyle(
                      {
                        positionMode: 'flow',
                        offsetX: heroDesk.artworkOffsetX,
                        offsetY: heroDesk.artworkOffsetY,
                        zIndex: heroDesk.artworkZIndex ?? 10,
                        opacity: heroDesk.artworkOpacity,
                      },
                      {
                        tablet: {
                          offsetX: heroTab.artworkOffsetX,
                          offsetY: heroTab.artworkOffsetY,
                          zIndex: heroTab.artworkZIndex,
                          opacity: heroTab.artworkOpacity,
                        },
                        mobile: {
                          offsetX: heroMob.artworkOffsetX,
                          offsetY: heroMob.artworkOffsetY,
                          zIndex: heroMob.artworkZIndex,
                          opacity: heroMob.artworkOpacity,
                        },
                      }
                    );
                    const deskAllHeroRightHidden = (theme.builderSections || [])
                      .filter(s => s.placement === 'hero-right' && s.visible !== false)
                      .every(s => s.hideOnDesktop || s.widgets.every(w => w.visible === false || w.hideOnDesktop));
                    const tabAllHeroRightHidden = (theme.builderSections || [])
                      .filter(s => s.placement === 'hero-right' && s.visible !== false)
                      .every(s => s.hideOnTablet || s.widgets.every(w => w.visible === false || w.hideOnTablet));
                    const mobAllHeroRightHidden = (theme.builderSections || [])
                      .filter(s => s.placement === 'hero-right' && s.visible !== false)
                      .every(s => s.hideOnMobile || s.widgets.every(w => w.visible === false || w.hideOnMobile));

                    const deskHasStageVisual =
                      !resp?.desktop?.hideHeroArtwork &&
                      ((hasHeroRightBuilder && !deskAllHeroRightHidden) ||
                        (primaryActive &&
                          (heroDesk.artworkLayer === 'stage' && Boolean(theme.heroArtworkUrl?.trim()) || isLegacy)) ||
                        (theme.heroArtworks || []).some(
                          it => Boolean(it?.url?.trim()) && !it.hideOnDesktop && (it.layer || 'stage') === 'stage'
                        ));
                    const tabHasStageVisual =
                      !resp?.tablet?.hideHeroArtwork &&
                      ((hasHeroRightBuilder && !tabAllHeroRightHidden) ||
                        (primaryActive &&
                          (heroTab.artworkLayer === 'stage' && Boolean(theme.heroArtworkUrl?.trim()) || isLegacy)) ||
                        (theme.heroArtworks || []).some(
                          it =>
                            Boolean(it?.url?.trim()) &&
                            !it.hideOnTablet &&
                            (it.responsiveOverrides?.tablet?.layer ?? it.layer ?? 'stage') === 'stage'
                        ));
                    const mobHasStageVisual =
                      !resp?.mobile?.hideHeroArtwork &&
                      ((hasHeroRightBuilder && !mobAllHeroRightHidden) ||
                        (primaryActive &&
                          (heroMob.artworkLayer === 'stage' && Boolean(theme.heroArtworkUrl?.trim()) || isLegacy)) ||
                        (theme.heroArtworks || []).some(
                          it =>
                            Boolean(it?.url?.trim()) &&
                            !it.hideOnMobile &&
                            (it.responsiveOverrides?.mobile?.layer ?? it.layer ?? 'stage') === 'stage'
                        ));

                    return (
                  <div
                    data-mob-hide={!mobHasStageVisual ? 'true' : undefined}
                    data-tab-hide={!tabHasStageVisual ? 'true' : undefined}
                    data-desk-hide={!deskHasStageVisual ? 'true' : undefined}
                    className={`${heroLayout === 'centered' ? 'w-full max-w-md' : 'lg:col-span-5'} relative flex flex-col items-center justify-center gap-4 min-w-0`}
                  >
                    {heroShowHalo && (
                      <div className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center">
                        <div className="sm:w-[450px] sm:h-[450px] rounded-full border border-[rgba(var(--fest-accent-rgb,253,191,15),0.3)] opacity-50 w-[460px] h-[460px] animated-halo" />
                        <div className="rounded-full border border-[rgba(var(--fest-accent-rgb,253,191,15),0.15)] opacity-30 w-[520px] h-[520px]" />
                      </div>
                    )}
                    {hasHeroRightBuilder && (
                      <div className="w-full">
                        <ElementorSectionRenderer
                          sections={theme.builderSections}
                          placement="hero-right"
                          locale={activeLocale}
                        />
                      </div>
                    )}
                    {hasStageImages ? (
                      <div className="w-full flex flex-col items-center gap-4 max-w-lg">
                        {primaryHasStage && theme.heroArtworkUrl?.trim() && (
                          <div
                            data-resp-box="true"
                            data-desk-hide={Boolean(resp?.desktop?.hideHeroArtwork) || heroDesk.artworkLayer !== 'stage' ? 'true' : undefined}
                            data-tab-hide={Boolean(resp?.tablet?.hideHeroArtwork) || heroTab.artworkLayer !== 'stage' ? 'true' : undefined}
                            data-mob-hide={Boolean(resp?.mobile?.hideHeroArtwork) || heroMob.artworkLayer !== 'stage' ? 'true' : undefined}
                            className="w-full flex flex-col items-center"
                            style={primaryBoxStyle}
                          >
                            <img
                              src={theme.heroArtworkUrl}
                              alt={`${festivalTitle} Artwork`}
                              data-resp-media="true"
                              className="h-auto object-contain select-none drop-shadow-2xl"
                              style={{
                                ['--rm-w' as string]: `${Math.min(100, Math.round(88 * (heroDesk.artworkScalePercent / 100)))}%`,
                                ['--rm-mh' as string]: `${Math.round(380 * (heroDesk.artworkScalePercent / 100))}px`,
                                ['--rm-tab-w' as string]: `${Math.min(100, Math.round(88 * (heroTab.artworkScalePercent / 100)))}%`,
                                ['--rm-tab-mh' as string]: `${Math.round(380 * (heroTab.artworkScalePercent / 100))}px`,
                                ['--rm-mob-w' as string]: `${Math.min(100, Math.round(88 * (heroMob.artworkScalePercent / 100)))}%`,
                                ['--rm-mob-mh' as string]: `${Math.round(380 * (heroMob.artworkScalePercent / 100))}px`,
                                ...buildWidgetAnimationStyle(
                                  theme.heroArtworkAnimation || {
                                    preset: 'float-slow',
                                    durationMs: 3800,
                                    delayMs: 0,
                                    iteration: 'infinite',
                                  }
                                ),
                              }}
                            />
                          </div>
                        )}
                        {hasAnyStageArt && (
                          <div className="w-full flex flex-wrap items-center justify-center gap-4">
                            {(theme.heroArtworks || []).map((artItem, idx) => {
                              if (!artItem?.url?.trim()) return null;
                              const deskL = artItem.layer || 'stage';
                              const tabL = artItem.responsiveOverrides?.tablet?.layer ?? deskL;
                              const mobL = artItem.responsiveOverrides?.mobile?.layer ?? deskL;
                              const sVis = {
                                hideOnDesktop: Boolean(artItem.hideOnDesktop) || deskL !== 'stage',
                                hideOnTablet: Boolean(artItem.hideOnTablet) || tabL !== 'stage',
                                hideOnMobile: Boolean(artItem.hideOnMobile) || mobL !== 'stage',
                              };
                              if (sVis.hideOnDesktop && sVis.hideOnTablet && sVis.hideOnMobile) return null;
                              return (
                                <div
                                  key={artItem.id || `hero-art-${idx}`}
                                  data-resp-box="true"
                                  {...getDeviceHideAttrs(sVis)}
                                  className="flex items-center justify-center"
                                  style={{
                                    ...buildResponsiveBoxStyle(
                                      {
                                        positionMode: 'flow',
                                        offsetX: artItem.offsetX ?? 0,
                                        offsetY: artItem.offsetY ?? 0,
                                        zIndex: artItem.zIndex ?? 10,
                                        opacity: artItem.opacity ?? 100,
                                      },
                                      artItem.responsiveOverrides
                                    ),
                                    width: `${Math.min(100, Math.max(10, Math.round(Number(artItem.widthPct) || 85)))}%`,
                                  }}
                                >
                                  <img
                                    src={artItem.url}
                                    alt={artItem.alt || `${festivalTitle} Artwork ${idx + 1}`}
                                    data-resp-media="true"
                                    className={`w-full h-auto object-contain select-none ${
                                      artItem.dropShadow !== false ? 'drop-shadow-2xl' : ''
                                    }`}
                                    style={{
                                      ['--rm-w' as string]: '100%',
                                      ['--rm-mh' as string]: `${Math.min(900, Math.max(40, Math.round(Number(artItem.maxHeightPx) || 320)))}px`,
                                      ...(artItem.responsiveOverrides?.tablet?.maxHeightPx !== undefined
                                        ? { ['--rm-tab-mh' as string]: `${artItem.responsiveOverrides.tablet.maxHeightPx}px` }
                                        : {}),
                                      ...(artItem.responsiveOverrides?.mobile?.maxHeightPx !== undefined
                                        ? { ['--rm-mob-mh' as string]: `${artItem.responsiveOverrides.mobile.maxHeightPx}px` }
                                        : {}),
                                      ...buildWidgetAnimationStyle(
                                        artItem.animation || {
                                          preset: 'float-slow',
                                          durationMs: 3600,
                                          delayMs: 0,
                                          iteration: 'infinite',
                                        }
                                      ),
                                    }}
                                  />
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ) : hasHeroRightBuilder ? null : isThemeLoading ? (
                      <div className="w-full max-w-sm aspect-square rounded-3xl border border-white/10 bg-white/5 animate-pulse" />
                    ) : isLegacy && primaryActive ? (
                      <>
                        <div
                          data-resp-box="true"
                          className="w-full flex flex-col items-center max-w-lg"
                          style={primaryBoxStyle}
                        >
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
                    ) : primaryActive ? (
                      <div
                        className="public-dynamic-card w-full max-w-sm border p-8 bg-[rgba(var(--fest-surface-rgb,18,6,10),0.75)] text-center shadow-2xl space-y-5"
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
                    ) : null}
                  </div>
                    );
                  })()}
                </div>
              </div>

              {renderHeroFloatingLayer('in-front')}
                  </>
                );
              })()}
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
                    offsetX={theme.heroRibbonOffsetX}
                    offsetY={theme.heroRibbonOffsetY}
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
                          {...getDeviceHideAttrs(blk)}
                          data-resp-box="true"
                          className={`min-w-0 rounded-2xl border border-black/15 p-5 shadow-sm overflow-hidden ${
                            blk.align === 'left'
                              ? 'text-left'
                              : blk.align === 'right'
                                ? 'text-right'
                                : 'text-center'
                          }`}
                          style={{
                            ...buildResponsiveBoxStyle(
                              {
                                positionMode: 'flow',
                                offsetX: blk.offsetX ?? 0,
                                offsetY: blk.offsetY ?? 0,
                                zIndex: blk.zIndex ?? 10,
                              },
                              blk.responsiveOverrides
                            ),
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
          {(showChampionship || showResults) && (() => {
            const champStyle = theme.sectionStyles?.championship;
            return (
            <section
              className="w-full console-dark-bg border-b border-black/40 py-10 sm:py-12"
              style={{
                color: champStyle?.textColor || 'var(--fest-section-heading, #FFF8EE)',
                ...buildSectionSurfaceStyle(champStyle),
              }}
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
                      style={{ color: champStyle?.accentColor || 'var(--fest-accent, #FDBF0F)' }}
                    >
                      {champStyle?.eyebrow?.trim() || t.ratifiedPortal}
                    </span>
                    <h2 className="font-cinematic-editorial text-lg sm:text-2xl font-bold mt-1 tracking-[0.12em] uppercase">
                      {champStyle?.heading?.trim() || t.resultsAndStandings}
                    </h2>
                  </div>
                  <div className="hidden sm:flex items-center gap-2 text-[13px] opacity-80 font-medium">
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
                        <h3 className="font-cinematic-editorial text-lg font-bold flex items-center gap-2 tracking-[0.1em] uppercase">
                          <PublicIcon name="trophy" className="text-[var(--fest-accent,#FDBF0F)] text-[24px]" />
                          <span>{t.houseStandings}</span>
                        </h3>
                        <Link
                          href={portalUrls.publicChampionship}
                          className="text-sm font-bold uppercase tracking-wider hover:underline"
                          style={{ color: champStyle?.accentColor || 'var(--fest-accent, #FDBF0F)' }}
                        >
                          {t.viewAllTeams} &rarr;
                        </Link>
                      </div>

                      {teamsSyncState === 'loading' ? (
                        <div className="public-dynamic-card p-5 sm:p-6 rounded-lg bg-[rgba(var(--fest-primary-rgb,74,10,28),0.6)] border border-white/15 text-center">
                          <p className="text-sm font-semibold">{t.loadingText}</p>
                        </div>
                      ) : teamsSyncState === 'error' ? (
                        <div className="public-dynamic-card p-5 sm:p-6 rounded-lg bg-[rgba(var(--fest-primary-rgb,74,10,28),0.6)] border border-white/15 text-center">
                          <p className="text-sm font-semibold">Championship standings are temporarily unavailable.</p>
                        </div>
                      ) : sortedTeams.length === 0 ? (
                        <div className="public-dynamic-card p-5 sm:p-6 rounded-lg bg-[rgba(var(--fest-primary-rgb,74,10,28),0.6)] border border-white/15 text-center">
                          <PublicIcon name="leaderboard" className="text-[var(--fest-accent,#FDBF0F)] text-[36px] mb-2 inline-block" />
                          <h4 className="text-base font-bold">Championship Standings Awaiting Tabulation</h4>
                        </div>
                      ) : (
                        sortedTeams.slice(0, 4).map((team, idx) => {
                          const isLeader = idx === 0;
                          const pct = maxTeamPoints > 0 ? Math.max(8, Math.round(((team.totalPoints || 0) / maxTeamPoints) * 100)) : 0;
                          return (
                            <div
                              key={team.id}
                              className={`public-dynamic-card p-3 sm:p-4 shadow-lg flex flex-col gap-2.5 ${
                                isLeader ? 'border-2' : 'border'
                              }`}
                              style={{
                                backgroundColor: champStyle?.cardBgColor || 'var(--fest-card, rgba(var(--fest-primary-rgb,74,10,28),0.85))',
                                color: champStyle?.cardTextColor || 'var(--fest-card-text, #FFF8EE)',
                                borderRadius: 'var(--fest-radius, 0.5rem)',
                                borderColor: isLeader
                                  ? champStyle?.accentColor || 'var(--fest-accent, #FDBF0F)'
                                  : champStyle?.cardBorderColor || 'var(--fest-container-border, rgba(var(--fest-accent-rgb, 253, 191, 15), 0.3))',
                              }}
                            >
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex min-w-0 items-center gap-3">
                                  <div
                                    className={`w-12 h-12 shrink-0 rounded-lg flex flex-col items-center justify-center font-bold ${
                                      isLeader ? 'text-[var(--fest-on-accent,#1A080B)]' : 'bg-[var(--fest-surface,#1D0B0F)] text-[var(--fest-accent,#FDBF0F)] border border-white/20'
                                    }`}
                                    style={isLeader ? { backgroundColor: champStyle?.accentColor || 'var(--fest-accent, #FDBF0F)' } : undefined}
                                  >
                                    <span className="text-[10px] uppercase leading-none font-bold">{t.rankLabel}</span>
                                    <span className="text-lg font-extrabold leading-none mt-1">
                                      {String(idx + 1).padStart(2, '0')}
                                    </span>
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <h4 className="truncate text-sm sm:text-lg font-bold">{team.name}</h4>
                                    <p className="truncate text-xs opacity-75 mt-0.5 font-medium">
                                      {team.zone || team.code || 'House'} {isLeader && leaderMargin > 0 ? `• +${leaderMargin} pts` : ''}
                                    </p>
                                  </div>
                                </div>
                                <div className="shrink-0 text-right tabular-nums">
                                  <span
                                    className="block text-xl sm:text-2xl leading-none font-extrabold"
                                    style={{ color: isLeader ? (champStyle?.accentColor || 'var(--fest-accent, #FDBF0F)') : undefined }}
                                  >
                                    {team.totalPoints || 0}
                                  </span>
                                  <span className="block text-[10px] sm:text-xs opacity-75 uppercase tracking-wider font-bold">
                                    {t.pointsLabel}
                                  </span>
                                </div>
                              </div>
                              {maxTeamPoints > 0 && (
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/25">
                                  <div
                                    className="h-full rounded-full transition-all"
                                    style={{
                                      width: `${pct}%`,
                                      backgroundColor: champStyle?.accentColor || 'var(--fest-accent, #FDBF0F)',
                                      opacity: isLeader ? 1 : 0.72,
                                    }}
                                  />
                                </div>
                              )}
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
            );
          })()}

          {/* LATEST RESULTS GAZETTE */}
          {showResults && (() => {
            const resStyle = theme.sectionStyles?.results;
            const resBgStyle = buildSectionSurfaceStyle(resStyle);
            const resHeadingColor = resStyle?.textColor || 'var(--fest-on-accent, #1A080B)';
            const resAccent = resStyle?.accentColor || 'var(--fest-primary, #4A0A1C)';
            return (
            <section
              className="w-full border-b border-black/15 py-10 sm:py-12"
              style={{
                backgroundColor: 'var(--fest-accent, #FDBF0F)',
                ...resBgStyle,
              }}
              id="results-directory"
            >
              <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
                <div className="text-center max-w-3xl mx-auto mb-10">
                  <div className="inline-flex items-center gap-2 mb-3">
                    <span className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: resAccent }} />
                    <span
                      className="font-body text-xs uppercase tracking-[0.2em] font-extrabold bg-black/5 px-3.5 py-1 rounded border border-current/20"
                      style={{ color: resHeadingColor }}
                    >
                      {resStyle?.eyebrow?.trim() || t.latestResultsEyebrow}
                    </span>
                    <span className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: resAccent }} />
                  </div>
                  <h2
                    className="font-cinematic-editorial text-2xl sm:text-4xl font-extrabold tracking-[0.12em] uppercase"
                    style={{ color: resHeadingColor }}
                  >
                    {resStyle?.heading?.trim() || t.latestResultsTitle}
                  </h2>
                  <div className="w-16 h-1 mx-auto my-3 rounded-full opacity-30" style={{ backgroundColor: resAccent }} />
                  <p
                    className="font-body text-sm sm:text-base font-medium leading-relaxed opacity-85"
                    style={{ color: resStyle?.mutedTextColor || resHeadingColor }}
                  >
                    {resStyle?.subtitle?.trim() || t.latestResultsSubtitle}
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
            );
          })()}

          {/* AFTER-RESULTS ELEMENTOR BUILDER CONTAINERS */}
          <ElementorSectionRenderer
            sections={theme.builderSections}
            placement="after-results"
            locale={activeLocale}
          />

          {/* ORDERED DYNAMIC FEATURE SECTIONS (SCHEDULE / STAGES / TOP SCORERS / POSTERS & GALLERY) */}
          {(() => {
            const defaultOrder = ['schedule', 'stages', 'topScorers', 'gallery'] as const;
            const customOrder = (theme.sectionOrder || []).filter((k): k is 'schedule' | 'stages' | 'topScorers' | 'gallery' =>
              (defaultOrder as readonly string[]).includes(k)
            );
            const orderedKeys = [...customOrder, ...defaultOrder.filter(k => !customOrder.includes(k))];

            return orderedKeys.map(sectionKey => {
              if (sectionKey === 'schedule') {
                if (!showSchedule || upcomingSchedules.length === 0) return null;
                const sStyle = theme.sectionStyles?.schedule;
                return (
                  <section
                    key="schedule"
                    className="w-full bg-[var(--fest-surface,#15080C)] border-b border-white/10 py-10 sm:py-12"
                    style={{
                      color: sStyle?.textColor || 'var(--fest-section-heading, #FFF8EE)',
                      ...buildSectionSurfaceStyle(sStyle),
                    }}
                  >
                    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
                      <div className="mb-7">
                        {sStyle?.eyebrow && (
                          <span
                            className="block text-[11px] font-bold uppercase tracking-[0.2em] mb-1"
                            style={{ color: sStyle.accentColor || 'var(--fest-accent, #FDBF0F)' }}
                          >
                            {sStyle.eyebrow}
                          </span>
                        )}
                        <h2 className="font-cinematic-editorial text-xl sm:text-2xl font-bold uppercase tracking-wider">
                          {sStyle?.heading?.trim() || t.scheduleSectionTitle}
                        </h2>
                        <p
                          className="mt-1 text-xs sm:text-sm opacity-75"
                          style={sStyle?.mutedTextColor ? { color: sStyle.mutedTextColor } : undefined}
                        >
                          {sStyle?.subtitle?.trim() || t.scheduleSectionSubtitle}
                        </p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {upcomingSchedules.map(slot => (
                          <div
                            key={slot.id}
                            className="public-dynamic-card border p-4 space-y-2"
                            style={{
                              backgroundColor: sStyle?.cardBgColor || 'rgba(255,255,255,0.05)',
                              color: sStyle?.cardTextColor || 'var(--fest-card-text, #FFF8EE)',
                              borderColor: sStyle?.cardBorderColor || 'var(--fest-container-border, rgba(255,255,255,0.15))',
                              borderRadius: 'var(--fest-radius, 0.75rem)',
                            }}
                          >
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span
                                className="font-bold uppercase tracking-wider"
                                style={{ color: sStyle?.accentColor || 'var(--fest-accent, #FDBF0F)' }}
                              >
                                {slot.stageName}
                              </span>
                              <span className="rounded px-2 py-0.5 text-[10px] font-bold uppercase bg-white/10">
                                {slot.status}
                              </span>
                            </div>
                            <h3 className="text-sm font-bold">{slot.competitionName}</h3>
                            <p className="text-xs opacity-75">
                              {slot.categoryName} • {slot.date} {slot.startTime}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </section>
                );
              }

              if (sectionKey === 'stages') {
                if (!showStages || stages.length === 0) return null;
                const stStyle = theme.sectionStyles?.stages;
                return (
                  <section
                    key="stages"
                    className="w-full bg-[var(--fest-primary,#2B0F13)] border-b border-white/10 py-10 sm:py-14"
                    style={{
                      color: stStyle?.textColor || 'var(--fest-section-heading, #FFF8EE)',
                      ...buildSectionSurfaceStyle(stStyle),
                    }}
                    id="stages"
                  >
                    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
                      <div className="mb-8 max-w-2xl">
                        <span
                          className="inline-block rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] mb-2"
                          style={{
                            borderColor: stStyle?.accentColor || 'var(--fest-accent, #FDBF0F)',
                            color: stStyle?.accentColor || 'var(--fest-accent, #FDBF0F)',
                          }}
                        >
                          {stStyle?.eyebrow?.trim() || 'Festival Venues'}
                        </span>
                        <h2 className="font-cinematic-editorial text-2xl sm:text-3xl font-extrabold uppercase tracking-wide">
                          {stStyle?.heading?.trim() || 'Themed Stages'}
                        </h2>
                        {stStyle?.subtitle?.trim() && (
                          <p
                            className="mt-1.5 text-xs sm:text-sm opacity-80"
                            style={stStyle?.mutedTextColor ? { color: stStyle.mutedTextColor } : undefined}
                          >
                            {stStyle.subtitle.trim()}
                          </p>
                        )}
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
                        {stages.map((stage, idx) => {
                          const detail = theme.stageDescriptions?.[stage.id];
                          return (
                            <div
                              key={stage.id}
                              className="public-dynamic-card border p-5 flex items-start gap-4 transition-colors"
                              style={{
                                backgroundColor: stStyle?.cardBgColor || 'rgba(0,0,0,0.28)',
                                color: stStyle?.cardTextColor || 'var(--fest-card-text, #FFF8EE)',
                                borderColor: stStyle?.cardBorderColor || 'var(--fest-container-border, rgba(253,191,15,0.28))',
                                borderRadius: 'var(--fest-radius, 0.75rem)',
                              }}
                            >
                              <span
                                className="text-2xl sm:text-3xl font-black tabular-nums leading-none shrink-0"
                                style={{ color: stStyle?.accentColor || 'var(--fest-accent, #FDBF0F)' }}
                              >
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-baseline gap-2">
                                  <h3 className="text-base sm:text-lg font-extrabold tracking-wide">{stage.name}</h3>
                                  {detail?.subtitle && (
                                    <span className="text-xs font-semibold uppercase tracking-wider opacity-70">
                                      · {detail.subtitle}
                                    </span>
                                  )}
                                </div>
                                {stage.venue && !detail?.subtitle && (
                                  <p className="text-xs opacity-70">{stage.venue}</p>
                                )}
                                {detail?.description && (
                                  <p className="text-xs sm:text-sm opacity-80 leading-relaxed whitespace-pre-line">
                                    {detail.description}
                                  </p>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </section>
                );
              }

              if (sectionKey === 'topScorers') {
                if (!showTopScorers || topScorers.length === 0) return null;
                const tsStyle = theme.sectionStyles?.topScorers;
                return (
                  <section
                    key="topScorers"
                    className="w-full bg-[var(--fest-card,#1C0B10)] border-b border-white/10 py-10 sm:py-12"
                    style={{
                      color: tsStyle?.textColor || 'var(--fest-section-heading, #FFF8EE)',
                      ...buildSectionSurfaceStyle(tsStyle),
                    }}
                  >
                    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
                      <div className="mb-7">
                        {tsStyle?.eyebrow && (
                          <span
                            className="block text-[11px] font-bold uppercase tracking-[0.2em] mb-1"
                            style={{ color: tsStyle.accentColor || 'var(--fest-accent, #FDBF0F)' }}
                          >
                            {tsStyle.eyebrow}
                          </span>
                        )}
                        <h2 className="font-cinematic-editorial text-xl sm:text-2xl font-bold uppercase tracking-wider">
                          {tsStyle?.heading?.trim() || t.topScorersSectionTitle}
                        </h2>
                        <p
                          className="mt-1 text-xs sm:text-sm opacity-75"
                          style={tsStyle?.mutedTextColor ? { color: tsStyle.mutedTextColor } : undefined}
                        >
                          {tsStyle?.subtitle?.trim() || t.topScorersSectionSubtitle}
                        </p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {topScorers.map((entry, idx) => (
                          <div
                            key={entry.participantId || `${entry.bib}-${idx}`}
                            className="public-dynamic-card border p-4 flex items-center justify-between gap-3"
                            style={{
                              backgroundColor: tsStyle?.cardBgColor || 'rgba(0,0,0,0.35)',
                              color: tsStyle?.cardTextColor || 'var(--fest-card-text, #FFF8EE)',
                              borderColor: tsStyle?.cardBorderColor || 'var(--fest-container-border, rgba(255,255,255,0.15))',
                              borderRadius: 'var(--fest-radius, 0.75rem)',
                            }}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className="h-9 w-9 rounded-full flex items-center justify-center font-extrabold text-xs text-[var(--fest-on-accent,#1A080B)] shrink-0"
                                style={{ backgroundColor: tsStyle?.accentColor || 'var(--fest-accent, #FDBF0F)' }}
                              >
                                #{idx + 1}
                              </span>
                              <div className="min-w-0">
                                <h3 className="text-sm font-bold truncate">{entry.name}</h3>
                                <p className="text-xs opacity-75 truncate">
                                  {entry.bib} • {entry.teamName}
                                </p>
                              </div>
                            </div>
                            <div className="text-right shrink-0 tabular-nums">
                              <p
                                className="text-lg font-extrabold"
                                style={{ color: tsStyle?.accentColor || 'var(--fest-accent, #FDBF0F)' }}
                              >
                                {entry.totalPoints}
                              </p>
                              <p className="text-[10px] uppercase opacity-65">{t.pointsLabel}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </section>
                );
              }

              if (sectionKey === 'gallery') {
                if (!showPosters && !showGallery) return null;
                const galStyle = theme.sectionStyles?.gallery;
                const useMasonry = showGallery && theme.galleryLayout === 'masonry' && masonryPhotos.length > 0;
                return (
                  <section
                    key="gallery"
                    className="w-full bg-[var(--fest-footer,#12060A)] border-b border-white/10 py-10 sm:py-12"
                    style={{
                      color: galStyle?.textColor || 'var(--fest-section-heading, #FFF8EE)',
                      ...buildSectionSurfaceStyle(galStyle),
                    }}
                  >
                    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
                      {useMasonry && (
                        <div>
                          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
                            <div>
                              <span
                                className="block text-[11px] font-bold uppercase tracking-[0.2em] mb-1"
                                style={{ color: galStyle?.accentColor || 'var(--fest-accent, #FDBF0F)' }}
                              >
                                {galStyle?.eyebrow?.trim() || 'From The Ground'}
                              </span>
                              <h2 className="font-cinematic-editorial text-xl sm:text-2xl font-bold uppercase tracking-wider">
                                {galStyle?.heading?.trim() || t.gallerySectionTitle}
                              </h2>
                            </div>
                            <Link
                              href={portalUrls.publicGallery}
                              className="text-xs font-bold uppercase tracking-wider hover:underline"
                              style={{ color: galStyle?.accentColor || 'var(--fest-accent, #FDBF0F)' }}
                            >
                              {t.openPhotoGallery} &rarr;
                            </Link>
                          </div>
                          <div className="columns-2 gap-3 sm:columns-3 lg:columns-4">
                            {masonryPhotos.map(img => (
                              <Link
                                key={img.id}
                                href={portalUrls.publicGallery}
                                className="group relative mb-3 block overflow-hidden border transition-colors break-inside-avoid"
                                style={{
                                  borderColor: galStyle?.cardBorderColor || 'var(--fest-container-border, rgba(255,255,255,0.16))',
                                  borderRadius: 'var(--fest-radius, 0.375rem)',
                                }}
                              >
                                <img
                                  src={img.imageUrl}
                                  alt={img.altText || img.title || 'Festival moment'}
                                  className="w-full h-auto object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                                />
                              </Link>
                            ))}
                          </div>
                        </div>
                      )}

                      {(showPosters || (showGallery && !useMasonry)) && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          {showPosters && (
                            <div
                              className="public-dynamic-card border p-6 flex flex-col justify-between gap-4"
                              style={{
                                backgroundColor: galStyle?.cardBgColor || 'rgba(255,255,255,0.05)',
                                color: galStyle?.cardTextColor || 'var(--fest-card-text, #FFF8EE)',
                                borderColor: galStyle?.cardBorderColor || 'var(--fest-container-border, rgba(255,255,255,0.15))',
                                borderRadius: 'var(--fest-radius, 0.75rem)',
                              }}
                            >
                              <div>
                                <h3 className="text-lg font-bold uppercase tracking-wide">{t.postersSectionTitle}</h3>
                                <p className="mt-1 text-xs sm:text-sm opacity-75">{t.postersSectionSubtitle}</p>
                              </div>
                              <div>
                                <Link
                                  href={portalUrls.publicPosters}
                                  className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold uppercase tracking-wider text-[var(--fest-on-accent,#1A080B)]"
                                  style={{ backgroundColor: galStyle?.accentColor || 'var(--fest-accent, #FDBF0F)' }}
                                >
                                  <span>{t.openPostersGallery}</span>
                                </Link>
                              </div>
                            </div>
                          )}

                          {showGallery && !useMasonry && (
                            <div
                              className="public-dynamic-card border p-6 flex flex-col justify-between gap-4"
                              style={{
                                backgroundColor: galStyle?.cardBgColor || 'rgba(255,255,255,0.05)',
                                color: galStyle?.cardTextColor || 'var(--fest-card-text, #FFF8EE)',
                                borderColor: galStyle?.cardBorderColor || 'var(--fest-container-border, rgba(255,255,255,0.15))',
                                borderRadius: 'var(--fest-radius, 0.75rem)',
                              }}
                            >
                              <div>
                                <h3 className="text-lg font-bold uppercase tracking-wide">{t.gallerySectionTitle}</h3>
                                <p className="mt-1 text-xs sm:text-sm opacity-75">{t.gallerySectionSubtitle}</p>
                              </div>
                              <div>
                                <Link
                                  href={portalUrls.publicGallery}
                                  className="inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-bold uppercase tracking-wider hover:bg-white/10"
                                  style={{ borderColor: galStyle?.accentColor || 'var(--fest-accent, #FDBF0F)' }}
                                >
                                  <span>{t.openPhotoGallery}</span>
                                </Link>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </section>
                );
              }

              return null;
            });
          })()}

          {/* BEFORE-FOOTER ELEMENTOR BUILDER CONTAINERS */}
          <ElementorSectionRenderer
            sections={theme.builderSections}
            placement="before-footer"
            locale={activeLocale}
          />

          {/* OFFICIAL PUBLISHED RESULTS DIRECTORY BANNER */}
          {showDirectory && (() => {
            const dirStyle = theme.sectionStyles?.directory;
            return (
            <section
              className="w-full banner-ruby-bg border-b border-black/30 py-8 sm:py-10"
              style={{
                color: dirStyle?.textColor || 'var(--fest-section-heading, #FFF8EE)',
                ...buildSectionSurfaceStyle(dirStyle),
              }}
            >
              <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
                <div
                  className="public-dynamic-card max-w-4xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6 border p-5 sm:p-6 backdrop-blur-sm shadow-2xl"
                  style={{
                    backgroundColor: dirStyle?.cardBgColor || 'rgba(0,0,0,0.35)',
                    color: dirStyle?.cardTextColor || dirStyle?.textColor || '#FFF8EE',
                    borderColor: dirStyle?.cardBorderColor || 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.55)',
                    borderRadius: 'var(--fest-radius, 0.75rem)',
                  }}
                >
                  <div>
                    <div className="inline-flex items-center gap-2 mb-2">
                      <PublicIcon name="badge" className="text-[var(--fest-accent,#FDBF0F)] text-[22px]" />
                      <span
                        className="text-sm uppercase tracking-widest font-bold"
                        style={{ color: dirStyle?.accentColor || 'var(--fest-accent, #FDBF0F)' }}
                      >
                        {dirStyle?.eyebrow?.trim() || t.directoryBannerEyebrow}
                      </span>
                    </div>
                    <h3 className="font-cinematic-editorial text-lg sm:text-2xl font-bold tracking-[0.12em] uppercase">
                      {dirStyle?.heading?.trim() || t.directoryBannerTitle}
                    </h3>
                    <p className="text-xs sm:text-[13px] opacity-85 font-normal mt-1 max-w-xl leading-relaxed">
                      {dirStyle?.subtitle?.trim() || t.directoryBannerDesc}
                    </p>
                  </div>

                  <Link
                    className="px-8 py-4 whitespace-nowrap rounded bg-[var(--fest-surface,#1A080B)] border-2 text-white hover:text-[var(--fest-accent,#FDBF0F)] font-body text-sm uppercase tracking-wider font-bold shadow-lg flex items-center gap-2 group cursor-pointer transition-colors"
                    style={{ borderColor: dirStyle?.accentColor || 'var(--fest-accent, #FDBF0F)' }}
                    data-path="results-directory"
                    href={portalUrls.publicDirectory}
                  >
                    <PublicIcon name="verified" className="text-[20px] text-[var(--fest-accent,#FDBF0F)]" />
                    <span>{t.openDirectory}</span>
                  </Link>
                </div>
              </div>
            </section>
            );
          })()}
        </div>
      </div>
    </PublicLayout>
  );
}
