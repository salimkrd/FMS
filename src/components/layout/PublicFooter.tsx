'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useFest } from '@/context/FestContext';
import { formatPublicFestivalDates } from '@/components/layout/PublicIcon';
import { SocialPlatformIcon, resolveActiveSocialLinks } from '@/components/layout/SocialMediaIcons';
import { PUBLIC_I18N, isPublicSectionVisible } from '@/domain/publicI18n';
import { SmartParticipantLoginLink, SmartStaffLoginLink } from '@/components/auth/SmartLoginLink';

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
      className="public-site-footer mt-auto border-t mb-16 lg:mb-0"
      style={{
        color: 'var(--fest-footer-text, #F2F3E6)',
        backgroundColor: 'var(--fest-footer, #120507)',
        borderColor: 'rgba(var(--fest-secondary-rgb, 186, 25, 18), 0.35)',
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <div className="grid grid-cols-1 md:grid-cols-[1.5fr_1fr_1fr] gap-8">
          <div className="min-w-0 space-y-2">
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
                <span
                  className="font-brand festival-name text-base font-bold tracking-wider uppercase"
                  style={{ color: 'var(--fest-footer-accent, var(--fest-accent, #FDBF0F))' }}
                >
                  {festivalName}
                </span>
              )}
              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: 'var(--fest-footer-accent, var(--fest-accent, #FDBF0F))' }} />
            </Link>
            {institutionName && (
              <p className="text-xs opacity-75">{institutionName}</p>
            )}
            <p className="text-xs opacity-75">{festivalDates}</p>
            {theme.footerOrganizerNote?.trim() && (
              <p className="text-xs opacity-65 max-w-md leading-relaxed pt-1">{theme.footerOrganizerNote.trim()}</p>
            )}
          </div>

          <div className="space-y-3">
            <p
              className="text-[10px] font-bold uppercase tracking-[0.2em]"
              style={{ color: 'var(--fest-footer-accent, var(--fest-accent, #FDBF0F))' }}
            >
              Explore
            </p>
            <nav
              aria-label="Public footer navigation"
              className="flex flex-col gap-2 text-xs font-medium"
            >
              <Link href={portalUrls.publicHome} className="opacity-80 hover:opacity-100 hover:text-[var(--fest-footer-accent,#FDBF0F)] transition-colors">
                {t.navHome}
              </Link>
              {showDirectory && (
                <Link href={portalUrls.publicDirectory} className="opacity-80 hover:opacity-100 hover:text-[var(--fest-footer-accent,#FDBF0F)] transition-colors">
                  {t.navDirectory}
                </Link>
              )}
              {showChampionship && (
                <Link href={portalUrls.publicChampionship} className="opacity-80 hover:opacity-100 hover:text-[var(--fest-footer-accent,#FDBF0F)] transition-colors">
                  {t.navChampionship}
                </Link>
              )}
              {showPosters && (
                <Link href={portalUrls.publicPosters} className="opacity-80 hover:opacity-100 hover:text-[var(--fest-footer-accent,#FDBF0F)] transition-colors">
                  {t.navPosters}
                </Link>
              )}
              {showGallery && (
                <Link href={portalUrls.publicGallery} className="opacity-80 hover:opacity-100 hover:text-[var(--fest-footer-accent,#FDBF0F)] transition-colors">
                  {t.navGallery}
                </Link>
              )}
            </nav>
          </div>

          <div className="space-y-3">
            <p
              className="text-[10px] font-bold uppercase tracking-[0.2em]"
              style={{ color: 'var(--fest-footer-accent, var(--fest-accent, #FDBF0F))' }}
            >
              Portals &amp; Connect
            </p>
            <div className="flex flex-col gap-2 text-xs font-medium">
              <SmartParticipantLoginLink href={portalUrls.participantLogin} className="opacity-80 hover:opacity-100 hover:text-[var(--fest-footer-accent,#FDBF0F)] transition-colors">
                {t.participantLogin}
              </SmartParticipantLoginLink>
              <SmartStaffLoginLink
                href={portalUrls.login}
                expectedFestivalSlug={festivalScope.isLegacyRoot ? undefined : festivalScope.slug}
                className="opacity-80 hover:opacity-100 hover:text-[var(--fest-footer-accent,#FDBF0F)] transition-colors"
              >
                Staff &amp; Admin Portal
              </SmartStaffLoginLink>
            </div>
            {activeSocialLinks.length > 0 && (
              <nav aria-label="Social media links" className="flex flex-wrap items-center gap-2 pt-1 text-xs font-medium">
                {activeSocialLinks.map(item => (
                  <a
                    key={item.id}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${festivalName} on ${item.label} in a new tab`}
                    title={item.label}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 opacity-90 transition-colors hover:border-[var(--fest-footer-accent,#FDBF0F)] hover:text-[var(--fest-footer-accent,#FDBF0F)]"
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
          className="mt-6 border-t pt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-[10px] opacity-60"
          style={{ borderColor: 'rgba(var(--fest-secondary-rgb, 186, 25, 18), 0.25)' }}
        >
          <span>© {copyrightYear} {festivalName}. {t.allRightsReserved}</span>
          {localizedTheme.tagline?.trim() && (
            <span className="uppercase tracking-[0.16em] font-semibold">{localizedTheme.tagline.trim()}</span>
          )}
        </div>
      </div>
    </footer>
  );
};
