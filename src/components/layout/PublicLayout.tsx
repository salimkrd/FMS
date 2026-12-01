'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '@/lib/firebase/client';
import { useFest } from '@/context/FestContext';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { PublicIcon, formatPublicFestivalDates } from '@/components/layout/PublicIcon';
import { ThemeCanvasBuilder } from '@/components/domain/ThemeCanvasBuilder';
import {
  FESTIVAL_LOCALE_META,
  PUBLIC_I18N,
  buildThemeCssVariables,
  isPublicSectionVisible,
  resolveEffectiveEnabledLocales,
} from '@/domain/publicI18n';
import { Trophy, Sparkles, FileText, UserRound, Image as ImageIcon, Palette } from 'lucide-react';

interface PublicLayoutProps {
  children: React.ReactNode;
  fullBleed?: boolean;
}

function PublicNavLinks() {
  const pathname = usePathname();
  const { theme, portalUrls, activeLocale } = useFest();
  const t = PUBLIC_I18N[activeLocale];

  const showGallery = isPublicSectionVisible(theme, 'gallery');
  const showDirectory = isPublicSectionVisible(theme, 'directory');
  const showChampionship = isPublicSectionVisible(theme, 'championship');

  const navLinks = [
    { name: 'Home', href: portalUrls.publicHome, icon: Sparkles, label: t.navHome },
    ...(showGallery ? [{ name: 'Gallery', href: portalUrls.publicGallery, icon: ImageIcon, label: t.navGallery }] : []),
    ...(showDirectory ? [{ name: 'Results Directory', href: portalUrls.publicDirectory, icon: FileText, label: t.navDirectory }] : []),
    ...(showChampionship ? [{ name: 'Team Championship', href: portalUrls.publicChampionship, icon: Trophy, label: t.navChampionship }] : []),
  ];

  return (
    <nav className="hidden lg:flex items-center gap-1.5" aria-label="Main Navigation">
      {navLinks.map((link) => {
        const isActive = link.href === portalUrls.publicHome ? pathname === portalUrls.publicHome : pathname.startsWith(link.href);
        const Icon = link.icon;
        return (
          <Link
            key={link.name}
            href={link.href}
            aria-current={isActive ? 'page' : undefined}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs tracking-wider uppercase font-semibold transition-all ${
              isActive
                ? 'text-[#F2F3E6] shadow-sm font-bold'
                : 'text-[#F2F3E6]/75 hover:text-[#F2F3E6] hover:bg-black/25'
            }`}
            style={
              isActive
                ? {
                    backgroundColor: 'var(--fest-secondary, #BA1912)',
                    boxShadow: '0 4px 14px rgba(var(--fest-secondary-rgb, 186, 25, 18), 0.45)',
                  }
                : undefined
            }
          >
            <Icon className="w-3.5 h-3.5" style={{ color: isActive ? 'var(--fest-accent, #FDBF0F)' : undefined }} />
            <span>{link.label || link.name}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function MobileBottomNav() {
  const pathname = usePathname();
  const { theme, portalUrls, activeLocale } = useFest();
  const t = PUBLIC_I18N[activeLocale];

  const showGallery = isPublicSectionVisible(theme, 'gallery');
  const showDirectory = isPublicSectionVisible(theme, 'directory');
  const showChampionship = isPublicSectionVisible(theme, 'championship');

  const mobileTabs = [
    { name: t.navHome, href: portalUrls.publicHome, icon: 'home' },
    ...(showGallery ? [{ name: t.navGallery, href: portalUrls.publicGallery, icon: 'photo_library' }] : []),
    ...(showDirectory ? [{ name: t.navDirectory, href: portalUrls.publicDirectory, icon: 'menu_book' }] : []),
    ...(showChampionship ? [{ name: t.navChampionship, href: portalUrls.publicChampionship, icon: 'military_tech' }] : []),
  ];

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 lg:hidden bg-[#1B090B]/95 backdrop-blur-xl border-t shadow-[0_-4px_24px_rgba(0,0,0,0.6)]"
      style={{
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 6px)',
        borderColor: 'rgba(var(--fest-secondary-rgb, 186, 25, 18), 0.45)',
      }}
      aria-label="Mobile Navigation"
    >
      <div className="flex justify-around items-center h-16 px-2">
        {mobileTabs.map(tab => {
          const isActive = tab.href === portalUrls.publicHome ? pathname === portalUrls.publicHome : pathname.startsWith(tab.href);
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

export const PublicLayout: React.FC<PublicLayoutProps> = ({ children, fullBleed = false }) => {
  const {
    theme,
    localizedTheme,
    themeSyncState,
    portalUrls,
    activeLocale,
    setActiveLocale,
    isRtl,
    festivalScope,
  } = useFest();

  const [canCustomizeTheme, setCanCustomizeTheme] = useState(false);
  const [themeBuilderOpen, setThemeBuilderOpen] = useState(false);

  const t = PUBLIC_I18N[activeLocale];
  const enabledLocales = useMemo(() => resolveEffectiveEnabledLocales(theme), [theme]);
  const cssVars = useMemo(() => buildThemeCssVariables(theme), [theme]);

  useEffect(() => {
    if (!auth) return;
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        if (active) setCanCustomizeTheme(false);
        return;
      }
      try {
        const tokenResult = await user.getIdTokenResult();
        const role = String(tokenResult.claims.role || '');
        const claimFestivalId = typeof tokenResult.claims.festivalId === 'string'
          ? tokenResult.claims.festivalId
          : '';
        const allowed =
          role === 'SUPER_ADMIN' ||
          (role === 'ADMIN' &&
            (festivalScope.isLegacyRoot
              ? !claimFestivalId
              : claimFestivalId === festivalScope.festivalId));
        if (active) setCanCustomizeTheme(allowed);
      } catch {
        if (active) setCanCustomizeTheme(false);
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [festivalScope.festivalId, festivalScope.isLegacyRoot]);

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
  }, [enabledLocales]);

  const formattedDates = useMemo(
    () => formatPublicFestivalDates(localizedTheme.festivalStartDate, localizedTheme.festivalEndDate),
    [localizedTheme.festivalStartDate, localizedTheme.festivalEndDate]
  );
  const festivalDisplayName = localizedTheme.festivalName?.trim()
    || (themeSyncState === 'loading' ? 'Loading festival' : 'Festival');

  const bgClass = `public-bg--${theme.backgroundStyle || 'clean-white'} public-card--${theme.cardStyle || 'elevated'}`;

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      lang={activeLocale}
      className={`public-experience ${bgClass} min-h-screen bg-[#1B090B] text-[#F2F3E6] flex flex-col selection:bg-[var(--fest-accent,#FDBF0F)] selection:text-[#1A080B]`}
      style={{
        ...cssVars,
        fontFamily: activeLocale === 'ar'
          ? "'Noto Sans Arabic', 'Sora', sans-serif"
          : activeLocale === 'ml'
            ? "'Noto Sans Malayalam', 'Sora', sans-serif"
            : "'Sora', sans-serif",
      } as React.CSSProperties}
    >
      {/* Main Navbar */}
      <header
        className="sticky top-0 z-40 bg-[#1B090B]/92 backdrop-blur-md border-b shadow-[0_4px_24px_rgba(0,0,0,0.45)]"
        style={{ borderColor: 'rgba(var(--fest-secondary-rgb, 186, 25, 18), 0.35)' }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-3 min-h-[4.5rem] py-2 lg:h-[4.5rem]">
            {/* Brand Logo & Title */}
            <Link href={portalUrls.publicHome} className="flex items-center gap-2 min-w-0 group" aria-label={festivalDisplayName} title={festivalDisplayName}>
              <div className="min-w-0 max-w-[46vw] lg:max-w-[22vw]">
                <span className="public-brand-title font-brand font-bruno block text-lg sm:text-2xl lg:text-3xl font-extrabold tracking-wider text-[#F2F3E6] group-hover:text-[var(--fest-accent,#FDBF0F)] transition-colors uppercase truncate">
                  <span className="festival-name">{festivalDisplayName}</span>
                </span>
                <span className="lg:hidden mt-0.5 block truncate text-[10px] sm:text-xs font-medium tracking-wide" style={{ color: 'var(--fest-accent, #FDBF0F)' }}>
                  {formattedDates}
                </span>
              </div>
              <span
                className="w-1.5 h-1.5 rounded-full inline-block shrink-0"
                style={{
                  backgroundColor: 'var(--fest-accent, #FDBF0F)',
                  boxShadow: '0 0 6px var(--fest-accent, #FDBF0F)',
                }}
              />
            </Link>

            {/* Desktop Navigation */}
            <Suspense fallback={<div className="h-8 w-48 bg-[#230D0F] rounded animate-pulse" />}>
              <PublicNavLinks />
            </Suspense>

            {/* Right Controls: Language Switcher, Admin Theme Builder, Festival Date, Participant Login */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              {enabledLocales.length > 1 && (
                <div
                  className="inline-flex items-center rounded-lg border border-white/15 bg-black/35 p-0.5"
                  role="group"
                  aria-label={t.languageLabel}
                >
                  {enabledLocales.map((loc) => {
                    const active = loc === activeLocale;
                    return (
                      <button
                        key={loc}
                        type="button"
                        onClick={() => setActiveLocale(loc)}
                        aria-pressed={active}
                        className={`px-2 py-1 rounded-md text-[10px] sm:text-[11px] font-semibold transition cursor-pointer ${
                          active
                            ? 'text-[#1B090B] font-bold shadow-xs'
                            : 'text-[#F2F3E6]/75 hover:text-white'
                        }`}
                        style={active ? { backgroundColor: 'var(--fest-accent, #FDBF0F)' } : undefined}
                      >
                        {FESTIVAL_LOCALE_META[loc].nativeLabel}
                      </button>
                    );
                  })}
                </div>
              )}

              {canCustomizeTheme && (
                <button
                  type="button"
                  onClick={() => setThemeBuilderOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 sm:px-3 py-2 text-xs font-bold transition cursor-pointer shadow-sm"
                  style={{
                    borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.7)',
                    backgroundColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.14)',
                    color: 'var(--fest-accent, #FDBF0F)',
                  }}
                >
                  <Palette className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">{t.customizeTheme}</span>
                </button>
              )}

              <div
                className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#230D0F] border shadow-xs"
                style={{
                  borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.35)',
                  color: 'var(--fest-accent, #FDBF0F)',
                }}
              >
                <span className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: 'var(--fest-accent, #FDBF0F)' }} />
                <span className="text-[10px] uppercase font-bold tracking-widest font-mono">
                  {formattedDates}
                </span>
              </div>

              <Link
                href={portalUrls.participantLogin}
                aria-label={t.participantLogin}
                title={t.participantLogin}
                className="inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-lg border bg-[#230D0F] hover:text-[#1B090B] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#1B090B]"
                style={{
                  borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.5)',
                  color: 'var(--fest-accent, #FDBF0F)',
                }}
              >
                <UserRound className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
              </Link>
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
        {children}
      </main>

      <MobileBottomNav />

      <PublicFooter />

      {canCustomizeTheme && themeBuilderOpen && (
        <ThemeCanvasBuilder
          mode="modal"
          onClose={() => setThemeBuilderOpen(false)}
        />
      )}
    </div>
  );
};
