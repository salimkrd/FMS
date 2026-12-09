'use client';

import React from 'react';
import { FestivalLogo } from '@/components/domain/FestivalBrand';
import { WEB_APP_PRINT_PALETTE, type PrintBrandProfile } from '@/domain/printBranding';

interface PrintDocumentHeaderProps {
  brand: PrintBrandProfile;
  kicker: string;
  documentTitle: string;
  metaRight?: React.ReactNode;
  badges?: React.ReactNode;
  compact?: boolean;
}

/** Flat geometric F mark synchronized with the FESTIO web application brand. */
export const PrintWebAppMark: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 48 48"
    width={size}
    height={size}
    fill="none"
    aria-hidden="true"
    className="shrink-0"
  >
    <path
      d="M6 10.5A4.5 4.5 0 0 1 10.5 6H14A2 2 0 0 1 16 8V37A5 5 0 0 1 6 37Z"
      fill={WEB_APP_PRINT_PALETTE.primaryHex}
    />
    <rect x="19" y="6" width="14" height="10" rx="3" fill={WEB_APP_PRINT_PALETTE.accentHex} />
    <rect x="36" y="6" width="6" height="10" rx="3" fill={WEB_APP_PRINT_PALETTE.tealHex} />
    <rect x="19" y="19" width="14" height="10" rx="3" fill={WEB_APP_PRINT_PALETTE.primaryHex} />
    <rect x="36" y="19.5" width="6" height="9" rx="3" fill={WEB_APP_PRINT_PALETTE.amberHex} />
  </svg>
);

/**
 * Web-App-aligned Violet SaaS letterhead card for printable HTML registers, reports, and receipts.
 */
export const PrintDocumentHeader: React.FC<PrintDocumentHeaderProps> = ({
  brand,
  kicker,
  documentTitle,
  metaRight,
  badges,
  compact = false,
}) => (
  <header
    className="overflow-hidden rounded-2xl border shadow-2xs print:shadow-none"
    style={{
      borderColor: brand.borderStrongHex,
      backgroundColor: brand.softTintHex,
    }}
  >
    {/* Segmented top accent bar matching FESTIO platform geometry */}
    <div className="flex h-1.5 w-full">
      <span className="h-full flex-1" style={{ backgroundColor: brand.primaryHex }} />
      <span className="h-full w-24" style={{ backgroundColor: brand.accentHex }} />
      <span className="h-full w-8" style={{ backgroundColor: WEB_APP_PRINT_PALETTE.tealHex }} />
      <span className="h-full w-4" style={{ backgroundColor: WEB_APP_PRINT_PALETTE.amberHex }} />
    </div>

    <div className={compact ? 'px-4 py-3' : 'px-5 py-4'}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5 min-w-0">
          {brand.logoUrl ? (
            <div
              className="shrink-0 rounded-xl border bg-white p-1.5 shadow-2xs print:shadow-none"
              style={{ borderColor: brand.borderStrongHex }}
            >
              <FestivalLogo size={compact ? 34 : 44} />
            </div>
          ) : (
            <div
              className={`shrink-0 ${compact ? 'h-10 w-10 text-sm' : 'h-12 w-12 text-base'} rounded-xl flex items-center justify-center font-black tracking-tight text-white relative overflow-hidden`}
              style={{ backgroundColor: brand.primaryHex }}
              aria-hidden="true"
            >
              <span>{brand.monogram}</span>
              <span
                className="absolute inset-x-0 bottom-0 h-1"
                style={{ backgroundColor: brand.accentHex }}
              />
            </div>
          )}

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="text-[10px] font-extrabold uppercase tracking-[0.18em]"
                style={{ color: brand.primaryHex }}
              >
                {kicker}
              </span>
            </div>
            <h1
              className={`${compact ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl'} font-black uppercase tracking-tight leading-tight truncate`}
              style={{ color: brand.surfaceHex }}
            >
              <span className="festival-name">{brand.festivalName}</span>
            </h1>
            <p className="text-xs font-medium text-slate-600 truncate">
              {brand.institutionName} · <strong style={{ color: brand.surfaceHex }}>{documentTitle}</strong>
            </p>
          </div>
        </div>

        {metaRight && (
          <div
            className="shrink-0 rounded-xl border bg-white px-3.5 py-2 text-left sm:text-right text-[10.5px] font-semibold leading-snug"
            style={{
              borderColor: brand.borderStrongHex,
              color: '#334155',
            }}
          >
            <div
              className="text-[8.5px] font-extrabold uppercase tracking-[0.16em] mb-0.5"
              style={{ color: brand.primaryHex }}
            >
              Verified Official Record
            </div>
            {metaRight}
          </div>
        )}
      </div>

      {badges && (
        <div
          className="mt-3 pt-2.5 border-t flex flex-wrap items-center gap-2 text-[11px] font-semibold"
          style={{ borderTopColor: brand.borderStrongHex }}
        >
          {badges}
        </div>
      )}
    </div>
  </header>
);

interface PrintDocumentFooterProps {
  brand: PrintBrandProfile;
  rightText?: string;
  compact?: boolean;
}

/**
 * Web-App-aligned document footer rendering the FESTIO platform emblem & brand on bottom-left
 * opposite the contextual festival / verification label on bottom-right.
 */
export const PrintDocumentFooter: React.FC<PrintDocumentFooterProps> = ({
  brand,
  rightText = 'Official Festival Print Record',
  compact = false,
}) => (
  <footer
    className={`${compact ? 'px-4 py-2.5' : 'mt-6 pt-3'} border-t relative flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-600`}
    style={{
      borderTopColor: brand.borderHex,
      backgroundColor: compact ? brand.surfaceWashHex : undefined,
    }}
  >
    <span
      className="absolute left-0 -top-[1.5px] h-[2.5px] w-16"
      style={{ backgroundColor: brand.primaryHex }}
      aria-hidden="true"
    />
    <div className="inline-flex items-center gap-2 min-w-0">
      <PrintWebAppMark size={compact ? 14 : 16} />
      <span className="text-slate-500 font-medium">Powered by</span>
      <span
        className="font-extrabold uppercase tracking-[0.12em]"
        style={{ color: brand.surfaceHex }}
      >
        {brand.appBrandName}
      </span>
      <span className="hidden sm:inline font-semibold" style={{ color: brand.primaryHex }}>
        · {brand.appProductName}
      </span>
    </div>
    <span className="font-semibold text-slate-600 tabular-nums">{rightText}</span>
  </footer>
);

function escapeCssStringLiteral(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').slice(0, 120);
}

/**
 * Generates `@page` margin boxes so multi-page HTML printouts display:
 * - Bottom-left: Web App brand (`POWERED BY FESTIO · FESTIVAL MANAGEMENT SUITE`)
 * - Bottom-right: `Page X of Y`
 */
export function buildNamedPrintPageCss(options: {
  pageRuleName: string;
  size: 'A4 landscape' | 'A4 portrait';
  brand: PrintBrandProfile;
  accentColorHex?: string;
}): string {
  const safeBrand = escapeCssStringLiteral(options.brand.footerBrandText.toUpperCase());
  const accent = options.accentColorHex || options.brand.primaryHex;
  return `
@page ${options.pageRuleName} {
  size: ${options.size};
  margin: 10mm 10mm 16mm 10mm;
  @bottom-left {
    content: "${safeBrand}";
    font-size: 7.5pt;
    font-weight: 800;
    letter-spacing: 0.08em;
    color: ${accent};
    border-top: 0.7pt solid ${options.brand.borderHex};
    padding-top: 4pt;
    vertical-align: top;
  }
  @bottom-right {
    content: "Page " counter(page) " of " counter(pages);
    font-size: 7.5pt;
    font-weight: 700;
    color: ${options.brand.surfaceHex};
    border-top: 0.7pt solid ${options.brand.borderHex};
    padding-top: 4pt;
    vertical-align: top;
  }
}`;
}
