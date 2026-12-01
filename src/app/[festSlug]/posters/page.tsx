import { redirect } from 'next/navigation';

export default async function ScopedPostersRedirect({
  params,
}: {
  params: Promise<{ festSlug: string }>;
}): Promise<never> {
  const { festSlug } = await params;
  redirect(`/${encodeURIComponent(festSlug)}/directory`);
}
