import { redirect } from 'next/navigation';
import { buildUnifiedLoginUrl } from '@/lib/authRoutes';

export const dynamic = 'force-dynamic';

export default async function ScopedAdminLoginRedirect(): Promise<never> {
  redirect(buildUnifiedLoginUrl());
}
