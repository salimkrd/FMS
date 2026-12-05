import React from 'react';
import Link from 'next/link';
import { FESTIO_BRAND } from '@/lib/brand';

export type FestioLogoVariant = 'horizontal' | 'stacked' | 'icon' | 'mono' | 'reversed';
export type FestioLogoSize = 'sm' | 'md' | 'lg';

interface FestioLogoProps {
  variant?: FestioLogoVariant;
  size?: FestioLogoSize;
  className?: string;
  showProductName?: boolean;
}

const MARK_SIZES: Record<FestioLogoSize, number> = {
  sm: 30,
  md: 36,
  lg: 46,
};

const WORDMARK_CLASSES: Record<FestioLogoSize, string> = {
  sm: 'text-[15px] tracking-[0.11em]',
  md: 'text-[19px] tracking-[0.12em]',
  lg: 'text-[24px] tracking-[0.12em]',
};

const SUBTITLE_CLASSES: Record<FestioLogoSize, string> = {
  sm: 'text-[9.5px] tracking-[0.02em]',
  md: 'text-[10.5px] tracking-[0.02em]',
  lg: 'text-[12.5px] tracking-[0.025em]',
};

const DIVIDER_HEIGHTS: Record<FestioLogoSize, { compact: string; full: string }> = {
  sm: { compact: 'h-4', full: 'h-6' },
  md: { compact: 'h-5', full: 'h-7' },
  lg: { compact: 'h-6', full: 'h-9' },
};

const WORDMARK_FONT_STYLE: React.CSSProperties = {
  fontFamily: "'Montserrat', 'Plus Jakarta Sans', 'DM Sans', sans-serif",
};

function FestioGeometricMark({
  pixelSize,
  tone,
}: {
  pixelSize: number;
  tone: 'color' | 'mono' | 'reversed';
}) {
  const spineFill =
    tone === 'reversed' ? '#FFFFFF' : tone === 'mono' ? 'currentColor' : '#1D4ED8';
  const beamFill =
    tone === 'reversed' ? '#FFFFFF' : tone === 'mono' ? 'currentColor' : '#2563EB';
  const tealFill = tone === 'mono' ? 'currentColor' : '#14B8A6';
  const amberFill = tone === 'mono' ? 'currentColor' : '#F59E0B';

  const beamOpacity = tone === 'mono' ? 0.88 : 1;
  const tealOpacity = tone === 'mono' ? 0.65 : 1;
  const amberOpacity = tone === 'mono' ? 0.42 : 1;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      width={pixelSize}
      height={pixelSize}
      fill="none"
      aria-hidden="true"
      className="shrink-0 transition-transform duration-200 group-hover:scale-[1.03]"
    >
      <path
        d="M6 10.5A4.5 4.5 0 0 1 10.5 6H14A2 2 0 0 1 16 8V37A5 5 0 0 1 6 37Z"
        fill={spineFill}
      />
      <rect
        x="19"
        y="6"
        width="14"
        height="10"
        rx="3"
        fill={beamFill}
        fillOpacity={beamOpacity}
      />
      <rect
        x="36"
        y="6"
        width="6"
        height="10"
        rx="3"
        fill={tealFill}
        fillOpacity={tealOpacity}
      />
      <rect
        x="19"
        y="19"
        width="14"
        height="10"
        rx="3"
        fill={beamFill}
        fillOpacity={beamOpacity}
      />
      <rect
        x="36"
        y="19.5"
        width="6"
        height="9"
        rx="3"
        fill={amberFill}
        fillOpacity={amberOpacity}
      />
    </svg>
  );
}

export function FestioLogo({
  variant = 'horizontal',
  size = 'md',
  className = '',
  showProductName = false,
}: FestioLogoProps) {
  const pixelSize = MARK_SIZES[size];
  const tone: 'color' | 'mono' | 'reversed' =
    variant === 'reversed' ? 'reversed' : variant === 'mono' ? 'mono' : 'color';

  const textColor =
    variant === 'reversed'
      ? 'text-white'
      : variant === 'mono'
      ? 'text-current'
      : 'text-[#0F172A]';

  const subtitleColor =
    variant === 'reversed'
      ? 'text-slate-200'
      : variant === 'mono'
      ? 'text-current opacity-75'
      : 'text-[#475569]';

  const dividerColor =
    variant === 'reversed'
      ? 'bg-white/30'
      : variant === 'mono'
      ? 'bg-current opacity-25'
      : 'bg-[#CBD5E1]';

  if (variant === 'icon') {
    return (
      <span
        className={`group inline-flex items-center justify-center shrink-0 ${className}`}
        role="img"
        aria-label={FESTIO_BRAND.name}
      >
        <FestioGeometricMark pixelSize={pixelSize} tone="color" />
      </span>
    );
  }

  if (variant === 'stacked') {
    return (
      <span className={`group inline-flex flex-col items-center shrink-0 ${className}`}>
        <FestioGeometricMark pixelSize={pixelSize} tone="color" />
        <span
          className={`mt-2 font-bold leading-none whitespace-nowrap ${WORDMARK_CLASSES[size]} ${textColor}`}
          style={WORDMARK_FONT_STYLE}
        >
          {FESTIO_BRAND.name}
        </span>
        {showProductName ? (
          <span
            className={`mt-1.5 font-medium leading-none whitespace-nowrap ${SUBTITLE_CLASSES[size]} ${subtitleColor}`}
            style={WORDMARK_FONT_STYLE}
          >
            {FESTIO_BRAND.productName}
          </span>
        ) : null}
      </span>
    );
  }

  const dividerHeight = showProductName
    ? DIVIDER_HEIGHTS[size].full
    : DIVIDER_HEIGHTS[size].compact;

  return (
    <span className={`group inline-flex items-center gap-2.5 shrink-0 whitespace-nowrap ${className}`}>
      <FestioGeometricMark pixelSize={pixelSize} tone={tone} />
      <span className={`w-px shrink-0 rounded-full ${dividerHeight} ${dividerColor}`} aria-hidden="true" />
      <span className="inline-flex flex-col justify-center">
        <span
          className={`font-bold leading-none whitespace-nowrap ${WORDMARK_CLASSES[size]} ${textColor}`}
          style={WORDMARK_FONT_STYLE}
        >
          {FESTIO_BRAND.name}
        </span>
        {showProductName ? (
          <span
            className={`mt-1 font-medium leading-none whitespace-nowrap ${SUBTITLE_CLASSES[size]} ${subtitleColor}`}
            style={WORDMARK_FONT_STYLE}
          >
            {FESTIO_BRAND.productName}
          </span>
        ) : null}
      </span>
    </span>
  );
}

export interface FestioPlatformBadgeProps {
  prefix?: string;
  tone?: 'light' | 'dark';
  href?: string | null;
  compact?: boolean;
  className?: string;
}

/**
 * Compact platform attribution badge ("Powered by FESTIO") used across
 * internal role workspaces, Theme Builder, and login screens while keeping
 * public festival pages and printed exports cleanly festival-branded.
 */
export function FestioPlatformBadge({
  prefix = 'Powered by',
  tone = 'light',
  href = '/',
  compact = false,
  className = '',
}: FestioPlatformBadgeProps) {
  const pillClasses =
    tone === 'dark'
      ? 'border-white/15 bg-slate-950/65 text-slate-200 hover:border-white/30 hover:bg-slate-900/80'
      : 'border-slate-200/90 bg-white/90 text-slate-600 hover:border-blue-300 hover:text-slate-900 shadow-2xs';

  const prefixClasses = tone === 'dark' ? 'text-slate-300/80' : 'text-slate-500';
  const nameClasses = tone === 'dark' ? 'text-white' : 'text-[#0F172A]';

  const content = (
    <span
      className={`group print:hidden inline-flex items-center gap-1.5 rounded-full border backdrop-blur-sm transition-colors ${
        compact ? 'px-2.5 py-1 text-[10px]' : 'px-3 py-1.5 text-[11px]'
      } ${pillClasses} ${className}`}
      title={`${FESTIO_BRAND.name} — ${FESTIO_BRAND.productName}`}
    >
      <FestioGeometricMark pixelSize={compact ? 14 : 16} tone="color" />
      {prefix ? <span className={`font-medium ${prefixClasses}`}>{prefix}</span> : null}
      <span
        className={`font-bold tracking-[0.11em] uppercase leading-none ${nameClasses}`}
        style={WORDMARK_FONT_STYLE}
      >
        {FESTIO_BRAND.name}
      </span>
    </span>
  );

  if (!href) {
    return content;
  }

  return (
    <Link
      href={href}
      aria-label={`${prefix ? `${prefix} ` : ''}${FESTIO_BRAND.name} — ${FESTIO_BRAND.productName}`}
      className="print:hidden inline-flex rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
    >
      {content}
    </Link>
  );
}
