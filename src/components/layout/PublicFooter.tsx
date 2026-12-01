'use client';

import React from 'react';
import Link from 'next/link';
import { useFest } from '@/context/FestContext';
import { formatPublicFestivalDates } from '@/components/layout/PublicIcon';
import { PUBLIC_I18N, isPublicSectionVisible } from '@/domain/publicI18n';

export const PublicFooter: React.FC = () => {
  const { theme, localizedTheme, activeLocale, portalUrls, festivalScope } = useFest();
  const t = PUBLIC_I18N[activeLocale];
  const festivalName = localizedTheme.festivalName?.trim() || 'Festival';
  const festivalDates = formatPublicFestivalDates(localizedTheme.festivalStartDate, localizedTheme.festivalEndDate);
  const copyrightYear = localizedTheme.year?.trim() || localizedTheme.festivalStartDate?.slice(0, 4) || String(new Date().getFullYear());
  const institutionName = localizedTheme.institutionName?.trim();

  const showDirectory = isPublicSectionVisible(theme, 'directory');
  const showChampionship = isPublicSectionVisible(theme, 'championship');
  const showGallery = isPublicSectionVisible(theme, 'gallery');
  const showPosters = isPublicSectionVisible(theme, 'posters');

  return (
    <footer
      className="public-site-footer mt-auto bg-[#120507] text-[#F2F3E6] border-t mb-16 lg:mb-0"
      style={{ borderColor: 'rgba(var(--fest-secondary-rgb, 186, 25, 18), 0.35)' }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <Link href={portalUrls.publicHome} className="inline-flex items-center gap-2">
              <span className="font-brand festival-name text-base font-bold tracking-wider text-[#F2F3E6] uppercase">
                {festivalName}
              </span>
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--fest-accent, #FDBF0F)' }} />
            </Link>
            {institutionName && (
              <p className="mt-1 text-xs text-[#F2F3E6]/65">{institutionName}</p>
            )}
            <p className="mt-1 text-xs text-[#F2F3E6]/65">{festivalDates}</p>
          </div>

          <div className="flex flex-col gap-3 sm:items-end">
            <nav
              aria-label="Public footer navigation"
              className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium"
            >
              <Link href={portalUrls.publicHome} className="text-[#F2F3E6]/75 hover:text-[var(--fest-accent,#FDBF0F)] transition-colors">
                {t.navHome}
              </Link>
              {showDirectory && (
                <Link href={portalUrls.publicDirectory} className="text-[#F2F3E6]/75 hover:text-[var(--fest-accent,#FDBF0F)] transition-colors">
                  {t.navDirectory}
                </Link>
              )}
              {showChampionship && (
                <Link href={portalUrls.publicChampionship} className="text-[#F2F3E6]/75 hover:text-[var(--fest-accent,#FDBF0F)] transition-colors">
                  {t.navChampionship}
                </Link>
              )}
              {showPosters && (
                <Link href={portalUrls.publicPosters} className="text-[#F2F3E6]/75 hover:text-[var(--fest-accent,#FDBF0F)] transition-colors">
                  {t.navPosters}
                </Link>
              )}
              {showGallery && (
                <Link href={portalUrls.publicGallery} className="text-[#F2F3E6]/75 hover:text-[var(--fest-accent,#FDBF0F)] transition-colors">
                  {t.navGallery}
                </Link>
              )}
            </nav>

            {festivalScope.isLegacyRoot && (
              <nav aria-label="Social media links" className="flex flex-wrap items-center gap-4 text-xs font-medium">
                <span className="text-[10px] uppercase tracking-widest text-[#F2F3E6]/45">Follow us</span>
                <a
                  href="https://www.instagram.com/suffa_vavoor_/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Open Ma'din Suffa Campus on Instagram in a new tab"
                  className="inline-flex items-center gap-1.5 text-[#F2F3E6]/75 transition-colors hover:text-[var(--fest-accent,#FDBF0F)] rounded"
                >
                  <span>Instagram</span>
                </a>
                <a
                  href="https://www.youtube.com/@MADINSUFFACAMPUSVAVOOR"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Open Ma'din Suffa Campus on YouTube in a new tab"
                  className="inline-flex items-center gap-1.5 text-[#F2F3E6]/75 transition-colors hover:text-[var(--fest-accent,#FDBF0F)] rounded"
                >
                  <span>YouTube</span>
                </a>
              </nav>
            )}
          </div>
        </div>

        <div
          className="mt-5 border-t pt-4 text-[10px] text-[#F2F3E6]/50"
          style={{ borderColor: 'rgba(var(--fest-secondary-rgb, 186, 25, 18), 0.25)' }}
        >
          © {copyrightYear} {festivalName}. {t.allRightsReserved}
        </div>
      </div>
    </footer>
  );
};
