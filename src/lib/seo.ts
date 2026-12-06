import type { Metadata } from 'next';
import { FESTIO_BRAND } from './brand';

/**
 * Preferred canonical production domain for FESTIO.
 */
export const CANONICAL_ORIGIN = 'https://www.festio.site';
export const CANONICAL_HOME_URL = `${CANONICAL_ORIGIN}/`;
export const SITEMAP_URL = `${CANONICAL_ORIGIN}/sitemap.xml`;

export const FESTIO_SEO_KEYWORDS = [
  'Festival Management Software',
  'Fest Management Software',
  'College Fest Management Software',
  'School Festival Management Software',
  'Festival Management Platform',
  'Event Competition Management Software',
  'FESTIO',
  'Festival Management Suite',
] as const;

/**
 * Reusable robots directive for authentication-only, admin, team, judge, and participant routes.
 */
export const NOINDEX_ROBOTS: NonNullable<Metadata['robots']> = {
  index: false,
  follow: false,
  nocache: true,
  googleBot: {
    index: false,
    follow: false,
    noimageindex: true,
  },
};

/**
 * Reusable robots directive for indexable public marketing pages.
 */
export const INDEX_ROBOTS: NonNullable<Metadata['robots']> = {
  index: true,
  follow: true,
  googleBot: {
    index: true,
    follow: true,
    'max-video-preview': -1,
    'max-image-preview': 'large',
    'max-snippet': -1,
  },
};

/**
 * Resolves optional Google Search Console and Bing Webmaster Tools verification tokens
 * from environment variables without inventing placeholder tokens.
 */
export function getSearchVerificationMetadata(): Metadata['verification'] | undefined {
  const google = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim() || '';
  const bing = process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION?.trim() || '';

  if (!google && !bing) {
    return undefined;
  }

  const verification: NonNullable<Metadata['verification']> = {};
  if (google) {
    verification.google = google;
  }
  if (bing) {
    verification.other = {
      'msvalidate.01': bing,
    };
  }
  return verification;
}

/**
 * Resolves a validated Google Analytics 4 Measurement ID (G-XXXXXXXXXX) if configured.
 */
export function getGoogleAnalyticsId(): string | null {
  const raw = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() || '';
  if (!raw) return null;
  return /^G-[A-Z0-9]+$/i.test(raw) ? raw : null;
}

/**
 * Builds verified Schema.org JSON-LD graphs for the public FESTIO marketing page.
 * Only verified product, brand, and platform facts are included.
 */
export function buildFestioStructuredData() {
  const organizationId = `${CANONICAL_ORIGIN}/#organization`;
  const websiteId = `${CANONICAL_ORIGIN}/#website`;
  const softwareId = `${CANONICAL_ORIGIN}/#software`;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': organizationId,
        name: FESTIO_BRAND.name,
        alternateName: `${FESTIO_BRAND.name} — ${FESTIO_BRAND.productName}`,
        url: CANONICAL_HOME_URL,
        logo: {
          '@type': 'ImageObject',
          url: `${CANONICAL_ORIGIN}${FESTIO_BRAND.assets.horizontal}`,
          width: 220,
          height: 56,
        },
        description: FESTIO_BRAND.metaDescription,
      },
      {
        '@type': 'WebSite',
        '@id': websiteId,
        name: `${FESTIO_BRAND.name} — ${FESTIO_BRAND.productName}`,
        url: CANONICAL_HOME_URL,
        description: FESTIO_BRAND.metaDescription,
        inLanguage: 'en',
        publisher: {
          '@id': organizationId,
        },
      },
      {
        '@type': 'SoftwareApplication',
        '@id': softwareId,
        name: `${FESTIO_BRAND.name} — ${FESTIO_BRAND.productName}`,
        alternateName: 'FESTIO Festival Management Software',
        applicationCategory: 'BusinessApplication',
        applicationSubCategory: 'Festival and Event Competition Management Software',
        operatingSystem: 'Web',
        url: CANONICAL_HOME_URL,
        description: FESTIO_BRAND.metaDescription,
        screenshot: `${CANONICAL_ORIGIN}/opengraph-image`,
        publisher: {
          '@id': organizationId,
        },
        audience: {
          '@type': 'Audience',
          audienceType:
            'Schools, colleges, educational institutions, cultural organizations, festival organizers, and event management committees',
        },
        featureList: [
          'Isolated festival environments with dedicated public URLs under a unified platform',
          'Configurable categories, competition formats, and institutional festival settings',
          'Role-based access control across dedicated management and participant portals',
          'Visual public portal customization with brand colors, typography, and layout sections',
          'Responsive mobile-first web architecture for schools, colleges, and cultural organizations',
          'Multilingual public festival portal support in English, Malayalam, and Arabic',
        ],
      },
    ],
  };
}

/**
 * Safely serializes JSON-LD for inline `<script type="application/ld+json">`.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
