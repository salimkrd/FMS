import { redirect } from 'next/navigation';

export default async function RetiredScopedAdminThemeBuilderPage({
  params,
}: {
  params: Promise<{ festSlug: string }>;
}): Promise<never> {
  const { festSlug } = await params;
  redirect(`/${encodeURIComponent(festSlug)}/admin`);
}
