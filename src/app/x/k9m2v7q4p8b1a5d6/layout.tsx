import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLegacyRootFestivalEnabled } from '@/lib/firebase/festivalScope';

export const metadata: Metadata = {
  title: 'Staff Portal | FESTIO',
  description: 'Authorized Staff Access Gateway',
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

export default function StaffLoginLayout({ children }: { children: React.ReactNode }) {
  if (!isLegacyRootFestivalEnabled()) {
    notFound();
  }
  return children;
}
