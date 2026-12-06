import type { MetadataRoute } from 'next';
import { CANONICAL_ORIGIN, SITEMAP_URL } from '@/lib/seo';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/admin/',
          '/team/',
          '/judge/',
          '/participant/',
          '/super-admin/',
          '/management/',
          '/x/',
          '/api/',
          '/login',
          '/*/admin/',
          '/*/team/',
          '/*/judge/',
          '/*/participant/',
          '/*/login',
        ],
      },
    ],
    sitemap: SITEMAP_URL,
    host: CANONICAL_ORIGIN,
  };
}
