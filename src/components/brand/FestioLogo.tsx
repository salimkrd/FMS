import React from 'react';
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
  sm: 28,
  md: 34,
  lg: 44,
};

const WORDMARK_CLASSES: Record<FestioLogoSize, string> = {
  sm: 'text-[16px] tracking-[0.12em]',
  md: 'text-[19px] tracking-[0.13em]',
  lg: 'text-[24px] tracking-[0.14em]',
};

function FestioGeometricMark({
  pixelSize,
  tone,
}: {
  pixelSize: number;
  tone: 'color' | 'mono' | 'reversed';
}) {
  const spineFill =
    tone === 'reversed' ? '#FFFFFF' : tone === 'mono' ? 'currentColor' : '#172554';
  const beamFill =
    tone === 'reversed' ? '#60A5FA' : tone === 'mono' ? 'currentColor' : '#2563EB';
  const accentFill =
    tone === 'mono' ? 'currentColor' : '#14B8A6';
  const accentOpacity = tone === 'mono' ? 0.65 : 1;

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
      <rect x="6" y="6" width="10" height="36" rx="2.5" fill={spineFill} />
      <rect x="19.5" y="6" width="13" height="10" rx="2.5" fill={beamFill} />
      <rect
        x="35.5"
        y="6"
        width="6.5"
        height="10"
        rx="2.5"
        fill={accentFill}
        fillOpacity={accentOpacity}
        className="transition-transform duration-200 group-hover:translate-x-[1px]"
      />
      <rect x="19.5" y="20" width="13.5" height="9.5" rx="2.5" fill={beamFill} />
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
      : 'text-[#14213D]';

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
      <span
        className={`group inline-flex flex-col items-center gap-2.5 shrink-0 ${className}`}
      >
        <FestioGeometricMark pixelSize={pixelSize} tone="color" />
        <span
          className={`font-bold leading-none whitespace-nowrap ${WORDMARK_CLASSES[size]} ${textColor}`}
          style={{ fontFamily: "'Plus Jakarta Sans', 'DM Sans', sans-serif" }}
        >
          {FESTIO_BRAND.name}
        </span>
        {showProductName ? (
          <span className="text-[11px] font-medium tracking-[0.08em] text-[#64748B] whitespace-nowrap">
            {FESTIO_BRAND.productName}
          </span>
        ) : null}
      </span>
    );
  }

  return (
    <span
      className={`group inline-flex items-center gap-2.5 shrink-0 whitespace-nowrap ${className}`}
    >
      <FestioGeometricMark pixelSize={pixelSize} tone={tone} />
      <span className="inline-flex flex-col">
        <span
          className={`font-bold leading-none whitespace-nowrap ${WORDMARK_CLASSES[size]} ${textColor}`}
          style={{ fontFamily: "'Plus Jakarta Sans', 'DM Sans', sans-serif" }}
        >
          {FESTIO_BRAND.name}
        </span>
        {showProductName ? (
          <span
            className={`mt-1 text-[11px] font-medium leading-none tracking-[0.04em] whitespace-nowrap ${
              variant === 'reversed' ? 'text-slate-300' : 'text-[#64748B]'
            }`}
          >
            {FESTIO_BRAND.productName}
          </span>
        ) : null}
      </span>
    </span>
  );
}
