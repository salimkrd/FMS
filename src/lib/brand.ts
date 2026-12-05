export const FESTIO_BRAND = {
  name: 'FESTIO',
  productName: 'Festival Management Suite',
  tagline: 'One Platform. Every Festival. Seamlessly Managed.',
  eyebrow: 'Festio · Festival Management Suite',
  metaTitle: 'FESTIO | Festival Management Suite',
  metaDescription:
    'FESTIO is a configurable Festival Management Suite built to bring structure, coordination, and clarity to modern festival environments.',
  colors: {
    background: '#F7F9FC',
    surface: '#FFFFFF',
    primaryBlue: '#2563EB',
    deepBlue: '#172554',
    accentTeal: '#14B8A6',
    mainText: '#14213D',
    secondaryText: '#64748B',
    border: '#E2E8F0',
  },
  assets: {
    horizontal: '/brand/festio-logo.svg',
    horizontalDark: '/brand/festio-logo-dark.svg',
    mark: '/brand/festio-mark.svg',
    markMono: '/brand/festio-mark-mono.svg',
  },
} as const;

export const FESTIO_CONTACT_CONFIG = {
  /**
   * Enquiry delivery endpoint is intentionally unset until a real backend
   * handler is configured for the deployment.
   */
  enquiryEndpoint: null as string | null,
  heading: "Let's Shape a Better Festival Experience.",
  description:
    "Discover how FESTIO can provide a structured digital foundation for your institution's festival management requirements.",
  guidanceTitle: 'Preparing your institutional enquiry',
  guidanceText:
    'Include your organization name, expected festival schedule, and whether your institution requires an independently configured client installation.',
} as const;
