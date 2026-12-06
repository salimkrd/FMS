import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLegacyRootFestivalEnabled } from '@/lib/firebase/festivalScope';
import { NOINDEX_ROBOTS } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Participant Portal | FESTIO',
  robots: NOINDEX_ROBOTS,
};

export default function LegacyParticipantLayout({ children }: { children: React.ReactNode }) {
  if (!isLegacyRootFestivalEnabled()) {
    notFound();
  }
  return children;
}
