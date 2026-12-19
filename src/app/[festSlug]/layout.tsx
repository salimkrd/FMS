import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import '@/app/public/public.css';
import { FestProvider } from '@/context/FestContext';
import { FestivalService } from '@/services/festivalService';
import { ThemeService } from '@/services/themeService';
import { resolveFestivalScope } from '@/lib/firebase/festivalScope';
import { RESERVED_FESTIVAL_SLUGS } from '@/domain/platformConfig';

export const dynamic = 'force-dynamic';

/** Deduplicates festival lookups across generateMetadata and ScopedFestivalLayout within one request. */
const getFestivalForLayout = cache(async (festSlug: string) => {
  return FestivalService.getFestivalBySlug(festSlug);
});

const getThemeForLayout = cache(async (festSlug: string) => {
  const festival = await getFestivalForLayout(festSlug);
  if (!festival) return null;
  return ThemeService.getPublishedTheme(resolveFestivalScope(festival)).catch(() => null);
});

function resolveSafeFaviconUrl(raw?: string): string | undefined {
  const clean = typeof raw === 'string' ? raw.trim() : '';
  if (!clean) return undefined;
  try {
    const parsed = new URL(clean);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return clean;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

type LayoutProps = {
  children: React.ReactNode;
  params: Promise<{ festSlug: string }>;
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ festSlug: string }>;
}): Promise<Metadata> {
  const { festSlug } = await params;
  if (RESERVED_FESTIVAL_SLUGS.has(festSlug.trim().toLowerCase())) {
    return { title: 'Festival Portal' };
  }
  const festival = await getFestivalForLayout(festSlug);
  if (!festival) {
    return { title: 'Festival Not Found' };
  }
  const publishedTheme = await getThemeForLayout(festSlug);
  const faviconUrl = resolveSafeFaviconUrl(publishedTheme?.faviconUrl);
  const title = `${festival.name} (${festival.year}) | Festival Portal`;
  const description = `${festival.name} — Official Festival Operations, Results & Live Standings`;
  return {
    title,
    description,
    ...(faviconUrl
      ? {
          icons: {
            icon: [{ url: faviconUrl }],
            shortcut: faviconUrl,
            apple: [{ url: faviconUrl }],
          },
        }
      : {}),
    openGraph: {
      title,
      description,
      url: `/${encodeURIComponent(festSlug)}`,
      type: 'website',
    },
  };
}

export default async function ScopedFestivalLayout({ children, params }: LayoutProps) {
  const { festSlug } = await params;
  if (RESERVED_FESTIVAL_SLUGS.has(festSlug.trim().toLowerCase())) {
    notFound();
  }

  const festival = await getFestivalForLayout(festSlug);
  if (!festival) {
    notFound();
  }

  const initialTheme = await getThemeForLayout(festSlug);

  return (
    <FestProvider initialFestival={festival} initialTheme={initialTheme}>
      {children}
    </FestProvider>
  );
}
