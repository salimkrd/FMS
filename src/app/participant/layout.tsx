import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FestProvider } from '@/context/FestContext';
import { ThemeService } from '@/services/themeService';
import { isLegacyRootFestivalEnabled, resolveFestivalScope } from '@/lib/firebase/festivalScope';
import { buildThemeCssVariables } from '@/domain/publicI18n';
import { NOINDEX_ROBOTS } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Participant Portal | FESTIO',
  robots: NOINDEX_ROBOTS,
};

export default async function LegacyParticipantLayout({ children }: { children: React.ReactNode }) {
  if (!isLegacyRootFestivalEnabled()) {
    notFound();
  }

  const initialTheme = await ThemeService.getPublishedTheme(resolveFestivalScope(null)).catch(() => null);
  const cssVars = buildThemeCssVariables(initialTheme || {});

  return (
    <FestProvider initialTheme={initialTheme}>
      <div
        data-participant-theme-scope="legacy"
        style={cssVars as React.CSSProperties}
      >
        {children}
      </div>
    </FestProvider>
  );
}
