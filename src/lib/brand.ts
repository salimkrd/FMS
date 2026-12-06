export const FESTIO_BRAND = {
  name: 'FESTIO',
  productName: 'Festival Management Suite',
  tagline: 'One Platform. Every Festival. Seamlessly Managed.',
  eyebrow: 'FESTIO · FESTIVAL MANAGEMENT SUITE',
  metaTitle: 'FESTIO | Festival Management Software for Schools & Colleges',
  metaDescription:
    'Discover FESTIO, a modern Festival Management Suite designed to simplify festival operations for schools, colleges, and cultural institutions. Explore its flexible architecture and platform capabilities.',
  colors: {
    background: '#EEF2FF',
    surface: '#F8FAFF',
    primaryBlue: '#4F46E5',
    royalBlue: '#1D4ED8',
    vividCobalt: '#2563EB',
    deepBlue: '#1E1B4B',
    accentTeal: '#0D9488',
    accentMint: '#14B8A6',
    accentAmber: '#F59E0B',
    accentRose: '#F43F5E',
    accentViolet: '#7C3AED',
    mainText: '#0F172A',
    secondaryText: '#475569',
    border: '#DCE4F7',
  },
  assets: {
    horizontal: '/brand/festio-logo.svg',
    horizontalDark: '/brand/festio-logo-dark.svg',
    horizontalMono: '/brand/festio-logo-mono.svg',
    stacked: '/brand/festio-logo-stacked.svg',
    mark: '/brand/festio-mark.svg',
    markMono: '/brand/festio-mark-mono.svg',
    favicon: '/brand/festio-favicon.svg',
    appIcon: '/brand/festio-app-icon.svg',
  },
} as const;

export const FESTIO_CONTACT_CONFIG = {
  /**
   * Default same-origin API endpoint (or a trusted override) or a third-party form
   * endpoint (Web3Forms / Formspree) via NEXT_PUBLIC_ENQUIRY_ENDPOINT.
   */
  enquiryEndpoint: (process.env.NEXT_PUBLIC_ENQUIRY_ENDPOINT || '/api/enquiry').trim(),
  /**
   * Destination Gmail address for Option 2 (Gmail compose / mailto fallback).
   */
  enquiryEmail: (process.env.NEXT_PUBLIC_ENQUIRY_EMAIL || 'salimkrd01@gmail.com').trim(),
  whatsappUrl: 'https://wa.me/message/SBP4LDCSYFJPA1',
  whatsappContactName: 'Salim Karakkad',
  whatsappLabel: 'WhatsApp Enquiry',
  heading: 'Bring Clarity & Structure to Your Next Festival.',
  description:
    'Tell us about your upcoming school, college, or cultural festival — we will help configure a dedicated FESTIO environment tailored to your institution.',
  guidanceTitle: 'What to include in your enquiry',
  guidanceText:
    'Share your institution or organization name, expected festival dates, approximate scale, and any custom branding or multilingual portal requirements.',
} as const;
