'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useFest } from '@/context/FestContext';
import { formatPublicFestivalDates } from '@/components/layout/PublicIcon';
import { SocialPlatformIcon, resolveActiveSocialLinks } from '@/components/layout/SocialMediaIcons';
import { PUBLIC_I18N, isPublicSectionVisible } from '@/domain/publicI18n';

export const PublicFooter: React.FC = () => {
  const { theme, localizedTheme, activeLocale, portalUrls, festivalScope } = useFest();
  const t = PUBLIC_I18N[activeLocale];
  const festivalName = localizedTheme.festivalName?.trim() || 'Festival';
  const festivalDates = formatPublicFestivalDates(localizedTheme.festivalStartDate, localizedTheme.festivalEndDate);
  const copyrightYear = localizedTheme.year?.trim() || localizedTheme.festivalStartDate?.slice(0, 4) || String(new Date().getFullYear());
  const institutionName = localizedTheme.institutionName?.trim();
  const [failedFooterWordmarkUrl, setFailedFooterWordmarkUrl] = useState('');
  const footerWordmarkUrl = theme.footerBrandWordmarkUrl?.trim() || theme.brandWordmarkUrl?.trim() || '';
  const showFooterWordmark = Boolean(footerWordmarkUrl && failedFooterWordmarkUrl !== footerWordmarkUrl);
  const footerWordmarkHeightPx = Math.min(56, Math.max(22, Math.round((Number(theme.brandWordmarkHeightPx) || 36) * 0.9)));

  const showDirectory = isPublicSectionVisible(theme, 'directory');
  const showChampionship = isPublicSectionVisible(theme, 'championship');
  const showGallery = isPublicSectionVisible(theme, 'gallery');
  const showPosters = isPublicSectionVisible(theme, 'posters');
  const activeSocialLinks = resolveActiveSocialLinks(theme.socialLinks, festivalScope.isLegacyRoot);

  return (
    <footer
      className="public-site-footer mt-auto text-[#F2F3E6] border-t mb-16 lg:mb-0"
      style={{
        backgroundColor: 'var(--fest-footer, #120507)',
        borderColor: 'rgba(var(--fest-secondary-rgb, 186, 25, 18), 0.35)',
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <Link href={portalUrls.publicHome} className="inline-flex items-center gap-2" aria-label={festivalName} title={festivalName}>
              {showFooterWordmark ? (
                <img
                  src={footerWordmarkUrl}
                  alt={festivalName}
                  onError={() => setFailedFooterWordmarkUrl(footerWordmarkUrl)}
                  style={{ height: `${footerWordmarkHeightPx}px` }}
                  className="w-auto max-w-[220px] object-contain object-left block"
                />
              ) : (
                <span className="font-brand festival-name text-base font-bold tracking-wider text-[#F2F3E6] uppercase">
                  {festivalName}
                </span>
              )}
              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: 'var(--fest-accent, #FDBF0F)' }} />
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

            {activeSocialLinks.length > 0 && (
              <nav aria-label="Social media links" className="flex flex-wrap items-center gap-2.5 text-xs font-medium">
                <span className="text-[10px] uppercase tracking-widest text-[#F2F3E6]/45 mr-1">Follow us</span>
                {activeSocialLinks.map(item => (
                  <a
                    key={item.id}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${festivalName} on ${item.label} in a new tab`}
                    title={item.label}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[#F2F3E6]/85 transition-colors hover:border-[var(--fest-accent,#FDBF0F)] hover:text-[var(--fest-accent,#FDBF0F)]"
                  >
                    <SocialPlatformIcon platform={item.id} className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </a>
                ))}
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
