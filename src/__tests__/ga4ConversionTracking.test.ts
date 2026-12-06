import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  resetAnalyticsDedupeState,
  trackContactClick,
  trackConversionEvent,
  trackGenerateLead,
  trackLoginClick,
  trackWhatsAppClick,
} from '@/lib/analytics';

const readProjectFile = (relativePath: string) =>
  readFileSync(resolve(process.cwd(), relativePath), 'utf8');

describe('GA4 Conversion Event Tracking', () => {
  const gtagMock = vi.fn();

  beforeEach(() => {
    resetAnalyticsDedupeState();
    gtagMock.mockReset();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-06T10:30:00.000Z'));

    vi.stubGlobal('window', {
      gtag: gtagMock,
      location: { pathname: '/' },
    });
    vi.stubGlobal('navigator', {
      globalPrivacyControl: false,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  describe('1. Event Dispatch & Non-PII Payloads', () => {
    it('dispatches contact_click, whatsapp_click, login_click, and generate_lead with non-PII params', () => {
      expect(trackContactClick('header_desktop')).toBe(true);
      expect(trackWhatsAppClick('floating')).toBe(true);
      expect(trackLoginClick('hero')).toBe(true);
      expect(trackGenerateLead('contact_enquiry_form', 'lead_1')).toBe(true);

      expect(gtagMock).toHaveBeenCalledTimes(4);
      expect(gtagMock).toHaveBeenNthCalledWith(1, 'event', 'contact_click', {
        event_category: 'navigation',
        cta_location: 'header_desktop',
        page_path: '/',
      });
      expect(gtagMock).toHaveBeenNthCalledWith(2, 'event', 'whatsapp_click', {
        event_category: 'navigation',
        cta_location: 'floating',
        page_path: '/',
      });
      expect(gtagMock).toHaveBeenNthCalledWith(3, 'event', 'login_click', {
        event_category: 'navigation',
        cta_location: 'hero',
        page_path: '/',
      });
      expect(gtagMock).toHaveBeenNthCalledWith(4, 'event', 'generate_lead', {
        event_category: 'lead',
        cta_location: 'contact_enquiry_form',
        page_path: '/',
        method: 'enquiry_endpoint',
      });
    });

    it('sanitizes location tokens and never accepts arbitrary PII fields', () => {
      trackConversionEvent('contact_click', {
        location: 'Hero CTA / Primary!',
      });

      const [, eventName, params] = gtagMock.mock.calls[0] as [
        string,
        string,
        Record<string, unknown>,
      ];
      expect(eventName).toBe('contact_click');
      expect(Object.keys(params)).toEqual(['event_category', 'cta_location', 'page_path']);
      expect(params.cta_location).toBe('hero_cta_primary');
    });
  });

  describe('2. Duplicate Event Prevention', () => {
    it('suppresses rapid duplicate clicks within the burst window and allows genuine subsequent clicks', () => {
      expect(trackLoginClick('header')).toBe(true);
      expect(trackLoginClick('header')).toBe(false);
      expect(gtagMock).toHaveBeenCalledTimes(1);

      // Different location is tracked independently
      expect(trackLoginClick('footer')).toBe(true);
      expect(gtagMock).toHaveBeenCalledTimes(2);

      // After the burst window expires, another genuine click is tracked
      vi.advanceTimersByTime(900);
      expect(trackLoginClick('header')).toBe(true);
      expect(gtagMock).toHaveBeenCalledTimes(3);
    });

    it('prevents duplicate generate_lead dispatches for the same confirmed enquiry key', () => {
      expect(trackGenerateLead('contact_enquiry_form', 'lead_1')).toBe(true);
      expect(trackGenerateLead('contact_enquiry_form', 'lead_1')).toBe(false);
      expect(gtagMock).toHaveBeenCalledTimes(1);

      // A separate confirmed submission with a new dedupe key is tracked
      expect(trackGenerateLead('contact_enquiry_form', 'lead_2')).toBe(true);
      expect(gtagMock).toHaveBeenCalledTimes(2);
    });
  });

  describe('3. Privacy, Consent & Failure Resilience', () => {
    it('respects Global Privacy Control when enabled', () => {
      vi.stubGlobal('navigator', { globalPrivacyControl: true });
      expect(trackContactClick('header_desktop')).toBe(false);
      expect(trackGenerateLead('contact_enquiry_form', 'lead_1')).toBe(false);
      expect(gtagMock).not.toHaveBeenCalled();
    });

    it('fails safely without throwing when gtag is unavailable or throws', () => {
      vi.stubGlobal('window', { location: { pathname: '/' } });
      expect(() => trackWhatsAppClick('floating')).not.toThrow();
      expect(trackWhatsAppClick('floating')).toBe(false);

      vi.stubGlobal('window', {
        gtag: () => {
          throw new Error('Analytics blocked');
        },
        location: { pathname: '/' },
      });
      expect(() => trackLoginClick('hero')).not.toThrow();
      expect(trackLoginClick('hero')).toBe(false);
    });
  });

  describe('4. Codebase Wiring & Non-Duplication Audit', () => {
    it('reuses the single GA4 setup in RootLayout without installing duplicate gtag scripts', () => {
      const rootLayout = readProjectFile('src/app/layout.tsx');
      expect(rootLayout).toContain('googletagmanager.com/gtag/js');
      expect(rootLayout).toContain('anonymize_ip:true');

      const landingPage = readProjectFile('src/app/page.tsx');
      const header = readProjectFile('src/components/landing/LandingHeader.tsx');
      const form = readProjectFile('src/components/landing/ContactEnquiryForm.tsx');
      const waButton = readProjectFile('src/components/brand/WhatsAppEnquiryButton.tsx');

      for (const src of [landingPage, header, form, waButton]) {
        expect(src).not.toContain('googletagmanager.com/gtag/js');
        expect(src).not.toContain('festio-ga4-init');
      }
    });

    it('wires contact_click, login_click, whatsapp_click, and verified-only generate_lead', () => {
      const landingPage = readProjectFile('src/app/page.tsx');
      expect(landingPage).toContain('eventName="login_click"');
      expect(landingPage).toContain('eventName="contact_click"');

      const header = readProjectFile('src/components/landing/LandingHeader.tsx');
      expect(header).toContain("trackContactClick('header_desktop')");
      expect(header).toContain("trackContactClick('header_mobile')");
      expect(header).toContain("trackLoginClick('header')");

      const waButton = readProjectFile('src/components/brand/WhatsAppEnquiryButton.tsx');
      expect(waButton).toContain('trackWhatsAppClick');

      const form = readProjectFile('src/components/landing/ContactEnquiryForm.tsx');
      const endpointTrueIdx = form.indexOf('setEndpointDelivered(true);');
      const trackLeadIdx = form.indexOf('trackGenerateLead(');
      const catchIdx = form.indexOf('} catch {');

      expect(endpointTrueIdx).toBeGreaterThan(-1);
      expect(trackLeadIdx).toBeGreaterThan(endpointTrueIdx);
      expect(trackLeadIdx).toBeLessThan(catchIdx);
      // Ensure Gmail/mailto fallback never calls trackGenerateLead
      const afterCatch = form.slice(catchIdx);
      expect(afterCatch).not.toContain('trackGenerateLead');
    });
  });
});
