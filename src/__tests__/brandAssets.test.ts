import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { FESTIO_BRAND, FESTIO_CONTACT_CONFIG } from '@/lib/brand';
import {
  buildEnquiryMailtoUrl,
  buildEnquirySubject,
  buildGmailComposeUrl,
} from '@/lib/landingEnquiry';

const readProjectFile = (relativePath: string) =>
  readFileSync(resolve(process.cwd(), relativePath), 'utf8');

describe('FESTIO Brand SVG Assets and Logo Component', () => {
  const brandFiles = [
    'public/brand/festio-logo.svg',
    'public/brand/festio-logo-dark.svg',
    'public/brand/festio-logo-mono.svg',
    'public/brand/festio-logo-stacked.svg',
    'public/brand/festio-mark.svg',
    'public/brand/festio-mark-mono.svg',
    'public/brand/festio-favicon.svg',
    'public/brand/festio-app-icon.svg',
    'src/app/icon.svg',
  ];

  it('registers all public/brand assets in FESTIO_BRAND.assets and verifies files exist', () => {
    for (const assetPath of Object.values(FESTIO_BRAND.assets)) {
      const normalized = assetPath.startsWith('/') ? `public${assetPath}` : assetPath;
      expect(existsSync(resolve(process.cwd(), normalized))).toBe(true);
    }

    for (const file of brandFiles) {
      expect(existsSync(resolve(process.cwd(), file))).toBe(true);
    }
  });

  it('keeps all brand SVGs flat, clean, and free of gradients or shadow filters', () => {
    for (const file of brandFiles) {
      const svg = readProjectFile(file);
      expect(svg).toContain('<svg');
      expect(svg).toContain('viewBox=');
      expect(svg).not.toContain('<linearGradient');
      expect(svg).not.toContain('<radialGradient');
      expect(svg).not.toContain('<filter');
      expect(svg).not.toContain('feDropShadow');
    }
  });

  it('preserves the geometric F symbol, FESTIO wordmark, subtitle, and brand palette', () => {
    const horizontal = readProjectFile('public/brand/festio-logo.svg');
    expect(horizontal).toContain('#1D4ED8');
    expect(horizontal).toContain('#2563EB');
    expect(horizontal).toContain('#14B8A6');
    expect(horizontal).toContain('Festival Management Suite');

    const stacked = readProjectFile('public/brand/festio-logo-stacked.svg');
    expect(stacked).toContain('#1D4ED8');
    expect(stacked).toContain('#14B8A6');
    expect(stacked).toContain('Festival Management Suite');

    const reversed = readProjectFile('public/brand/festio-logo-dark.svg');
    expect(reversed).toContain('#FFFFFF');
    expect(reversed).toContain('#14B8A6');
    expect(reversed).toContain('Festival Management Suite');

    const mono = readProjectFile('public/brand/festio-logo-mono.svg');
    expect(mono).toContain('#0F172A');
    expect(mono).toContain('Festival Management Suite');
  });

  it('keeps FestioLogo component synchronized with flat geometric mark and Montserrat typography', () => {
    const component = readProjectFile('src/components/brand/FestioLogo.tsx');
    expect(component).toContain("'horizontal' | 'stacked' | 'icon' | 'mono' | 'reversed'");
    expect(component).toContain('FESTIO_BRAND.name');
    expect(component).toContain('FESTIO_BRAND.productName');
    expect(component).toContain('Montserrat');
    expect(component).not.toContain('linearGradient');
  });

  it('wires the WhatsApp enquiry link on both the landing page and login page', () => {
    expect(FESTIO_CONTACT_CONFIG.whatsappUrl).toBe('https://wa.me/message/SBP4LDCSYFJPA1');

    const waButton = readProjectFile('src/components/brand/WhatsAppEnquiryButton.tsx');
    expect(waButton).toContain('FESTIO_CONTACT_CONFIG.whatsappUrl');
    expect(waButton).toContain('target="_blank"');
    expect(waButton).toContain('rel="noopener noreferrer"');

    const landingPage = readProjectFile('src/app/page.tsx');
    expect(landingPage).toContain('WhatsAppEnquiryButton');

    const enquiryForm = readProjectFile('src/components/landing/ContactEnquiryForm.tsx');
    expect(enquiryForm).toContain('WhatsAppEnquiryButton');

    const loginForm = readProjectFile('src/components/auth/PlatformLoginForm.tsx');
    expect(loginForm).toContain('WhatsAppEnquiryButton');
  });

  it('builds valid Gmail compose and mailto URLs for Option 2 enquiries', () => {
    expect(FESTIO_CONTACT_CONFIG.enquiryEmail).toBe('salimkrd01@gmail.com');
    const sample = {
      name: 'Amina Rahman',
      institution: 'Crescent Arts College',
      email: 'amina@crescent.edu',
      phone: '+91 98765 43210',
      message: 'Need a festival portal for 12 teams.',
    };

    expect(buildEnquirySubject(sample)).toBe('FESTIO Enquiry — Crescent Arts College');

    const gmail = buildGmailComposeUrl(sample, 'festio@gmail.com');
    expect(gmail).toContain('https://mail.google.com/mail/?');
    expect(gmail).toContain('to=festio%40gmail.com');
    expect(gmail).toContain('FESTIO+Enquiry');

    const mailto = buildEnquiryMailtoUrl(sample, 'festio@gmail.com');
    expect(mailto.startsWith('mailto:festio%40gmail.com?subject=')).toBe(true);
    expect(mailto).toContain('Crescent%20Arts%20College');
  });

  it('wires FestioPlatformBadge across screen-only workspaces and login pages while keeping public pages and printables white-label', () => {
    const logoComponent = readProjectFile('src/components/brand/FestioLogo.tsx');
    expect(logoComponent).toContain('export function FestioPlatformBadge');
    expect(logoComponent).toContain('print:hidden');

    const brandedScreenFiles = [
      'src/components/layout/AdminLayout.tsx',
      'src/components/layout/TeamLayout.tsx',
      'src/components/layout/JudgeLayout.tsx',
      'src/components/domain/ElementorThemeBuilder.tsx',
      'src/app/participant/page.tsx',
      'src/components/auth/FestivalThemedLoginPage.tsx',
      'src/app/judge/login/page.tsx',
      'src/app/participant/login/page.tsx',
      'src/app/x/k9m2v7q4p8b1a5d6/page.tsx',
      'src/app/team/activate/page.tsx',
    ];

    for (const file of brandedScreenFiles) {
      expect(readProjectFile(file)).toContain('FestioPlatformBadge');
    }

    const whiteLabelOrPrintFiles = [
      'src/components/layout/PublicFooter.tsx',
      'src/components/layout/PublicLayout.tsx',
      'src/components/domain/IdCardBadge.tsx',
      'src/components/domain/GreenRoomCodeSlip.tsx',
    ];

    for (const file of whiteLabelOrPrintFiles) {
      const content = readProjectFile(file);
      expect(content).not.toContain('FestioPlatformBadge');
      expect(content).not.toContain('FESTIO_BRAND');
    }
  });

  it('applies the FESTIO indigo/teal design system across Admin, Team, Participant, and Judge portals + Judge Login', () => {
    const globalsCss = readProjectFile('src/app/globals.css');
    expect(globalsCss).toContain('.festio-workspace-canvas');
    expect(globalsCss).toContain('#4F46E5');
    expect(globalsCss).toContain('#DCE4F7');

    const adminLayout = readProjectFile('src/components/layout/AdminLayout.tsx');
    const teamLayout = readProjectFile('src/components/layout/TeamLayout.tsx');
    const judgeLayout = readProjectFile('src/components/layout/JudgeLayout.tsx');
    const participantPortal = readProjectFile('src/app/participant/page.tsx');
    const judgeLogin = readProjectFile('src/app/judge/login/page.tsx');

    expect(adminLayout).toContain('festio-workspace-canvas');
    expect(teamLayout).toContain('festio-workspace-canvas');
    expect(judgeLayout).toContain('festio-workspace-canvas');
    expect(participantPortal).toContain('festio-workspace-canvas');
    expect(judgeLogin).toContain('FestioLogo');
    expect(judgeLogin).toContain('styles.heroCanvas');
  });
});
