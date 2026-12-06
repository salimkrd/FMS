import type { MetadataRoute } from 'next';

const SITE_URL = 'https://www.festio.site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/admin/',
        '/team/',
        '/judge/',
        '/participant/',
        '/management/',
        '/super-admin/',
        '/login',
        '/x/',
        '/api/',
      ],
    },
    sitemap: SITE_URL + '/sitemap.xml',
    host: SITE_URL,
  };
}
