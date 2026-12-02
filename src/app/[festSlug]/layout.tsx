import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import '@/app/public/public.css';
import { FestProvider } from '@/context/FestContext';
import { FestivalService } from '@/services/festivalService';
import { ThemeService } from '@/services/themeService';
import { resolveFestivalScope } from '@/lib/firebase/festivalScope';
import { RESERVED_FESTIVAL_SLUGS } from '@/domain/platformConfig';

export const dynamic = 'force-dynamic';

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
  const festival = await FestivalService.getFestivalBySlug(festSlug);
  if (!festival) {
    return { title: 'Festival Not Found' };
  }
  return {
    title: `${festival.name} (${festival.year}) | Festival Portal`,
    description: `${festival.name} — Official Festival Operations, Results & Live Standings`,
  };
}

export default async function ScopedFestivalLayout({ children, params }: LayoutProps) {
  const { festSlug } = await params;
  if (RESERVED_FESTIVAL_SLUGS.has(festSlug.trim().toLowerCase())) {
    notFound();
  }

  const festival = await FestivalService.getFestivalBySlug(festSlug);
  if (!festival) {
    notFound();
  }

  const initialTheme = await ThemeService.getPublishedTheme(resolveFestivalScope(festival)).catch(() => null);

  return (
    <FestProvider initialFestival={festival} initialTheme={initialTheme}>
      {children}
    </FestProvider>
  );
}
