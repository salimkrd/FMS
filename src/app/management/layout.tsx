import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLegacyRootFestivalEnabled } from '@/lib/firebase/festivalScope';

export const metadata: Metadata = {
  title: 'FESTIO | Fest Management',
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function ManagementLayout({ children }: { children: React.ReactNode }) {
  if (!isLegacyRootFestivalEnabled()) {
    notFound();
  }
  return children;
}
