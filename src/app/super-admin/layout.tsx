import type { Metadata } from 'next';
import { NOINDEX_ROBOTS } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Super Admin Console | FESTIO',
  description: 'Restricted platform administration console.',
  robots: NOINDEX_ROBOTS,
};

export default function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
