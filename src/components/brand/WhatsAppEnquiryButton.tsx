'use client';

import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { FESTIO_CONTACT_CONFIG } from '@/lib/brand';
import { trackWhatsAppClick } from '@/lib/analytics';
import styles from './WhatsAppEnquiryButton.module.css';

export type WhatsAppEnquiryVariant = 'primary' | 'subtle' | 'dark' | 'inline' | 'floating';

interface WhatsAppEnquiryButtonProps {
  variant?: WhatsAppEnquiryVariant;
  label?: string;
  className?: string;
  showExternalIcon?: boolean;
  trackingLocation?: string;
}

const VARIANT_CLASSES: Record<Exclude<WhatsAppEnquiryVariant, 'floating'>, string> = {
  primary:
    'inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-[#059669] hover:bg-[#047857] text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgba(5,150,105,0.55)] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669] focus-visible:ring-offset-2',
  subtle:
    'inline-flex items-center justify-center gap-2 h-9 px-3.5 rounded-lg border border-[#A7F3D0] bg-white hover:bg-[#D1FAE5] text-xs font-semibold text-[#065F46] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]',
  dark:
    'inline-flex items-center justify-center gap-2 w-full h-10 px-4 rounded-lg border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-xs font-semibold text-emerald-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400',
  inline:
    'inline-flex items-center gap-1.5 text-sm font-semibold text-[#047857] hover:text-[#065F46] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669] rounded-sm',
};

function WhatsAppIcon({ className = 'h-4 w-4 shrink-0' }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M12.03 2C6.51 2 2.02 6.48 2.02 12c0 1.76.46 3.48 1.34 5L2 22l5.15-1.35A9.96 9.96 0 0 0 12.03 22C17.55 22 22 17.52 22 12S17.55 2 12.03 2Zm5.8 14.13c-.24.69-1.42 1.32-1.97 1.4-.5.08-1.15.11-1.85-.11-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.27-5.06-4.47-.15-.2-1.21-1.61-1.21-3.07s.76-2.18 1.03-2.48c.27-.3.59-.37.79-.37h.57c.18 0 .43-.07.67.51.25.6.85 2.07.92 2.22.08.15.13.32.03.52-.1.2-.15.32-.3.5-.15.17-.31.39-.45.52-.15.15-.3.31-.13.61.18.3.78 1.29 1.67 2.09 1.15 1.02 2.12 1.34 2.42 1.49.3.15.48.13.66-.07.18-.2.75-.88.95-1.18.2-.3.4-.25.67-.15.27.1 1.74.82 2.04.97.3.15.5.22.57.35.08.12.08.73-.17 1.42Z" />
    </svg>
  );
}

export function WhatsAppEnquiryButton({
  variant = 'primary',
  label = FESTIO_CONTACT_CONFIG.whatsappLabel,
  className = '',
  showExternalIcon = true,
  trackingLocation,
}: WhatsAppEnquiryButtonProps) {
  const handleClick = () => {
    trackWhatsAppClick(trackingLocation || variant);
  };

  if (variant === 'floating') {
    return (
      <div className={styles.floatingWrap}>
        <span className={styles.floatingHalo} aria-hidden="true" />
        <a
          href={FESTIO_CONTACT_CONFIG.whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleClick}
          aria-label={`${label} — Message ${FESTIO_CONTACT_CONFIG.whatsappContactName} on WhatsApp`}
          className={`${styles.floatingPill} group inline-flex items-center justify-center h-12 min-w-12 px-3.5 rounded-full border border-white/80 text-sm font-semibold text-white hover:scale-[1.04] transition-transform whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669] focus-visible:ring-offset-2 ${className}`.trim()}
        >
          <span className={styles.floatingShimmer} aria-hidden="true" />
          <span className="relative z-10 inline-flex items-center justify-center">
            <WhatsAppIcon className={`${styles.iconBeat} h-5 w-5 shrink-0`} />
            <span
              className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-[#A7F3D0] ring-2 ring-[#059669]"
              aria-hidden="true"
            />
          </span>
          <span className={`${styles.floatingLabel} relative z-10`}>WhatsApp</span>
          {showExternalIcon ? (
            <ArrowUpRight className="relative z-10 ml-1.5 h-3.5 w-3.5 shrink-0 opacity-85" aria-hidden="true" />
          ) : null}
        </a>
      </div>
    );
  }

  return (
    <a
      href={FESTIO_CONTACT_CONFIG.whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={handleClick}
      aria-label={`${label} — Message ${FESTIO_CONTACT_CONFIG.whatsappContactName} on WhatsApp`}
      className={`${VARIANT_CLASSES[variant]} ${className}`.trim()}
    >
      <WhatsAppIcon className={variant === 'subtle' ? 'h-3.5 w-3.5 shrink-0' : 'h-4 w-4 shrink-0'} />
      <span>{label}</span>
      {showExternalIcon ? (
        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-85" aria-hidden="true" />
      ) : null}
    </a>
  );
}
