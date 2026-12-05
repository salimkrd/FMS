export const FESTIO_BRAND = {
  name: 'FESTIO',
  productName: 'Festival Management Suite',
  tagline: 'Plan, Run & Celebrate Any Festival — Effortlessly.',
  eyebrow: 'FESTIO · ALL-IN-ONE FESTIVAL PLATFORM',
  metaTitle: 'FESTIO | Run Any Festival Without the Chaos',
  metaDescription:
    'FESTIO helps schools, colleges, and cultural organizers manage team registrations, green room check-ins, live judge scoring, and instant public results in one joyful workspace.',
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
   * Optional endpoint for Option 1 (e.g. '/api/enquiry') or a third-party form
   * endpoint (Web3Forms / Formspree) via NEXT_PUBLIC_ENQUIRY_ENDPOINT.
   */
  enquiryEndpoint: (process.env.NEXT_PUBLIC_ENQUIRY_ENDPOINT || '').trim() || null,
  /**
   * Destination Gmail address for Option 2 (Gmail compose / mailto fallback).
   */
  enquiryEmail: (process.env.NEXT_PUBLIC_ENQUIRY_EMAIL || 'salimkrd01@gmail.com').trim(),
  whatsappUrl: 'https://wa.me/message/SBP4LDCSYFJPA1',
  whatsappContactName: 'Salim Karakkad',
  whatsappLabel: 'WhatsApp Enquiry',
  heading: 'Bring Calm & Color to Your Next Festival.',
  description:
    'Tell us about your upcoming arts, cultural, or campus festival — we will help you set up your dedicated fest portal in minutes.',
  guidanceTitle: 'What to include for a quick setup',
  guidanceText:
    'Share your institution or committee name, festival dates, approximate number of teams or participants, and whether you need stage check-in and judge scoring.',
} as const;
