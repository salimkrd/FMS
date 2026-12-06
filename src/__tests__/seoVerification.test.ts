import { afterEach, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NextRequest } from 'next/server';
import robots from '@/app/robots';
import sitemap from '@/app/sitemap';
import { proxy } from '@/proxy';
import { FESTIO_BRAND } from '@/lib/brand';
import {
  CANONICAL_HOME_URL,
  CANONICAL_ORIGIN,
  SITEMAP_URL,
  buildFestioStructuredData,
  getGoogleAnalyticsId,
  getSearchVerificationMetadata,
} from '@/lib/seo';

const readProjectFile = (relativePath: string) =>
  readFileSync(resolve(process.cwd(), relativePath), 'utf8');

describe('FESTIO Technical SEO & Search Visibility Verification', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe('1. Brand & Root Metadata Configuration', () => {
    it('sets exact requested title, description, tagline, and canonical domain', () => {
      expect(CANONICAL_ORIGIN).toBe('https://www.festio.site');
      expect(CANONICAL_HOME_URL).toBe('https://www.festio.site/');
      expect(FESTIO_BRAND.tagline).toBe('One Platform. Every Festival. Seamlessly Managed.');
      expect(FESTIO_BRAND.metaTitle).toBe(
        'FESTIO | Festival Management Software for Schools & Colleges'
      );
      expect(FESTIO_BRAND.metaDescription).toBe(
        'Discover FESTIO, a modern Festival Management Suite designed to simplify festival operations for schools, colleges, and cultural institutions. Explore its flexible architecture and platform capabilities.'
      );
    });

    it('configures metadataBase, next/font, Twitter card, and icon/OG routes without hardcoding verification tokens', () => {
      const rootLayout = readProjectFile('src/app/layout.tsx');
      expect(rootLayout).toContain('metadataBase: new URL(CANONICAL_ORIGIN)');
      expect(rootLayout).toContain("from 'next/font/google'");
      expect(rootLayout).toContain("card: 'summary_large_image'");
      expect(rootLayout).not.toContain('fonts.googleapis.com/css2');

      const homePage = readProjectFile('src/app/page.tsx');
      expect(homePage).toContain("canonical: '/'");
      expect(homePage).toContain('application/ld+json');

      expect(existsSync(resolve(process.cwd(), 'src/app/opengraph-image.tsx'))).toBe(true);
      expect(existsSync(resolve(process.cwd(), 'src/app/twitter-image.tsx'))).toBe(true);
      expect(existsSync(resolve(process.cwd(), 'src/app/apple-icon.tsx'))).toBe(true);
      expect(existsSync(resolve(process.cwd(), 'src/app/not-found.tsx'))).toBe(true);
    });

    it('reads verification tokens and GA4 ID only from environment variables', () => {
      vi.stubEnv('NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION', '');
      vi.stubEnv('NEXT_PUBLIC_BING_SITE_VERIFICATION', '');
      vi.stubEnv('NEXT_PUBLIC_GA_MEASUREMENT_ID', '');
      expect(getSearchVerificationMetadata()).toBeUndefined();
      expect(getGoogleAnalyticsId()).toBeNull();

      vi.stubEnv('NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION', 'google-token-example');
      vi.stubEnv('NEXT_PUBLIC_BING_SITE_VERIFICATION', 'bing-token-example');
      vi.stubEnv('NEXT_PUBLIC_GA_MEASUREMENT_ID', 'G-TEST123456');
      expect(getSearchVerificationMetadata()).toEqual({
        google: 'google-token-example',
        other: { 'msvalidate.01': 'bing-token-example' },
      });
      expect(getGoogleAnalyticsId()).toBe('G-TEST123456');

      vi.stubEnv('NEXT_PUBLIC_GA_MEASUREMENT_ID', 'invalid-id');
      expect(getGoogleAnalyticsId()).toBeNull();
    });
  });

  describe('2. Sitemap & robots.txt Validation', () => {
    it('generates a clean XML sitemap containing only public indexable canonical URLs', () => {
      const entries = sitemap();
      expect(entries.length).toBeGreaterThanOrEqual(1);
      expect(entries[0]?.url).toBe('https://www.festio.site/');

      for (const entry of entries) {
        expect(entry.url.startsWith('https://www.festio.site')).toBe(true);
        expect(entry.url).not.toMatch(/\/(admin|team|judge|participant|super-admin|login|api|x|management)(\/|$)/);
      }
    });

    it('configures robots.txt with public allow, private disallow rules, and canonical sitemap reference', () => {
      const config = robots();
      expect(config.sitemap).toBe(SITEMAP_URL);
      expect(config.host).toBe(CANONICAL_ORIGIN);

      const rules = Array.isArray(config.rules) ? config.rules[0] : config.rules;
      expect(rules?.allow).toBe('/');
      expect(rules?.disallow).toEqual(
        expect.arrayContaining([
          '/admin/',
          '/team/',
          '/judge/',
          '/participant/',
          '/super-admin/',
          '/x/',
          '/api/',
          '/login',
          '/*/admin/',
          '/*/team/',
          '/*/judge/',
          '/*/participant/',
          '/*/login',
        ])
      );
    });
  });

  describe('3. Structured Data (JSON-LD) Integrity', () => {
    it('outputs Organization, WebSite, and SoftwareApplication without fabricated ratings, pricing, or contact claims', () => {
      const data = buildFestioStructuredData();
      expect(data['@context']).toBe('https://schema.org');
      const types = data['@graph'].map((node) => node['@type']);
      expect(types).toEqual(['Organization', 'WebSite', 'SoftwareApplication']);

      const raw = JSON.stringify(data);
      expect(raw).not.toContain('aggregateRating');
      expect(raw).not.toContain('reviewCount');
      expect(raw).not.toContain('ratingValue');
      expect(raw).not.toContain('PostalAddress');
      expect(raw).not.toContain('telephone');
      expect(raw).not.toContain('priceCurrency');
    });
  });

  describe('4. Canonical Redirects & Noindex Protection', () => {
    it('redirects apex festio.site and http://www.festio.site to https://www.festio.site with 308', async () => {
      const apexReq = new NextRequest('https://festio.site/login?next=1');
      const apexRes = await proxy(apexReq);
      expect(apexRes.status).toBe(308);
      expect(apexRes.headers.get('location')).toBe('https://www.festio.site/login?next=1');

      const httpWwwReq = new NextRequest('http://www.festio.site/');
      const httpWwwRes = await proxy(httpWwwReq);
      expect(httpWwwRes.status).toBe(308);
      expect(httpWwwRes.headers.get('location')).toBe('https://www.festio.site/');

      const canonicalReq = new NextRequest('https://www.festio.site/');
      const canonicalRes = await proxy(canonicalReq);
      expect(canonicalRes.status).toBe(200);
    });

    it('applies noindex directives across all private and authentication-only route segments', () => {
      const noindexFiles = [
        'src/app/login/page.tsx',
        'src/app/super-admin/layout.tsx',
        'src/app/admin/layout.tsx',
        'src/app/team/layout.tsx',
        'src/app/judge/layout.tsx',
        'src/app/participant/layout.tsx',
        'src/app/management/layout.tsx',
        'src/app/x/k9m2v7q4p8b1a5d6/layout.tsx',
        'src/app/[festSlug]/admin/layout.tsx',
        'src/app/[festSlug]/team/layout.tsx',
        'src/app/[festSlug]/judge/layout.tsx',
        'src/app/[festSlug]/participant/layout.tsx',
        'src/app/[festSlug]/login/page.tsx',
        'src/app/not-found.tsx',
      ];

      for (const file of noindexFiles) {
        const content = readProjectFile(file);
        expect(content).toMatch(/NOINDEX_ROBOTS|index:\s*false/);
      }
    });
  });

  describe('5. On-Page SEO & Semantic Hierarchy', () => {
    it('maintains a single H1 heading and covers target keywords naturally without exposing internal schemas or procedures', () => {
      const homeSrc = readProjectFile('src/app/page.tsx');
      const showcaseSrc = readProjectFile('src/components/landing/FestivalInteractiveShowcase.tsx');
      const heroVisualSrc = readProjectFile('src/components/landing/HeroPlatformVisual.tsx');
      const circuitSrc = readProjectFile('src/components/landing/WorkflowCircuitSection.tsx');
      const combinedPublic = [homeSrc, showcaseSrc, heroVisualSrc, circuitSrc].join('\n');

      const h1Matches = homeSrc.match(/<h1\b/g) || [];
      expect(h1Matches).toHaveLength(1);
      expect(combinedPublic).toContain('Festival Management Software');
      expect(combinedPublic).toContain('Festival Management Platform');
      expect(combinedPublic).toContain('Festival Management Suite');
      expect(combinedPublic).toContain('School Festival Management Software');
      expect(combinedPublic).toContain('College Fest Management Software');

      expect(combinedPublic).not.toMatch(
        /firestore|festivalSlugs|markEntries|greenRoomAssignments|Green Room|Code Spinner|Chest #|tabulation|1\.8k Parents/i
      );

      const ldJson = JSON.stringify(buildFestioStructuredData());
      expect(ldJson).not.toMatch(/green room|blind code|mark entry|tabulation/i);
    });
  });
});
