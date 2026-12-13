import type { PublicThemeSettings } from '@/types/fest';
import { isValidHexColor } from '@/domain/platformConfig';
import { getContrastTextHex, mixHex, normalizeHex6 } from '@/domain/printBranding';

/**
 * Official Participant ID Card geometry.
 * Exact physical size: 74 × 105 mm, portrait.
 */
export const ID_CARD_DIMENSIONS = {
  widthMm: 74,
  heightMm: 105,
  aspectRatio: 74 / 105,
  baseWidth: 740,
  baseHeight: 1050,
  exportScale: 4,
} as const;

export const ID_CARD_COLORS = {
  headerRed: '#9E1B1E',
  headerRedGradientStart: '#B82425',
  headerRedGradientEnd: '#8D171A',
  starburstAmber: '#F59E0B',
  nameYellow: '#FBBF24',
  textWhite: '#FFFFFF',
  textBlack: '#111827',
  textMuted: '#475569',
  qrBorderBlack: '#111111',
  cardBgWhite: '#FFFFFF',
  footerRed: '#A51F22',
} as const;

export interface IdCardPalette {
  headerStart: string;
  headerEnd: string;
  starburst: string;
  nameHighlight: string;
  headerText: string;
  footerStrip: string;
  cardBg: string;
  detailsText: string;
  qrBorder: string;
}

export interface IdCardColorPresetMeta {
  id: NonNullable<PublicThemeSettings['idCardPreset']>;
  label: string;
  headerColor: string;
  accentColor: string;
  footerColor: string;
  cardBgColor: string;
}

export const ID_CARD_COLOR_PRESETS: readonly IdCardColorPresetMeta[] = [
  {
    id: 'crimson',
    label: 'Classic Crimson',
    headerColor: '#9E1B1E',
    accentColor: '#FBBF24',
    footerColor: '#A51F22',
    cardBgColor: '#FFFFFF',
  },
  {
    id: 'match-theme',
    label: 'Match Festival Theme',
    headerColor: '#86152C',
    accentColor: '#FDBF0F',
    footerColor: '#86152C',
    cardBgColor: '#FFFFFF',
  },
  {
    id: 'emerald',
    label: 'Emerald & Gold',
    headerColor: '#065F46',
    accentColor: '#FBBF24',
    footerColor: '#064E3B',
    cardBgColor: '#FFFFFF',
  },
  {
    id: 'sapphire',
    label: 'Royal Sapphire',
    headerColor: '#1E3A8A',
    accentColor: '#F59E0B',
    footerColor: '#172554',
    cardBgColor: '#FFFFFF',
  },
  {
    id: 'plum',
    label: 'Imperial Plum',
    headerColor: '#581C87',
    accentColor: '#FB7185',
    footerColor: '#4C1D95',
    cardBgColor: '#FFFFFF',
  },
  {
    id: 'obsidian',
    label: 'Obsidian & Amber',
    headerColor: '#18181B',
    accentColor: '#FBBF24',
    footerColor: '#27272A',
    cardBgColor: '#FFFFFF',
  },
];

/** Resolves the effective SVG/PNG/Print ID Card color palette from festival theme & overrides. */
export function resolveIdCardPalette(theme?: Partial<PublicThemeSettings> | null): IdCardPalette {
  const preset = theme?.idCardPreset;
  const hasCustomHex =
    isValidHexColor(theme?.idCardHeaderColor) ||
    isValidHexColor(theme?.idCardAccentColor) ||
    isValidHexColor(theme?.idCardFooterColor) ||
    isValidHexColor(theme?.idCardBgColor);

  if ((!preset || preset === 'crimson') && !hasCustomHex) {
    return {
      headerStart: ID_CARD_COLORS.headerRedGradientStart,
      headerEnd: ID_CARD_COLORS.headerRedGradientEnd,
      starburst: ID_CARD_COLORS.starburstAmber,
      nameHighlight: ID_CARD_COLORS.nameYellow,
      headerText: ID_CARD_COLORS.textWhite,
      footerStrip: ID_CARD_COLORS.footerRed,
      cardBg: ID_CARD_COLORS.cardBgWhite,
      detailsText: ID_CARD_COLORS.textBlack,
      qrBorder: ID_CARD_COLORS.qrBorderBlack,
    };
  }

  let baseHeader: string = ID_CARD_COLORS.headerRed;
  let baseAccent: string = ID_CARD_COLORS.nameYellow;
  let baseFooter: string = ID_CARD_COLORS.footerRed;
  let baseCardBg: string = ID_CARD_COLORS.cardBgWhite;

  if (preset === 'match-theme') {
    baseHeader = normalizeHex6(theme?.primaryColor, '#86152C');
    baseAccent = normalizeHex6(theme?.accentColor, '#FDBF0F');
    baseFooter = normalizeHex6(theme?.secondaryColor || theme?.primaryColor, baseHeader);
  } else if (preset && preset !== 'custom') {
    const found = ID_CARD_COLOR_PRESETS.find(p => p.id === preset);
    if (found) {
      baseHeader = found.headerColor;
      baseAccent = found.accentColor;
      baseFooter = found.footerColor;
      baseCardBg = found.cardBgColor;
    }
  }

  const headerColor = isValidHexColor(theme?.idCardHeaderColor)
    ? normalizeHex6(theme?.idCardHeaderColor, baseHeader)
    : baseHeader;
  const accentColor = isValidHexColor(theme?.idCardAccentColor)
    ? normalizeHex6(theme?.idCardAccentColor, baseAccent)
    : baseAccent;
  const footerColor = isValidHexColor(theme?.idCardFooterColor)
    ? normalizeHex6(theme?.idCardFooterColor, headerColor)
    : preset === 'custom' || isValidHexColor(theme?.idCardHeaderColor)
      ? headerColor
      : baseFooter;
  const cardBg = isValidHexColor(theme?.idCardBgColor)
    ? normalizeHex6(theme?.idCardBgColor, baseCardBg)
    : baseCardBg;

  return {
    headerStart: mixHex(headerColor, '#FFFFFF', 0.9),
    headerEnd: mixHex(headerColor, '#000000', 0.86),
    starburst: accentColor,
    nameHighlight: accentColor,
    headerText: getContrastTextHex(headerColor, '#111827', '#FFFFFF'),
    footerStrip: footerColor,
    cardBg,
    detailsText: getContrastTextHex(cardBg, '#111827', '#F8FAFC'),
    qrBorder: ID_CARD_COLORS.qrBorderBlack,
  };
}

/**
 * One canonical coordinate map used by SVG Preview, PNG Download and Print.
 * The red header occupies roughly 64% of the card, followed by a white details
 * panel and a simple red footer strip, matching the supplied new reference.
 */
export const ID_CARD_LAYOUT = {
  header: {
    height: 675,
    kickerY: 112,
    festivalNameY: 178,
    institutionNameY: 210,
    photo: {
      centerX: 370,
      centerY: 385,
      radius: 143,
      outerRadius: 150,
      x: 227,
      y: 242,
      size: 286,
    },
    participantNameY: 592,
    placeY: 638,
  },
  details: {
    leftX: 76,
    labelFontSize: 15,
    bibLabelY: 766,
    bibValueY: 792,
    teamLabelY: 824,
    teamValueY: 850,
    categoryLabelY: 882,
    categoryValueY: 908,
    contestsLabelY: 940,
    contestsValueY: 970,
    maxTextWidth: 290,
  },
  qr: {
    x: 405,
    y: 718,
    size: 260,
    innerX: 413,
    innerY: 726,
    innerSize: 244,
  },
  footer: {
    y: 1018,
    height: 32,
  },
} as const;

export const ID_CARD_QR_OPTIONS = {
  width: 800,
  margin: 2,
  errorCorrectionLevel: 'M' as const,
  color: {
    dark: '#000000',
    light: '#FFFFFF',
  },
} as const;

/** Keep existing formatter exports for other ID workflows and tests. */
export function formatCardBib(bib?: string): string {
  if (!bib) return '#0000';
  const clean = bib.trim();
  return clean.startsWith('#') ? clean : `#${clean}`;
}

export function formatRegisteredContests(count: number | null): string {
  return count === null ? '— Competitions' : `${count} Competitions`;
}

export function formatCardToken(token?: string): string {
  if (!token) return 'VERIFYING...';
  return token.trim().toUpperCase();
}
