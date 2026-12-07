'use client';

import React, { Suspense, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useFest } from '@/context/FestContext';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { PublicIcon, formatPublicFestivalDates } from '@/components/layout/PublicIcon';
import { SmartParticipantLoginLink, SmartStaffLoginLink } from '@/components/auth/SmartLoginLink';
import {
  PUBLIC_I18N,
  buildThemeCssVariables,
  isPublicSectionVisible,
  resolveEffectiveEnabledLocales,
} from '@/domain/publicI18n';
import { collectThemeFontNames, festivalFontStylesheet } from '@/domain/festivalFonts';
import { Trophy, Sparkles, FileText, UserRound, Image as ImageIcon, Clock, Archive } from 'lucide-react';

interface PublicLayoutProps {
  children: React.ReactNode;
  fullBleed?: boolean;
  allowDraftAccess?: boolean;
}

function PublicNavLinks() {
  const pathname = usePathname();
  const { theme, portalUrls, activeLocale, festivalScope } = useFest();
  const t = PUBLIC_I18N[activeLocale];
  const publicHomeHref = festivalScope.isLegacyRoot ? '/public' : portalUrls.publicHome;

  const showGallery = isPublicSectionVisible(theme, 'gallery');
  const showDirectory = isPublicSectionVisible(theme, 'directory');
  const showChampionship = isPublicSectionVisible(theme, 'championship');

  const navLinks = [
    { name: 'Home', href: publicHomeHref, icon: Sparkles, label: t.navHome },
    ...(showGallery ? [{ name: 'Gallery', href: portalUrls.publicGallery, icon: ImageIcon, label: t.navGallery }] : []),
    ...(showDirectory ? [{ name: 'Results Directory', href: portalUrls.publicDirectory, icon: FileText, label: t.navDirectory }] : []),
    ...(showChampionship ? [{ name: 'Team Championship', href: portalUrls.publicChampionship, icon: Trophy, label: t.navChampionship }] : []),
  ];

  return (
    <nav className="hidden lg:flex items-center gap-1.5" aria-label="Main Navigation">
      {navLinks.map((link) => {
        const isActive = link.href === publicHomeHref ? pathname === link.href : pathname.startsWith(link.href);
        const Icon = link.icon;
        return (
          <Link
            key={link.name}
            href={link.href}
            aria-current={isActive ? 'page' : undefined}
            className={`public-nav-link flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs tracking-wider uppercase transition-all ${
              isActive
                ? 'is-active shadow-sm font-bold'
                : 'opacity-80 hover:opacity-100 hover:bg-black/20 font-semibold'
            }`}
            style={
              isActive
                ? {
                    backgroundColor: theme.navStyle === 'transparent-overlay' ? 'rgba(0,0,0,0.35)' : 'var(--fest-secondary, #BA1912)',
                    color: 'var(--fest-nav-active, var(--fest-accent, #FDBF0F))',
                    boxShadow: theme.navStyle === 'transparent-overlay'
                      ? '0 2px 12px rgba(0,0,0,0.35)'
                      : '0 4px 14px rgba(var(--fest-secondary-rgb, 186, 25, 18), 0.45)',
                  }
                : { color: 'var(--fest-nav-text, #F2F3E6)' }
            }
          >
            <Icon className="w-3.5 h-3.5" style={{ color: isActive ? 'var(--fest-nav-active, var(--fest-accent, #FDBF0F))' : undefined }} />
            <span>{link.label || link.name}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function MobileBottomNav() {
  const pathname = usePathname();
  const { theme, portalUrls, activeLocale, festivalScope } = useFest();
  const t = PUBLIC_I18N[activeLocale];
  const publicHomeHref = festivalScope.isLegacyRoot ? '/public' : portalUrls.publicHome;

  const showGallery = isPublicSectionVisible(theme, 'gallery');
  const showDirectory = isPublicSectionVisible(theme, 'directory');
  const showChampionship = isPublicSectionVisible(theme, 'championship');

  const mobileTabs = [
    { name: t.navHome, href: publicHomeHref, icon: 'home' },
    ...(showGallery ? [{ name: t.navGallery, href: portalUrls.publicGallery, icon: 'photo_library' }] : []),
    ...(showDirectory ? [{ name: t.navDirectory, href: portalUrls.publicDirectory, icon: 'menu_book' }] : []),
    ...(showChampionship ? [{ name: t.navChampionship, href: portalUrls.publicChampionship, icon: 'military_tech' }] : []),
  ];

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 lg:hidden backdrop-blur-xl border-t shadow-[0_-4px_24px_rgba(0,0,0,0.6)]"
      style={{
        backgroundColor: 'rgba(var(--fest-surface-rgb, 27, 9, 11), 0.96)',
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 6px)',
        borderColor: 'rgba(var(--fest-secondary-rgb, 186, 25, 18), 0.45)',
      }}
      aria-label="Mobile Navigation"
    >
      <div className="flex justify-around items-center h-16 px-2">
        {mobileTabs.map(tab => {
          const isActive = tab.href === publicHomeHref ? pathname === tab.href : pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center flex-1 h-full py-1 gap-1 transition-all ${
                isActive ? 'font-bold' : 'text-[#F2F3E6]/60 hover:text-[#F2F3E6]'
              }`}
              style={isActive ? { color: 'var(--fest-accent, #FDBF0F)' } : undefined}
            >
              <div className="relative">
                <PublicIcon name={tab.icon} className="text-[var(--fest-accent,#FDBF0F)]" size={22} />
                {isActive && (
                  <span
                    className="absolute -top-1 -right-1 w-1.5 h-1.5 rounded-full"
                    style={{
                      backgroundColor: 'var(--fest-accent, #FDBF0F)',
                      boxShadow: '0 0 8px var(--fest-accent, #FDBF0F)',
                    }}
                  />
                )}
              </div>
              <span className="text-[10px] tracking-wide uppercase font-medium truncate max-w-[78px]">{tab.name}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export const PublicLayout: React.FC<PublicLayoutProps> = ({
  children,
  fullBleed = false,
  allowDraftAccess = false,
}) => {
  const {
    theme,
    localizedTheme,
    themeSyncState,
    portalUrls,
    activeLocale,
    isRtl,
    festivalScope,
    festival,
  } = useFest();
  const isDraftFestival = Boolean(!allowDraftAccess && !festivalScope.isLegacyRoot && festival?.status === 'DRAFT');
  const isArchivedFestival = Boolean(!festivalScope.isLegacyRoot && festival?.status === 'ARCHIVED');
  const publicHomeHref = festivalScope.isLegacyRoot ? '/public' : portalUrls.publicHome;

  const t = PUBLIC_I18N[activeLocale];
  const enabledLocales = useMemo(() => resolveEffectiveEnabledLocales(theme), [theme]);
  const cssVars = useMemo(() => buildThemeCssVariables(theme), [theme]);
  const [failedWordmarkUrl, setFailedWordmarkUrl] = React.useState('');
  const headerWordmarkUrl = theme.brandWordmarkUrl?.trim() || '';
  const showHeaderWordmark = Boolean(headerWordmarkUrl && failedWordmarkUrl !== headerWordmarkUrl);
  const wordmarkHeightPx = Math.min(64, Math.max(24, Number(theme.brandWordmarkHeightPx) || 36));

  const themeFontsKey = useMemo(() => collectThemeFontNames(theme).join('|'), [theme]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (enabledLocales.includes('ml') || enabledLocales.includes('ar')) {
      const id = 'fest-multilingual-fonts';
      if (!document.getElementById(id)) {
        const link = document.createElement('link');
        link.id = id;
        link.rel = 'stylesheet';
        link.href = 'https://fonts.googleapis.com/css2?family=Noto+Sans+Arabic:wght@400;600;700&family=Noto+Sans+Malayalam:wght@400;600;700&display=swap';
        document.head.appendChild(link);
      }
    }
    const fontHref = festivalFontStylesheet(themeFontsKey ? themeFontsKey.split('|') : []);
    if (fontHref) {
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
    }
  }, [enabledLocales, themeFontsKey]);

  const formattedDates = useMemo(
    () => formatPublicFestivalDates(localizedTheme.festivalStartDate, localizedTheme.festivalEndDate),
    [localizedTheme.festivalStartDate, localizedTheme.festivalEndDate]
  );
  const festivalDisplayName = localizedTheme.festivalName?.trim()
    || (themeSyncState === 'loading' ? 'Loading festival' : 'Festival');

  const bgClass = `public-bg--${theme.backgroundStyle || 'clean-white'} public-card--${theme.cardStyle || 'elevated'}`;
  const isTransparentHeroHeader = fullBleed && theme.navStyle === 'transparent-overlay';
  const isGlassHeader = theme.navStyle === 'glass';

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      lang={activeLocale}
      className={`public-experience ${bgClass} min-h-screen flex flex-col selection:bg-[var(--fest-accent,#FDBF0F)] selection:text-[var(--fest-on-accent,#1A080B)]`}
      style={{
        ...cssVars,
        color: 'var(--fest-text, #FFF8EE)',
        backgroundColor: 'var(--fest-surface, #1B090B)',
        fontFamily: activeLocale === 'ar'
          ? `${cssVars['--fest-body-font'] || "'Sora', sans-serif"}, 'Noto Sans Arabic'`
          : activeLocale === 'ml'
            ? `${cssVars['--fest-body-font'] || "'Sora', sans-serif"}, 'Noto Sans Malayalam'`
            : cssVars['--fest-body-font'] || "'Sora', sans-serif",
      } as React.CSSProperties}
    >
      {/* Main Navbar */}
      <header
        className={`public-site-header ${
          isTransparentHeroHeader
            ? 'absolute inset-x-0 top-0 z-40 border-b border-transparent'
            : isGlassHeader
              ? 'sticky top-0 z-40 backdrop-blur-xl border-b shadow-[0_4px_24px_rgba(0,0,0,0.3)]'
              : 'sticky top-0 z-40 backdrop-blur-md border-b shadow-[0_4px_24px_rgba(0,0,0,0.45)]'
        }`}
        style={
          isTransparentHeroHeader
            ? {
                background: 'linear-gradient(180deg, rgba(0, 0, 0, 0.72) 0%, rgba(0, 0, 0, 0.35) 60%, transparent 100%)',
              }
            : {
                backgroundColor: isGlassHeader
                  ? 'rgba(var(--fest-nav-bg-rgb, 27, 9, 11), 0.72)'
                  : 'rgba(var(--fest-nav-bg-rgb, 27, 9, 11), 0.96)',
                borderColor: 'rgba(var(--fest-secondary-rgb, 186, 25, 18), 0.35)',
              }
        }
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-3 min-h-[4.5rem] py-2 lg:h-[4.5rem]">
            {/* Brand Logo & Title */}
            <Link href={publicHomeHref} className="flex items-center gap-2 min-w-0 group" aria-label={festivalDisplayName} title={festivalDisplayName}>
              <div className="min-w-0 max-w-[54vw] sm:max-w-[55vw] lg:max-w-[34vw] xl:max-w-none">
                {showHeaderWordmark ? (
                  <img
                    src={headerWordmarkUrl}
                    alt={festivalDisplayName}
                    onError={() => setFailedWordmarkUrl(headerWordmarkUrl)}
                    style={{ height: `${wordmarkHeightPx}px` }}
                    className="w-auto max-w-[54vw] sm:max-w-[260px] lg:max-w-[280px] object-contain object-left block"
                  />
                ) : (
                  <span
                    className="public-brand-title font-brand font-bruno block text-lg sm:text-xl lg:text-2xl font-extrabold tracking-wider transition-colors uppercase truncate"
                    style={{ color: 'var(--fest-nav-text, #F2F3E6)' }}
                  >
                    <span className="festival-name">{festivalDisplayName}</span>
                  </span>
                )}
                <span className="lg:hidden mt-0.5 block truncate text-[10px] sm:text-xs font-medium tracking-wide" style={{ color: 'var(--fest-nav-active, var(--fest-accent, #FDBF0F))' }}>
                  {formattedDates}
                </span>
              </div>
            </Link>

            {/* Desktop Navigation */}
            <Suspense fallback={<div className="h-8 w-48 bg-[var(--fest-card,#230D0F)] rounded animate-pulse" />}>
              <PublicNavLinks />
            </Suspense>

            {/* Right Controls: Festival Date, Participant Login */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              <div
                className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded border shadow-xs"
                style={{
                  backgroundColor: isTransparentHeroHeader ? 'rgba(0,0,0,0.4)' : 'var(--fest-card, #230D0F)',
                  borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.35)',
                  color: 'var(--fest-nav-active, var(--fest-accent, #FDBF0F))',
                }}
              >
                <span className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: 'var(--fest-nav-active, var(--fest-accent, #FDBF0F))' }} />
                <span className="text-[10px] uppercase font-bold tracking-widest font-mono">
                  {formattedDates}
                </span>
              </div>

              <SmartParticipantLoginLink
                href={portalUrls.participantLogin}
                aria-label={t.participantLogin}
                title={t.participantLogin}
                className="inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--fest-surface,#1B090B)]"
                style={{
                  backgroundColor: theme.navCtaBgColor ? 'var(--fest-nav-cta-bg)' : 'var(--fest-card, #230D0F)',
                  borderColor: theme.navCtaBorderColor ? 'var(--fest-nav-cta-border)' : 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.5)',
                  color: theme.navCtaTextColor ? 'var(--fest-nav-cta-text)' : 'var(--fest-nav-active, var(--fest-accent, #FDBF0F))',
                }}
              >
                <UserRound className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
              </SmartParticipantLoginLink>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main
        className={`public-main ${fullBleed ? 'public-main--full-bleed' : ''} min-w-0 flex-1 w-full overflow-x-clip ${
          fullBleed
            ? 'pb-24 lg:pb-0'
            : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 lg:pb-12'
        }`}
      >
        {isDraftFestival ? (
          <div className="max-w-2xl mx-auto my-12 px-4">
            <div
              className="rounded-3xl border p-8 sm:p-10 text-center space-y-4 shadow-xl"
              style={{
                backgroundColor: 'var(--fest-card, #230D0F)',
                borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.35)',
              }}
            >
              <div
                className="mx-auto w-14 h-14 rounded-2xl flex items-center justify-center"
                style={{
                  backgroundColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.14)',
                  color: 'var(--fest-accent, #FDBF0F)',
                }}
              >
                <Clock className="w-7 h-7" aria-hidden="true" />
              </div>
              <span
                className="inline-block text-[11px] font-bold uppercase tracking-widest px-3 py-1 rounded-full border"
                style={{
                  borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.4)',
                  color: 'var(--fest-accent, #FDBF0F)',
                }}
              >
                Coming Soon · Preparation Mode
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#F2F3E6] festival-name">
                {festivalDisplayName}
              </h1>
              <p className="text-sm text-[#F2F3E6]/75 leading-relaxed">
                This festival portal is currently being prepared by the organizing committee.
                Public schedules, live scoreboards, and results will appear here once published.
              </p>
              <div className="pt-2">
                <SmartStaffLoginLink
                  href={portalUrls.login || '/login'}
                  expectedFestivalSlug={festivalScope.isLegacyRoot ? undefined : festivalScope.slug}
                  className="inline-flex items-center justify-center rounded-xl px-5 py-2.5 text-xs font-bold uppercase tracking-wider transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--fest-accent, #FDBF0F)',
                    color: '#111827',
                  }}
                >
                  Organizer &amp; Staff Login
                </SmartStaffLoginLink>
              </div>
            </div>
          </div>
        ) : (
          <>
            {isArchivedFestival && (
              <div
                className="mb-4 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-4"
              >
                <div
                  className="flex items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold"
                  style={{
                    backgroundColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.12)',
                    borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.35)',
                    color: 'var(--fest-accent, #FDBF0F)',
                  }}
                >
                  <Archive className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Archived Edition — Read-Only Public Record ({festival?.year})</span>
                </div>
              </div>
            )}
            {children}
          </>
        )}
      </main>

      <MobileBottomNav />

      <PublicFooter />
    </div>
  );
};
