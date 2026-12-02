import '@/app/public/public.css';
import { ElementorThemeBuilder } from '@/components/domain/ElementorThemeBuilder';

export const dynamic = 'force-dynamic';

export default async function SuperAdminFestivalThemeBuilderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ElementorThemeBuilder festivalId={id} />;
}
