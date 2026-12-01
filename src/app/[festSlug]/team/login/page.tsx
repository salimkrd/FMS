import { redirect } from 'next/navigation';

export default async function ScopedTeamLoginRedirect({
  params,
}: {
  params: Promise<{ festSlug: string }>;
}): Promise<never> {
  const { festSlug } = await params;
  redirect(`/${encodeURIComponent(festSlug)}/login`);
}
