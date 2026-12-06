import type { Metadata, Viewport } from "next";
import "./globals.css";
import { RootFestShell } from "@/components/layout/RootFestShell";
import { FESTIO_BRAND } from "@/lib/brand";

export const viewport: Viewport = {
  themeColor: FESTIO_BRAND.colors.primaryBlue,
};

export const metadata: Metadata = {
  metadataBase: new URL('https://www.festio.site'),
  title: FESTIO_BRAND.metaTitle,
  description: FESTIO_BRAND.metaDescription,
  icons: {
    icon: FESTIO_BRAND.assets.favicon,
    shortcut: FESTIO_BRAND.assets.favicon,
    apple: FESTIO_BRAND.assets.appIcon,
  },
  openGraph: {
    title: FESTIO_BRAND.metaTitle,
    description: FESTIO_BRAND.metaDescription,
    siteName: FESTIO_BRAND.name,
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=Plus+Jakarta+Sans:wght@600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-white text-[#111111] font-sans antialiased">
        <RootFestShell>
          {children}
        </RootFestShell>
      </body>
    </html>
  );
}
