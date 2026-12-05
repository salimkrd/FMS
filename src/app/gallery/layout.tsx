import '@/app/public/public.css';
import { notFound } from 'next/navigation';
import { FestProvider } from '@/context/FestContext';
import { ThemeService } from '@/services/themeService';
import { isLegacyRootFestivalEnabled, resolveFestivalScope } from '@/lib/firebase/festivalScope';

export const dynamic = 'force-dynamic';

export default async function PublicGalleryLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!isLegacyRootFestivalEnabled()) {
    notFound();
  }
  const initialTheme = await ThemeService.getPublishedTheme(resolveFestivalScope(null)).catch(() => null);
  return <FestProvider initialTheme={initialTheme}>{children}</FestProvider>;
}
