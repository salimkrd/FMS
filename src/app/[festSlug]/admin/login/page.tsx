import { redirect } from 'next/navigation';
import { buildFestivalLoginUrl } from '@/lib/authRoutes';

export const dynamic = 'force-dynamic';

export default async function ScopedAdminLoginRedirect({
  params,
  searchParams,
}: {
  params: Promise<{ festSlug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}): Promise<never> {
  const { festSlug } = await params;
  const resolved = await searchParams;
  const flatParams: Record<string, string> = {};
  for (const [key, value] of Object.entries(resolved)) {
    if (typeof value === 'string') flatParams[key] = value;
    else if (Array.isArray(value) && typeof value[0] === 'string') flatParams[key] = value[0];
  }
  redirect(buildFestivalLoginUrl(festSlug, flatParams));
}
