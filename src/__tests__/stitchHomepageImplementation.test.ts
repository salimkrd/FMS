import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const readProjectFile = (relativePath: string) =>
  readFileSync(resolve(process.cwd(), relativePath), 'utf8');

describe('Editorial 2026 Public Homepage Implementation', () => {
  const pageSrc = readProjectFile('src/app/public/page.tsx');
  const cssSrc = readProjectFile('src/app/public/public.css');
  const layoutSrc = readProjectFile('src/components/layout/PublicLayout.tsx');
  const i18nSrc = readProjectFile('src/domain/publicI18n.ts');

  describe('1. Editorial 2026 Styles & Theme Variables', () => {
    it('defines Editorial 2026 paper grain, torn chip/button, and section bands in public.css', () => {
      expect(cssSrc).toContain('.font-brand');
      expect(cssSrc).toContain("var(--fest-body-font, 'Sora'), sans-serif");
      expect(cssSrc).toContain('var(--festival-name-font');
      expect(cssSrc).toContain('.fest-paper-grain');
      expect(cssSrc).toContain('.fest-torn-chip');
      expect(cssSrc).toContain('.fest-torn-btn');
      expect(cssSrc).toContain('.fest-editorial-hero');
      expect(cssSrc).toContain('.fest-editorial-navy');
      expect(cssSrc).toContain('.fest-editorial-crimson');
      expect(cssSrc).toContain('.fest-editorial-umber');
      expect(cssSrc).toContain('.fest-editorial-forest');
      expect(cssSrc).toContain('@media (prefers-reduced-motion: reduce)');
      expect(cssSrc).not.toContain('Cinzel');
      expect(cssSrc).not.toContain('Playfair Display');
      expect(cssSrc).not.toContain('Material Symbols Outlined');
    });

    it('exports EDITORIAL_2026_THEME_PATCH with warm charcoal, terracotta, and gold defaults', () => {
      expect(i18nSrc).toContain('export const EDITORIAL_2026_THEME_PATCH');
      expect(i18nSrc).toContain("primaryColor: '#B93829'");
      expect(i18nSrc).toContain("secondaryColor: '#C63D2F'");
      expect(i18nSrc).toContain("accentColor: '#E6B450'");
      expect(i18nSrc).toContain("surfaceColor: '#1E1B19'");
    });

    it('uses TornEdgeCard and does not use legacy hardcoded AIDA URLs or main_posterxas.png', () => {
      expect(pageSrc).toContain('TornEdgeCard');
      expect(pageSrc).not.toContain('aida-public');
      expect(pageSrc).not.toContain('main_posterxas.png');
    });
  });

  describe('2. Dynamic Firebase Data & House Championship Standings', () => {
    it('consumes useFest hook without static hardcoded house arrays', () => {
      expect(pageSrc).toContain('useFest()');
      expect(pageSrc).toContain('teams');
      expect(pageSrc).toContain('results');
      expect(pageSrc).toContain('categories');
      expect(pageSrc).toContain('competitions');
      expect(pageSrc).not.toContain('const HOUSES = [');
      expect(pageSrc).not.toContain('SAMPLE_PENDING_RESULTS');
    });

    it('dynamically computes leader rank, margin, and handles empty teams', () => {
      expect(pageSrc).toContain('sortedTeams');
      expect(pageSrc).toContain('leaderMargin');
      expect(pageSrc).toContain('Championship Standings Awaiting Tabulation');
    });
  });

  describe('3. Quick Competition Result Finder & Latest Results Filters', () => {
    it('dynamically renders categories and competitions into finder dropdowns', () => {
      expect(pageSrc).toContain('availableFinderEvents');
      expect(pageSrc).toContain('finderCategory');
      expect(pageSrc).toContain('finderEvent');
      expect(pageSrc).toContain('finderInput');
    });

    it('enforces grade-only display and does not expose raw points/scores in individual results', () => {
      expect(pageSrc).toContain("{t.gradeLabel} {matchedRecord.rank.grade || '—'}");
      expect(pageSrc).not.toMatch(/Score:\s*\{matchedRecord/);
      expect(pageSrc).not.toMatch(/pts\s*\|\s*points/i);
    });

    it('filters latest results by activeDivisionTab and displays empty state when none match', () => {
      expect(pageSrc).toContain('activeDivisionTab');
      expect(pageSrc).toContain('filteredLatestResults');
      expect(pageSrc).toContain('{t.noResultsTitle}');
    });
  });

  describe('4. App Router Compatibility, Navigation, & Festival Settings', () => {
    it('includes use client and does not use next/head', () => {
      expect(pageSrc.trim().startsWith("'use client'")).toBe(true);
      expect(pageSrc).not.toContain("from 'next/head'");
    });

    it('wires valid internal application routes via scoped portalUrls', () => {
      expect(pageSrc).toContain('portalUrls.publicDirectory');
      expect(pageSrc).toContain('portalUrls.publicChampionship');
      expect(pageSrc).toContain('portalUrls.publicSchedule');
      expect(pageSrc).toContain('portalUrls.publicCompetition');
    });

    it('retrieves festival title, venue, and dates from Festival Settings', () => {
      expect(pageSrc).toContain('localizedTheme.festivalStartDate');
      expect(pageSrc).toContain('localizedTheme.festivalEndDate');
      expect(pageSrc).toContain('localizedTheme.institutionName');
      expect(pageSrc).toContain('localizedTheme.festivalName');
    });

    it('uses the shared responsive desktop and mobile public navigation shell', () => {
      expect(layoutSrc).toContain('<PublicNavLinks />');
      expect(layoutSrc).toContain('<MobileBottomNav />');
      expect(layoutSrc).toContain('aria-label="Mobile Navigation"');
      expect(layoutSrc).toContain('lg:hidden');
    });
  });

  describe('5. Integrity & State Guards', () => {
    it('supports transparent-overlay header mode above editorial full-bleed hero', () => {
      expect(layoutSrc).toContain("theme.navStyle === 'transparent-overlay'");
      expect(pageSrc).toContain('id="home"');
      expect(pageSrc).toContain('fest-editorial-hero');
    });

    it('does not hardcode a fallback festival date or weekday', () => {
      expect(pageSrc).toContain('formatPublicFestivalDates');
      expect(pageSrc).not.toContain('Nov 24 & 25');
      expect(pageSrc).not.toContain('Tuesday & Wednesday');
    });

    it('does not claim a fabricated 100 percent verification result', () => {
      expect(pageSrc).not.toContain('Verified 100%');
      expect(pageSrc).toContain('t.publishedBadge');
      expect(pageSrc).not.toContain('authenticated judge ratings');
    });

    it('does not return an arbitrary first record for an empty finder submission', () => {
      expect(pageSrc).toContain("if (!query && finderCategory === 'all' && finderEvent === 'all')");
      expect(pageSrc).toContain('finderHasSearched && (finderInput.trim() || finderCategory !==');
    });

    it('distinguishes Firestore loading and error states from true empty states', () => {
      expect(pageSrc).toContain("teamsSyncState === 'loading'");
      expect(pageSrc).toContain("teamsSyncState === 'error'");
      expect(pageSrc).toContain("resultsSyncState === 'loading'");
      expect(pageSrc).toContain("resultsSyncState === 'error'");
    });
  });
});
