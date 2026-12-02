import { redirect } from 'next/navigation';
import { buildUnifiedLoginUrl } from '@/lib/authRoutes';

export const dynamic = 'force-dynamic';

export default async function ScopedTeamLoginRedirect(): Promise<never> {
  redirect(buildUnifiedLoginUrl());
}
