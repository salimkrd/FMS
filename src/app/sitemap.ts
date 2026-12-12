import type { MetadataRoute } from 'next';
import { CANONICAL_HOME_URL } from '@/lib/seo';

/**
 * Public XML sitemap for FESTIO.
 * Includes only intended public, indexable pages using absolute canonical URLs.
 * Private operational portals, authentication-only routes, and API endpoints are excluded.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: CANONICAL_HOME_URL,
      lastModified: new Date('2026-12-06T00:00:00.000Z'),
      changeFrequency: 'weekly',
      priority: 1.0,
    },
    {
      url: `${CANONICAL_HOME_URL}try-demo`,
      lastModified: new Date('2026-12-12T00:00:00.000Z'),
      changeFrequency: 'weekly',
      priority: 0.9,
    },
  ];
}
