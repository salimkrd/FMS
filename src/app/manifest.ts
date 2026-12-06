import type { MetadataRoute } from 'next';
import { FESTIO_PWA_MANIFEST_CONFIG } from '@/lib/pwa';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: FESTIO_PWA_MANIFEST_CONFIG.startUrl,
    name: FESTIO_PWA_MANIFEST_CONFIG.name,
    short_name: FESTIO_PWA_MANIFEST_CONFIG.shortName,
    description: FESTIO_PWA_MANIFEST_CONFIG.description,
    start_url: FESTIO_PWA_MANIFEST_CONFIG.startUrl,
    scope: FESTIO_PWA_MANIFEST_CONFIG.scope,
    display: FESTIO_PWA_MANIFEST_CONFIG.display,
    orientation: 'portrait-primary',
    background_color: FESTIO_PWA_MANIFEST_CONFIG.backgroundColor,
    theme_color: FESTIO_PWA_MANIFEST_CONFIG.themeColor,
    categories: ['education', 'productivity', 'utilities'],
    icons: [
      {
        src: FESTIO_PWA_MANIFEST_CONFIG.icons.icon192,
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: FESTIO_PWA_MANIFEST_CONFIG.icons.icon512,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: FESTIO_PWA_MANIFEST_CONFIG.icons.iconMaskable512,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
