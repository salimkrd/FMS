import type { jsPDF } from 'jspdf';
import type { PublicThemeSettings } from '@/types/fest';
import { isValidHexColor } from '@/domain/platformConfig';
import { DEFAULT_FESTIVAL_NAME_FONT } from '@/domain/festivalFonts';
import { FESTIO_BRAND } from '@/lib/brand';

export type RgbTuple = [number, number, number];

export const WEB_APP_PRINT_PALETTE = {
  primaryHex: FESTIO_BRAND.colors.primaryBlue, // #4F46E5
  secondaryHex: '#6D28D9', // Deep Violet
  accentHex: FESTIO_BRAND.colors.accentViolet, // #7C3AED
  tealHex: FESTIO_BRAND.colors.accentMint, // #14B8A6
  amberHex: FESTIO_BRAND.colors.accentAmber, // #F59E0B
  surfaceHex: FESTIO_BRAND.colors.deepBlue, // #1E1B4B
  softTintHex: FESTIO_BRAND.colors.background, // #EEF2FF
  surfaceWashHex: FESTIO_BRAND.colors.surface, // #F8FAFF
  borderHex: FESTIO_BRAND.colors.border, // #DCE4F7
  borderStrongHex: '#C7D2FE',
} as const;

export interface PrintBrandProfile {
  festivalName: string;
  institutionName: string;
  tagline: string;
  year: string;
  logoUrl: string;
  festivalNameFont: string;
  monogram: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  surfaceHex: string;
  softTintHex: string;
  surfaceWashHex: string;
  borderHex: string;
  borderStrongHex: string;
  primaryRgb: RgbTuple;
  secondaryRgb: RgbTuple;
  accentRgb: RgbTuple;
  surfaceRgb: RgbTuple;
  softTintRgb: RgbTuple;
  surfaceWashRgb: RgbTuple;
  borderRgb: RgbTuple;
  borderStrongRgb: RgbTuple;
  appBrandName: string;
  appProductName: string;
  footerBrandText: string;
  festivalLabelText: string;
}

export function normalizeHex6(hex: string | undefined, fallback: string): string {
  const raw = typeof hex === 'string' && isValidHexColor(hex) ? hex.trim() : fallback;
  let clean = raw.slice(1);
  if (clean.length === 3) {
    clean = clean
      .split('')
      .map(c => c + c)
      .join('');
  }
  return `#${clean.toUpperCase()}`;
}

export function hexToRgbTuple(hex: string | undefined, fallback: RgbTuple): RgbTuple {
  if (!hex || !isValidHexColor(hex)) return fallback;
  let clean = hex.trim().slice(1);
  if (clean.length === 3) {
    clean = clean
      .split('')
      .map(c => c + c)
      .join('');
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some(n => Number.isNaN(n))) return fallback;
  return [r, g, b];
}

export function mixHex(hexA: string, hexB: string, ratioA: number): string {
  const a = hexToRgbTuple(hexA, [79, 70, 229]);
  const b = hexToRgbTuple(hexB, [255, 255, 255]);
  const w = Math.min(1, Math.max(0, ratioA));
  const mix = (c1: number, c2: number) => Math.round(c1 * w + c2 * (1 - w));
  const toHex = (v: number) => v.toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(mix(a[0], b[0]))}${toHex(mix(a[1], b[1]))}${toHex(mix(a[2], b[2]))}`;
}

export function getContrastTextHex(bgHex: string, darkText = '#1E1B4B', lightText = '#FFFFFF'): string {
  const [r, g, b] = hexToRgbTuple(bgHex, [79, 70, 229]);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? darkText : lightText;
}

function buildMonogram(festivalName: string): string {
  const words = festivalName
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return 'FS';
}

export function resolvePrintBrand(
  theme?: Partial<PublicThemeSettings> | null,
  fallbackFestivalName?: string,
  fallbackInstitutionName?: string,
  options?: { colorMode?: 'webapp' | 'festival' }
): PrintBrandProfile {
  const festivalName = theme?.festivalName?.trim() || fallbackFestivalName?.trim() || 'Festival';
  const institutionName =
    theme?.institutionName?.trim() || fallbackInstitutionName?.trim() || 'Official Festival Administration';
  const tagline = theme?.tagline?.trim() || '';
  const year = theme?.year?.trim() || '';

  const useFestivalColors = options?.colorMode === 'festival';
  const primaryHex = useFestivalColors
    ? normalizeHex6(theme?.primaryColor, WEB_APP_PRINT_PALETTE.primaryHex)
    : WEB_APP_PRINT_PALETTE.primaryHex;
  const secondaryHex = useFestivalColors
    ? normalizeHex6(theme?.secondaryColor, WEB_APP_PRINT_PALETTE.secondaryHex)
    : WEB_APP_PRINT_PALETTE.secondaryHex;
  const accentHex = useFestivalColors
    ? normalizeHex6(theme?.accentColor, WEB_APP_PRINT_PALETTE.accentHex)
    : WEB_APP_PRINT_PALETTE.accentHex;
  const surfaceHex = useFestivalColors
    ? normalizeHex6(theme?.surfaceColor, WEB_APP_PRINT_PALETTE.surfaceHex)
    : WEB_APP_PRINT_PALETTE.surfaceHex;

  const softTintHex = useFestivalColors ? mixHex(primaryHex, '#FFFFFF', 0.08) : WEB_APP_PRINT_PALETTE.softTintHex;
  const surfaceWashHex = useFestivalColors ? mixHex(primaryHex, '#FFFFFF', 0.035) : WEB_APP_PRINT_PALETTE.surfaceWashHex;
  const borderHex = useFestivalColors ? mixHex(primaryHex, '#CBD5E1', 0.2) : WEB_APP_PRINT_PALETTE.borderHex;
  const borderStrongHex = useFestivalColors ? mixHex(primaryHex, '#FFFFFF', 0.3) : WEB_APP_PRINT_PALETTE.borderStrongHex;

  const primaryRgb = hexToRgbTuple(primaryHex, [79, 70, 229]);
  const secondaryRgb = hexToRgbTuple(secondaryHex, [109, 40, 217]);
  const accentRgb = hexToRgbTuple(accentHex, [124, 58, 237]);
  const surfaceRgb = hexToRgbTuple(surfaceHex, [30, 27, 75]);
  const softTintRgb = hexToRgbTuple(softTintHex, [238, 242, 255]);
  const surfaceWashRgb = hexToRgbTuple(surfaceWashHex, [248, 250, 255]);
  const borderRgb = hexToRgbTuple(borderHex, [220, 228, 247]);
  const borderStrongRgb = hexToRgbTuple(borderStrongHex, [199, 210, 254]);

  const festivalLabelText =
    year && !festivalName.includes(year) ? `${festivalName} · ${year}` : festivalName;

  return {
    festivalName,
    institutionName,
    tagline,
    year,
    logoUrl: theme?.logoUrl?.trim() || '',
    festivalNameFont: theme?.festivalNameFont || DEFAULT_FESTIVAL_NAME_FONT,
    monogram: buildMonogram(festivalName),
    primaryHex,
    secondaryHex,
    accentHex,
    surfaceHex,
    softTintHex,
    surfaceWashHex,
    borderHex,
    borderStrongHex,
    primaryRgb,
    secondaryRgb,
    accentRgb,
    surfaceRgb,
    softTintRgb,
    surfaceWashRgb,
    borderRgb,
    borderStrongRgb,
    appBrandName: FESTIO_BRAND.name,
    appProductName: FESTIO_BRAND.productName,
    footerBrandText: `Powered by ${FESTIO_BRAND.name} · ${FESTIO_BRAND.productName}`,
    festivalLabelText,
  };
}

/** Draws the compact geometric FESTIO F-mark in jsPDF vector primitives. */
function drawPdfFestioMark(doc: jsPDF, x: number, y: number, size: number): void {
  const s = size / 48;
  // Spine
  doc.setFillColor(79, 70, 229);
  doc.roundedRect(x + 6 * s, y + 6 * s, 10 * s, 36 * s, 3 * s, 3 * s, 'F');
  // Upper bar + teal cap
  doc.setFillColor(124, 58, 237);
  doc.roundedRect(x + 19 * s, y + 6 * s, 14 * s, 10 * s, 2.5 * s, 2.5 * s, 'F');
  doc.setFillColor(20, 184, 166);
  doc.roundedRect(x + 36 * s, y + 6 * s, 6 * s, 10 * s, 2.5 * s, 2.5 * s, 'F');
  // Middle bar + amber cap
  doc.setFillColor(79, 70, 229);
  doc.roundedRect(x + 19 * s, y + 19 * s, 14 * s, 10 * s, 2.5 * s, 2.5 * s, 'F');
  doc.setFillColor(245, 158, 11);
  doc.roundedRect(x + 36 * s, y + 19.5 * s, 6 * s, 9 * s, 2.5 * s, 2.5 * s, 'F');
}

/** Draws the compact geometric FESTIO F-mark on high-DPI HTML5 Canvas. */
function drawCanvasFestioMark(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  const s = size / 48;
  ctx.fillStyle = '#4F46E5';
  ctx.fillRect(x + 6 * s, y + 6 * s, 10 * s, 36 * s);
  ctx.fillStyle = '#7C3AED';
  ctx.fillRect(x + 19 * s, y + 6 * s, 14 * s, 10 * s);
  ctx.fillStyle = '#14B8A6';
  ctx.fillRect(x + 36 * s, y + 6 * s, 6 * s, 10 * s);
  ctx.fillStyle = '#4F46E5';
  ctx.fillRect(x + 19 * s, y + 19 * s, 14 * s, 10 * s);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(x + 36 * s, y + 19.5 * s, 6 * s, 9 * s);
}

/**
 * Draws the FESTIO Web-App-aligned Violet SaaS card masthead for all jsPDF documents.
 */
export function drawPdfFestivalBanner(
  doc: jsPDF,
  brand: PrintBrandProfile,
  options: {
    pageWidth: number;
    margin: number;
    subtitle: string;
    extraLine?: string;
    generatedLabel: string;
    kicker?: string;
    bannerHeight?: number;
  }
): void {
  const height = options.bannerHeight ?? (options.extraLine ? 68 : 62);
  const { pageWidth, margin } = options;
  const usableWidth = pageWidth - margin * 2;
  const cardTop = 10;
  const cardHeight = height - cardTop - 2;

  // Rounded violet-tinted web-app header container
  doc.setFillColor(...brand.softTintRgb);
  doc.setDrawColor(...brand.borderStrongRgb);
  doc.setLineWidth(0.75);
  doc.roundedRect(margin, cardTop, usableWidth, cardHeight, 6, 6, 'FD');

  // Top segmented web-app accent bar across card top (Indigo -> Violet + Teal & Amber caps)
  doc.setFillColor(...brand.primaryRgb);
  doc.rect(margin + 6, cardTop, usableWidth - 78, 3, 'F');
  doc.setFillColor(...brand.accentRgb);
  doc.rect(margin + usableWidth - 72, cardTop, 46, 3, 'F');
  doc.setFillColor(20, 184, 166);
  doc.rect(margin + usableWidth - 26, cardTop, 12, 3, 'F');
  doc.setFillColor(245, 158, 11);
  doc.rect(margin + usableWidth - 14, cardTop, 8, 3, 'F');

  // Rounded monogram emblem tile on left
  const crestX = margin + 11;
  const crestY = cardTop + 10;
  const crestSize = 30;
  doc.setFillColor(...brand.primaryRgb);
  doc.roundedRect(crestX, crestY, crestSize, crestSize, 5, 5, 'F');
  doc.setFillColor(...brand.accentRgb);
  doc.rect(crestX, crestY + crestSize - 4, crestSize, 4, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text(brand.monogram, crestX + crestSize / 2, crestY + 18.5, { align: 'center' });

  // Typography stack matching AdminLayout / dashboard headings
  const textStartX = crestX + crestSize + 11;
  const stampBoxW = 148;
  const titleMaxW = usableWidth - 22 - crestSize - stampBoxW - 18;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(...brand.primaryRgb);
  doc.text((options.kicker || brand.institutionName).toUpperCase(), textStartX, cardTop + 14, {
    maxWidth: titleMaxW,
  });

  const title = brand.festivalName.toUpperCase();
  doc.setFont('helvetica', 'bold');
  let titleSize = 14;
  doc.setFontSize(titleSize);
  while (doc.getTextWidth(title) > titleMaxW && titleSize > 9) {
    titleSize -= 0.5;
    doc.setFontSize(titleSize);
  }
  doc.setTextColor(...brand.surfaceRgb);
  doc.text(title, textStartX, cardTop + 28);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(71, 85, 105);
  const subLines = (doc.splitTextToSize(options.subtitle, titleMaxW) as string[]).slice(0, 1);
  doc.text(subLines, textStartX, cardTop + 39);

  if (options.extraLine) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(...brand.secondaryRgb);
    const extraLines = (doc.splitTextToSize(options.extraLine, titleMaxW) as string[]).slice(0, 1);
    doc.text(extraLines, textStartX, cardTop + 49);
  }

  // Right-aligned crisp white pill card inside the header
  const stampX = margin + usableWidth - stampBoxW - 10;
  const stampY = cardTop + 10;
  const stampH = 31;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...brand.borderStrongRgb);
  doc.setLineWidth(0.6);
  doc.roundedRect(stampX, stampY, stampBoxW, stampH, 4, 4, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6);
  doc.setTextColor(...brand.primaryRgb);
  doc.text('VERIFIED OFFICIAL RECORD', stampX + stampBoxW / 2, stampY + 11, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.4);
  doc.setTextColor(...brand.surfaceRgb);
  doc.text(options.generatedLabel, stampX + stampBoxW / 2, stampY + 23, { align: 'center' });
}

/**
 * Draws the standardized two-corner Web App footer:
 * - Bottom-left: FESTIO F-mark + Powered by FESTIO · Festival Management Suite
 * - Bottom-right: Bold Page X of Y
 */
export function drawPdfFestivalFooter(
  doc: jsPDF,
  brand: PrintBrandProfile,
  options: {
    page: number;
    totalPages: number;
    margin: number;
    pageWidth: number;
    pageHeight: number;
    contextLabel?: string;
  }
): void {
  const { page, totalPages, margin, pageWidth, pageHeight, contextLabel } = options;
  const lineY = pageHeight - 26;
  const textY = pageHeight - 12;

  doc.setDrawColor(...brand.borderRgb);
  doc.setLineWidth(0.65);
  doc.line(margin, lineY, pageWidth - margin, lineY);
  doc.setDrawColor(...brand.primaryRgb);
  doc.setLineWidth(1.2);
  doc.line(margin, lineY, margin + 36, lineY);

  // Geometric FESTIO F-mark + Web App Brand on bottom-left
  drawPdfFestioMark(doc, margin, textY - 8.5, 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(100, 116, 139);
  const prefixText = 'Powered by ';
  doc.text(prefixText, margin + 14, textY);
  const prefixW = doc.getTextWidth(prefixText);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(...brand.surfaceRgb);
  doc.text(brand.appBrandName, margin + 14 + prefixW, textY);
  const nameW = doc.getTextWidth(brand.appBrandName);

  const suffixParts = [brand.appProductName, contextLabel?.trim()].filter(Boolean);
  if (suffixParts.length > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.6);
    doc.setTextColor(...brand.primaryRgb);
    const maxW = Math.max(80, pageWidth - margin * 2 - 14 - prefixW - nameW - 88);
    const trimmed = (doc.splitTextToSize(' · ' + suffixParts.join(' · '), maxW) as string[])[0] || '';
    doc.text(trimmed, margin + 14 + prefixW + nameW, textY);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(...brand.surfaceRgb);
  doc.text(`Page ${page} of ${totalPages}`, pageWidth - margin, textY, { align: 'right' });
}

/** Renders the bottom-left FESTIO Web App Brand + bottom-right Page X of Y onto Canvas A4 PDFs. */
export function drawCanvasFestivalFooter(
  context: CanvasRenderingContext2D,
  brand: PrintBrandProfile,
  options: {
    page: number;
    totalPages: number;
    canvasWidth: number;
    canvasHeight: number;
    marginX: number;
    footerY: number;
    contextLabel?: string;
  }
): void {
  const { page, totalPages, canvasWidth, marginX, footerY, contextLabel } = options;

  context.save();
  context.strokeStyle = brand.borderHex;
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(marginX, footerY - 36);
  context.lineTo(canvasWidth - marginX, footerY - 36);
  context.stroke();

  context.fillStyle = brand.primaryHex;
  context.fillRect(marginX, footerY - 38, 96, 4);

  drawCanvasFestioMark(context, marginX, footerY - 24, 26);

  context.textBaseline = 'alphabetic';
  context.textAlign = 'left';

  const prefixText = 'Powered by ';
  context.font = '600 19px "Segoe UI", Arial, sans-serif';
  context.fillStyle = '#64748B';
  context.fillText(prefixText, marginX + 34, footerY - 2);
  const prefixW = context.measureText(prefixText).width;

  context.font = 'bold 21px "Segoe UI", Arial, sans-serif';
  context.fillStyle = brand.surfaceHex;
  context.fillText(brand.appBrandName, marginX + 34 + prefixW, footerY - 2);
  const nameW = context.measureText(brand.appBrandName).width;

  const extra = [brand.appProductName, contextLabel?.trim()].filter(Boolean).join('  ·  ');
  if (extra) {
    context.fillStyle = brand.primaryHex;
    context.font = '600 18px "Segoe UI", Arial, sans-serif';
    context.fillText(
      `  ·  ${extra}`,
      marginX + 34 + prefixW + nameW,
      footerY - 2,
      canvasWidth - marginX * 2 - prefixW - nameW - 260
    );
  }

  context.fillStyle = brand.surfaceHex;
  context.font = 'bold 21px "Segoe UI", Arial, sans-serif';
  context.textAlign = 'right';
  context.fillText(`Page ${page} of ${totalPages}`, canvasWidth - marginX, footerY - 2);
  context.restore();
}

/**
 * Shared Web-App Violet SaaS Card Masthead for high-DPI Canvas A4 PDFs.
 */
export function drawCanvasFestivalHeader(
  context: CanvasRenderingContext2D,
  brand: PrintBrandProfile,
  options: {
    canvasWidth: number;
    marginX: number;
    documentKicker: string;
    stampBadge: string;
    continued?: boolean;
  }
): number {
  const { canvasWidth, marginX, documentKicker, stampBadge, continued } = options;
  const contentWidth = canvasWidth - marginX * 2;

  context.save();

  if (continued) {
    const topY = 26;
    const cardH = 72;
    context.fillStyle = brand.softTintHex;
    context.fillRect(marginX, topY, contentWidth, cardH);
    context.strokeStyle = brand.borderStrongHex;
    context.lineWidth = 2;
    context.strokeRect(marginX, topY, contentWidth, cardH);
    context.fillStyle = brand.primaryHex;
    context.fillRect(marginX, topY, contentWidth - 180, 6);
    context.fillStyle = brand.accentHex;
    context.fillRect(marginX + contentWidth - 180, topY, 120, 6);
    context.fillStyle = WEB_APP_PRINT_PALETTE.tealHex;
    context.fillRect(marginX + contentWidth - 60, topY, 36, 6);
    context.fillStyle = WEB_APP_PRINT_PALETTE.amberHex;
    context.fillRect(marginX + contentWidth - 24, topY, 24, 6);

    context.fillStyle = brand.primaryHex;
    context.fillRect(marginX + 18, topY + 16, 42, 42);
    context.fillStyle = brand.accentHex;
    context.fillRect(marginX + 18, topY + 52, 42, 6);
    context.fillStyle = '#FFFFFF';
    context.font = 'bold 17px "Segoe UI", Arial, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(brand.monogram, marginX + 39, topY + 35);

    context.textBaseline = 'top';
    context.textAlign = 'left';
    context.fillStyle = brand.surfaceHex;
    context.font = 'bold 23px "Segoe UI", Arial, sans-serif';
    context.fillText(brand.festivalName.toUpperCase(), marginX + 74, topY + 14, contentWidth - 360);
    context.fillStyle = '#475569';
    context.font = 'bold 15px "Segoe UI", Arial, sans-serif';
    context.fillText(documentKicker, marginX + 74, topY + 42);

    context.fillStyle = '#FFFFFF';
    context.fillRect(canvasWidth - marginX - 248, topY + 18, 232, 36);
    context.strokeStyle = brand.borderStrongHex;
    context.lineWidth = 1.5;
    context.strokeRect(canvasWidth - marginX - 248, topY + 18, 232, 36);
    context.fillStyle = brand.primaryHex;
    context.font = 'bold 15px "Segoe UI", Arial, sans-serif';
    context.textAlign = 'center';
    context.fillText(stampBadge + ' · CONT.', canvasWidth - marginX - 132, topY + 28);

    context.restore();
    return topY + cardH + 18;
  }

  const topY = 26;
  const cardH = 114;
  context.fillStyle = brand.softTintHex;
  context.fillRect(marginX, topY, contentWidth, cardH);
  context.strokeStyle = brand.borderStrongHex;
  context.lineWidth = 2;
  context.strokeRect(marginX, topY, contentWidth, cardH);

  // Top Web-App Violet-Indigo Accent Strip
  context.fillStyle = brand.primaryHex;
  context.fillRect(marginX, topY, contentWidth - 220, 8);
  context.fillStyle = brand.accentHex;
  context.fillRect(marginX + contentWidth - 220, topY, 140, 8);
  context.fillStyle = WEB_APP_PRINT_PALETTE.tealHex;
  context.fillRect(marginX + contentWidth - 80, topY, 48, 8);
  context.fillStyle = WEB_APP_PRINT_PALETTE.amberHex;
  context.fillRect(marginX + contentWidth - 32, topY, 32, 8);

  // Monogram tile
  context.fillStyle = brand.primaryHex;
  context.fillRect(marginX + 20, topY + 22, 72, 72);
  context.fillStyle = brand.accentHex;
  context.fillRect(marginX + 20, topY + 84, 72, 10);
  context.fillStyle = '#FFFFFF';
  context.font = 'bold 28px "Segoe UI", Arial, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(brand.monogram, marginX + 56, topY + 54);

  // Masthead text column
  context.textBaseline = 'top';
  context.textAlign = 'left';
  const textX = marginX + 108;
  const stampW = 248;
  const maxTitleW = contentWidth - 124 - stampW - 24;

  context.fillStyle = brand.primaryHex;
  context.font = 'bold 15px "Segoe UI", Arial, sans-serif';
  context.fillText(brand.institutionName.toUpperCase(), textX, topY + 20, maxTitleW);

  context.fillStyle = brand.surfaceHex;
  context.font = 'bold 31px "Segoe UI", Arial, sans-serif';
  context.fillText(brand.festivalName.toUpperCase(), textX, topY + 42, maxTitleW);

  context.fillStyle = '#475569';
  context.font = 'bold 16px "Segoe UI", Arial, sans-serif';
  context.fillText(documentKicker, textX, topY + 80, maxTitleW);

  // Right-aligned crisp white metadata card
  const stampX = canvasWidth - marginX - stampW - 18;
  context.fillStyle = '#FFFFFF';
  context.fillRect(stampX, topY + 24, stampW, 66);
  context.strokeStyle = brand.borderStrongHex;
  context.lineWidth = 2;
  context.strokeRect(stampX, topY + 24, stampW, 66);
  context.fillStyle = brand.primaryHex;
  context.font = 'bold 13px "Segoe UI", Arial, sans-serif';
  context.textAlign = 'center';
  context.fillText('VERIFIED OFFICIAL RECORD', stampX + stampW / 2, topY + 37);
  context.fillStyle = brand.surfaceHex;
  context.font = 'bold 16px "Segoe UI", Arial, sans-serif';
  context.fillText(stampBadge, stampX + stampW / 2, topY + 59);

  context.restore();
  return topY + cardH + 20;
}
