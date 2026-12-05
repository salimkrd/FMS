import { notFound } from 'next/navigation';
import '@/app/public/public.css';
import { ElementorThemeBuilder } from '@/components/domain/ElementorThemeBuilder';
import { FestivalService } from '@/services/festivalService';

export const dynamic = 'force-dynamic';

export default async function ScopedAdminThemeBuilderPage({
  params,
}: {
  params: Promise<{ festSlug: string }>;
}) {
  const { festSlug } = await params;
  const festival = await FestivalService.getFestivalBySlug(festSlug);
  if (!festival) {
    notFound();
  }

  return (
    <ElementorThemeBuilder
      mode="fest-admin"
      festivalId={festival.id}
      backHref={`/${encodeURIComponent(festSlug)}/admin`}
    />
  );
}
