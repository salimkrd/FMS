import './public.css';
import { FestProvider } from '@/context/FestContext';
import { ThemeService } from '@/services/themeService';
import { resolveFestivalScope } from '@/lib/firebase/festivalScope';

export const dynamic = 'force-dynamic';

export default async function PublicRouteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const initialTheme = await ThemeService.getPublishedTheme(resolveFestivalScope(null)).catch(() => null);
  return <FestProvider initialTheme={initialTheme}>{children}</FestProvider>;
}
