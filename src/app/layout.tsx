import type { Metadata, Viewport } from 'next';
import { DM_Sans, Montserrat, Plus_Jakarta_Sans } from 'next/font/google';
import Script from 'next/script';
import './globals.css';
import { RootFestShell } from '@/components/layout/RootFestShell';
import { FestioPwaManager } from '@/components/pwa/FestioPwaManager';
import { FESTIO_BRAND } from '@/lib/brand';
import {
  CANONICAL_HOME_URL,
  CANONICAL_ORIGIN,
  FESTIO_SEO_KEYWORDS,
  getGoogleAnalyticsId,
  getSearchVerificationMetadata,
} from '@/lib/seo';

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-dm-sans',
  display: 'swap',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-plus-jakarta-sans',
  display: 'swap',
});

const montserrat = Montserrat({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-montserrat',
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: FESTIO_BRAND.colors.primaryBlue,
};

const verification = getSearchVerificationMetadata();

export const metadata: Metadata = {
  metadataBase: new URL(CANONICAL_ORIGIN),
  title: FESTIO_BRAND.metaTitle,
  description: FESTIO_BRAND.metaDescription,
  applicationName: FESTIO_BRAND.name,
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: FESTIO_BRAND.name,
  },
  keywords: [...FESTIO_SEO_KEYWORDS],
  authors: [{ name: FESTIO_BRAND.name, url: CANONICAL_HOME_URL }],
  creator: FESTIO_BRAND.name,
  publisher: FESTIO_BRAND.name,
  icons: {
    icon: [
      { url: FESTIO_BRAND.assets.favicon, type: 'image/svg+xml' },
    ],
    shortcut: FESTIO_BRAND.assets.favicon,
    apple: [
      { url: '/apple-icon', sizes: '180x180', type: 'image/png' },
    ],
  },
  openGraph: {
    title: FESTIO_BRAND.metaTitle,
    description: FESTIO_BRAND.metaDescription,
    siteName: FESTIO_BRAND.name,
    type: 'website',
    locale: 'en_IN',
    alternateLocale: ['en_US'],
  },
  twitter: {
    card: 'summary_large_image',
    title: FESTIO_BRAND.metaTitle,
    description: FESTIO_BRAND.metaDescription,
  },
  ...(verification ? { verification } : {}),
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const gaMeasurementId = getGoogleAnalyticsId();

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${dmSans.variable} ${plusJakartaSans.variable} ${montserrat.variable}`}
    >
      <body className="min-h-screen bg-white text-[#111111] font-sans antialiased">
        <RootFestShell>
          {children}
        </RootFestShell>
        <FestioPwaManager />
        {gaMeasurementId ? (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaMeasurementId)}`}
              strategy="afterInteractive"
            />
            <Script id="festio-ga4-init" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config',${JSON.stringify(gaMeasurementId)},{anonymize_ip:true});`}
            </Script>
          </>
        ) : null}
      </body>
    </html>
  );
}
