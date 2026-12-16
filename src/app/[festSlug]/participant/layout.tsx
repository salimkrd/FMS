import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FestivalService } from '@/services/festivalService';
import { ThemeService } from '@/services/themeService';
import { resolveFestivalScope } from '@/lib/firebase/festivalScope';
import { RESERVED_FESTIVAL_SLUGS } from '@/domain/platformConfig';
import { buildThemeCssVariables } from '@/domain/publicI18n';
import { NOINDEX_ROBOTS } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  robots: NOINDEX_ROBOTS,
};

export default async function ScopedParticipantLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ festSlug: string }>;
}) {
  const { festSlug } = await params;
  if (RESERVED_FESTIVAL_SLUGS.has(festSlug.trim().toLowerCase())) {
    notFound();
  }

  const festival = await FestivalService.getFestivalBySlug(festSlug);
  if (!festival) {
    notFound();
  }

  const initialTheme = await ThemeService.getPublishedTheme(resolveFestivalScope(festival)).catch(() => null);
  const cssVars = buildThemeCssVariables(initialTheme || {});

  return (
    <div
      data-participant-theme-scope={festival.id}
      style={cssVars as React.CSSProperties}
    >
      {children}
    </div>
  );
}
