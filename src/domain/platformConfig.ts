/**
 * Platform & Multi-Festival Configuration Schemas and Validators.
 *
 * Keeps INSPIRATH compatibility intact while providing typed, schema-versioned
 * configuration contracts for multi-festival installations, localized public
 * themes (en/ml/ar), public section toggles, and configurable scoring profiles.
 */

import type {
  BuiltInSectionStyleConfig,
  CompetitionType,
  DeviceResponsiveConfig,
  FestivalLocale,
  FestivalRecord,
  HeroRibbonTrackSetting,
  LocalizedThemeContent,
  PublicSectionKey,
  PublicThemeSettings,
  StageEditorialDetail,
  ThemeBuilderSection,
  ThemeBuilderSectionPlacement,
  ThemeBuilderWidget,
  ThemeBuilderWidgetType,
  ThemeExpositionBlock,
  ThemeResponsiveSettings,
  WidgetAnimationConfig,
  WidgetAnimationPreset,
} from '@/types/fest';
import { isFestivalNameFont } from '@/domain/festivalFonts';
import { validateFestivalDates } from '@/domain/festivalSettings';

export const PLATFORM_CONFIG_SCHEMA_VERSION = 1;
export const DEFAULT_FESTIVAL_TIMEZONE = 'Asia/Kolkata';

export const SUPPORTED_FESTIVAL_LOCALES: readonly FestivalLocale[] = ['en', 'ml', 'ar'] as const;

export const PUBLIC_SECTION_KEYS: readonly PublicSectionKey[] = [
  'hero',
  'championship',
  'results',
  'schedule',
  'stages',
  'topScorers',
  'posters',
  'gallery',
  'directory',
] as const;

export const RESERVED_FESTIVAL_SLUGS = new Set([
  'admin',
  'api',
  'f',
  'gallery',
  'judge',
  'login',
  'management',
  'participant',
  'public',
  'super-admin',
  'team',
  'x',
]);

export const WIDGET_ANIMATION_PRESETS: readonly WidgetAnimationPreset[] = [
  'none',
  'fade-in',
  'slide-up',
  'slide-down',
  'slide-left',
  'slide-right',
  'zoom-in',
  'float-slow',
  'swing-pendulum',
  'pulse-glow',
  'shimmer-text',
  'spin-360',
  'spin-reverse',
  'spin-tilt',
  'flip-3d',
  'coin-spin-y',
  'levitate-tilt',
  'orbit-drift',
  'ken-burns',
  'breathe-zoom',
  'bounce-float',
  'wobble-playful',
  'heartbeat-pulse',
  'rubber-snap',
  'flip-in-y',
  'blur-focus-in',
  'rotate-pop-in',
] as const;

export const BUILDER_SECTION_PLACEMENTS: readonly ThemeBuilderSectionPlacement[] = [
  'above-hero',
  'hero-right',
  'after-hero',
  'after-results',
  'before-footer',
] as const;

export function parseSafeVideoEmbedUrl(rawUrl: string): { embedUrl: string; externalUrl: string; provider: 'youtube' | 'vimeo' } | null {
  const clean = rawUrl.trim();
  if (!clean || clean.length > 2048) return null;
  let parsed: URL;
  try {
    parsed = new URL(clean);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');

  if (host === 'youtu.be') {
    const videoId = parsed.pathname.split('/').filter(Boolean)[0] || '';
    if (!/^[a-zA-Z0-9_-]{6,32}$/.test(videoId)) return null;
    return {
      embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
      externalUrl: `https://youtu.be/${videoId}`,
      provider: 'youtube',
    };
  }

  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
    let videoId = parsed.searchParams.get('v') || '';
    if (!videoId) {
      const parts = parsed.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'embed' || parts[0] === 'live' || parts[0] === 'shorts') && parts[1]) {
        videoId = parts[1];
      }
    }
    if (!/^[a-zA-Z0-9_-]{6,32}$/.test(videoId)) return null;
    return {
      embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
      externalUrl: `https://youtu.be/${videoId}`,
      provider: 'youtube',
    };
  }

  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const parts = parsed.pathname.split('/').filter(Boolean);
    const idCandidate = parts[parts.length - 1] || '';
    if (!/^\d{5,15}$/.test(idCandidate)) return null;
    return {
      embedUrl: `https://player.vimeo.com/video/${idCandidate}`,
      externalUrl: `https://vimeo.com/${idCandidate}`,
      provider: 'vimeo',
    };
  }

  return null;
}

export type InstallationSetupState =
  | 'UNINITIALIZED'
  | 'INSTALLATION_VERIFIED'
  | 'PROFILE_CONFIGURED'
  | 'FESTIVAL_CONFIGURED'
  | 'ADMIN_READY'
  | 'ACTIVE';

export interface InstallationSettings {
  schemaVersion: number;
  installationId: string;
  platformRelease: string;
  setupState: InstallationSetupState;
  defaultFestivalId: string;
  configuredAt?: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface FestivalProfileSettings {
  schemaVersion: number;
  festivalId: string;
  slug: string;
  festivalName: string;
  institutionName: string;
  year: string;
  festivalStartDate?: string;
  festivalEndDate?: string;
  timezone: string;
  venue?: string;
  contactEmail?: string;
  contactPhone?: string;
  defaultLocale: FestivalLocale;
  enabledLocales: FestivalLocale[];
  updatedAt: string;
  updatedBy?: string;
}

export interface ChampionshipDivisionConfig {
  id: string;
  label: string;
  categoryNames: string[];
  aliases?: string[];
}

export interface FestivalConfigurationSettings {
  schemaVersion: number;
  timezone: string;
  defaultGroupSize: number;
  defaultMaxEntriesPerTeam: number;
  championshipDivisions: ChampionshipDivisionConfig[];
  publicSections: Record<PublicSectionKey, boolean>;
  updatedAt: string;
  updatedBy?: string;
}

export type ScoringGrade = 'A+' | 'A' | 'B' | 'C' | 'NO_GRADE';
export type ScoringNormalizedPosition = 1 | 2 | 3 | 'NO_PRIZE';

export interface GradeBoundaryRule {
  grade: Exclude<ScoringGrade, 'NO_GRADE'>;
  minPercentage: number;
}

export type TieBreakerPolicy =
  | 'SHARED_DENSE_RANK'
  | 'STANDARD_COMPETITION_RANK'
  | 'PRIMARY_CRITERION_TIEBREAK'
  | 'MANUAL_ADMIN_OVERRIDE';

export type ChampionshipAggregationMode = 'COMBINED_SOLO_AND_GROUP' | 'SEPARATE_TROPHIES';

export interface ScoringProfileSettings {
  schemaVersion: number;
  id: string;
  name: string;
  version: number;
  isLegacyPreset: boolean;
  useGrades: boolean;
  gradeBoundaries: GradeBoundaryRule[];
  pointsMatrix: Record<CompetitionType, Record<ScoringGrade, Record<ScoringNormalizedPosition, number>>>;
  tieBreakerPolicy: TieBreakerPolicy;
  championshipAggregation: ChampionshipAggregationMode;
  updatedAt?: string;
  updatedBy?: string;
}

export const LEGACY_CHAMPIONSHIP_DIVISIONS: readonly ChampionshipDivisionConfig[] = [
  { id: 'SUB_JUNIOR', label: 'Sub-Junior', categoryNames: ['Sub-Junior', 'Sub Junior'], aliases: ['junior'] },
  { id: 'SENIOR', label: 'Senior', categoryNames: ['Senior'] },
  { id: 'GENERAL', label: 'General', categoryNames: ['General'] },
];

export const DEFAULT_PUBLIC_SECTIONS: Record<PublicSectionKey, boolean> = {
  hero: true,
  championship: true,
  results: true,
  schedule: true,
  stages: false,
  topScorers: true,
  posters: true,
  gallery: true,
  directory: true,
};

export function isValidFestivalLocale(value: unknown): value is FestivalLocale {
  return typeof value === 'string' && (SUPPORTED_FESTIVAL_LOCALES as readonly string[]).includes(value);
}

export function isValidFestivalSlug(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!/^[a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])$/.test(trimmed)) return false;
  return !RESERVED_FESTIVAL_SLUGS.has(trimmed);
}

export function normalizeFestivalSlug(raw: string): string {
  const slug = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  if (!isValidFestivalSlug(slug)) {
    throw new Error('Festival URL slug must be 2–48 lowercase alphanumeric characters or hyphens and not a reserved route.');
  }
  return slug;
}

export function isValidHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value.trim());
}

export function isValidTimezone(value: unknown): value is string {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value.trim() }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

export function validateFestivalRecordInput(input: {
  slug: string;
  name: string;
  year: string;
}): Pick<FestivalRecord, 'slug' | 'name' | 'year'> {
  const slug = normalizeFestivalSlug(input.slug);
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const year = typeof input.year === 'string' ? input.year.trim() : '';
  if (!name || name.length > 100) {
    throw new Error('Festival name is required (maximum 100 characters).');
  }
  if (!/^\d{4}(?:-\d{2,4})?$/.test(year)) {
    throw new Error('Festival year must be a 4-digit year (e.g. 2019) or span (e.g. 2025-26).');
  }
  return { slug, name, year };
}

export function validatePublicThemePatch(patch: Partial<PublicThemeSettings>): Partial<PublicThemeSettings> {
  const validated: Partial<PublicThemeSettings> = {};

  if (patch.festivalName !== undefined) {
    const name = String(patch.festivalName).trim();
    if (!name || name.length > 100) throw new Error('Festival name is required (maximum 100 characters).');
    validated.festivalName = name;
  }
  if (patch.institutionName !== undefined) {
    const inst = String(patch.institutionName).trim();
    if (!inst || inst.length > 150) throw new Error('Institution name is required (maximum 150 characters).');
    validated.institutionName = inst;
  }
  if (patch.location !== undefined) {
    validated.location = String(patch.location).trim().slice(0, 150);
  }
  if (patch.festivalNameFont !== undefined) {
    if (!isFestivalNameFont(patch.festivalNameFont)) {
      throw new Error('Choose a font from the approved Festival Name fonts.');
    }
    validated.festivalNameFont = patch.festivalNameFont;
  }
  if (patch.primaryColor !== undefined) {
    if (!isValidHexColor(patch.primaryColor)) throw new Error('Primary color must be a valid hex color.');
    validated.primaryColor = patch.primaryColor.trim();
  }
  if (patch.secondaryColor !== undefined) {
    if (!isValidHexColor(patch.secondaryColor)) throw new Error('Secondary color must be a valid hex color.');
    validated.secondaryColor = patch.secondaryColor.trim();
  }
  if (patch.accentColor !== undefined) {
    if (!isValidHexColor(patch.accentColor)) throw new Error('Accent color must be a valid hex color.');
    validated.accentColor = patch.accentColor.trim();
  }
  if (patch.timezone !== undefined) {
    if (!isValidTimezone(patch.timezone)) throw new Error('Timezone must be a valid IANA timezone identifier.');
    validated.timezone = patch.timezone.trim();
  }
  if (patch.festivalStartDate !== undefined && patch.festivalEndDate !== undefined) {
    if (patch.festivalStartDate || patch.festivalEndDate) {
      validateFestivalDates(patch.festivalStartDate, patch.festivalEndDate);
    }
    validated.festivalStartDate = patch.festivalStartDate;
    validated.festivalEndDate = patch.festivalEndDate;
  }
  if (patch.tagline !== undefined) validated.tagline = String(patch.tagline).trim().slice(0, 200);
  if (patch.heroBannerText !== undefined) validated.heroBannerText = String(patch.heroBannerText).trim().slice(0, 300);
  if (patch.year !== undefined) validated.year = String(patch.year).trim().slice(0, 16);
  if (patch.headingFont !== undefined) validated.headingFont = String(patch.headingFont).trim().slice(0, 64);
  if (patch.bodyFont !== undefined) validated.bodyFont = String(patch.bodyFont).trim().slice(0, 64);
  if (patch.fontFamily !== undefined) validated.fontFamily = String(patch.fontFamily).trim().slice(0, 64);
  if (patch.backgroundStyle !== undefined) {
    const allowed = ['clean-white', 'subtle-pattern', 'festive-aurora', 'gradient-mesh'];
    if (!allowed.includes(patch.backgroundStyle)) throw new Error('Invalid background style.');
    validated.backgroundStyle = patch.backgroundStyle;
  }
  if (patch.cardStyle !== undefined) {
    const allowed = ['elevated', 'glassmorphism', 'bordered', 'minimal'];
    if (!allowed.includes(patch.cardStyle)) throw new Error('Invalid card style.');
    validated.cardStyle = patch.cardStyle;
  }
  if (patch.containerMode !== undefined) {
    const allowed = ['full-bleed', 'boxed', 'floating'];
    if (!allowed.includes(patch.containerMode)) throw new Error('Invalid theme container mode.');
    validated.containerMode = patch.containerMode;
  }
  if (patch.heroLayout !== undefined) {
    const allowed = ['split', 'centered', 'compact'];
    if (!allowed.includes(patch.heroLayout)) throw new Error('Invalid hero container layout.');
    validated.heroLayout = patch.heroLayout;
  }
  if (patch.containerRadius !== undefined) {
    const allowed = ['sharp', 'rounded', 'pill'];
    if (!allowed.includes(patch.containerRadius)) throw new Error('Invalid container radius.');
    validated.containerRadius = patch.containerRadius;
  }
  if (patch.containerBorderStyle !== undefined) {
    const allowed = ['subtle', 'accent', 'none'];
    if (!allowed.includes(patch.containerBorderStyle)) throw new Error('Invalid container border style.');
    validated.containerBorderStyle = patch.containerBorderStyle;
  }
  if (patch.surfaceColor !== undefined) {
    if (patch.surfaceColor && !isValidHexColor(patch.surfaceColor)) {
      throw new Error('Container surface color must be a valid hex color.');
    }
    validated.surfaceColor = patch.surfaceColor ? patch.surfaceColor.trim() : '';
  }
  if (patch.showHeroBadge !== undefined) {
    validated.showHeroBadge = Boolean(patch.showHeroBadge);
  }
  if (patch.showHeroStats !== undefined) {
    validated.showHeroStats = Boolean(patch.showHeroStats);
  }
  if (patch.heroBackdropStyle !== undefined) {
    const allowed = ['gradient', 'halftone', 'custom-image'];
    if (!allowed.includes(patch.heroBackdropStyle)) throw new Error('Invalid hero backdrop style.');
    validated.heroBackdropStyle = patch.heroBackdropStyle;
  }
  if (patch.heroBackgroundImageUrl !== undefined) {
    const clean = String(patch.heroBackgroundImageUrl || '').trim();
    if (clean && !isSafeBuilderMediaOrLinkUrl(clean, false)) {
      throw new Error('Hero background image URL is invalid or unsafe.');
    }
    validated.heroBackgroundImageUrl = clean;
  }
  if (patch.heroTitleImageUrl !== undefined) {
    const clean = String(patch.heroTitleImageUrl || '').trim();
    if (clean && !isSafeBuilderMediaOrLinkUrl(clean, false)) {
      throw new Error('Hero title artwork image URL is invalid or unsafe.');
    }
    validated.heroTitleImageUrl = clean;
  }
  if (patch.heroArtworkUrl !== undefined) {
    const clean = String(patch.heroArtworkUrl || '').trim();
    if (clean && !isSafeBuilderMediaOrLinkUrl(clean, false)) {
      throw new Error('Hero artwork image URL is invalid or unsafe.');
    }
    validated.heroArtworkUrl = clean;
  }
  if (patch.heroArtworkAnimation !== undefined && patch.heroArtworkAnimation !== null) {
    const anim = patch.heroArtworkAnimation;
    const preset: WidgetAnimationPreset = WIDGET_ANIMATION_PRESETS.includes(
      anim.preset as WidgetAnimationPreset
    )
      ? (anim.preset as WidgetAnimationPreset)
      : 'none';
    const durationMs = Math.min(8000, Math.max(200, Number(anim.durationMs) || 3600));
    const delayMs = Math.min(5000, Math.max(0, Number(anim.delayMs) || 0));
    const iteration = anim.iteration === 'infinite' ? 'infinite' : 'once';
    validated.heroArtworkAnimation = { preset, durationMs, delayMs, iteration };
  }
  if (patch.heroPrimaryCtaLabel !== undefined) {
    validated.heroPrimaryCtaLabel = String(patch.heroPrimaryCtaLabel || '').trim().slice(0, 48);
  }
  if (patch.heroSecondaryCtaLabel !== undefined) {
    validated.heroSecondaryCtaLabel = String(patch.heroSecondaryCtaLabel || '').trim().slice(0, 48);
  }
  if (patch.heroShowHalo !== undefined) {
    validated.heroShowHalo = Boolean(patch.heroShowHalo);
  }
  if (patch.heroRibbonEnabled !== undefined) {
    validated.heroRibbonEnabled = Boolean(patch.heroRibbonEnabled);
  }
  if (patch.heroRibbonText !== undefined) {
    validated.heroRibbonText = String(patch.heroRibbonText || '').trim().slice(0, 120);
  }
  if (patch.heroRibbonScalePercent !== undefined) {
    const num = Number(patch.heroRibbonScalePercent);
    if (!Number.isFinite(num)) {
      throw new Error('heroRibbonScalePercent must be a valid number.');
    }
    validated.heroRibbonScalePercent = Math.min(220, Math.max(50, Math.round(num)));
  }
  if (patch.heroRibbonTracks !== undefined) {
    if (!Array.isArray(patch.heroRibbonTracks)) {
      throw new Error('heroRibbonTracks must be an array.');
    }
    validated.heroRibbonTracks = patch.heroRibbonTracks.slice(0, 3).map((rawTrack, idx) => {
      const track = (rawTrack && typeof rawTrack === 'object' ? rawTrack : {}) as Partial<HeroRibbonTrackSetting>;
      const bg = String(track.backgroundColor || '').trim();
      const fg = String(track.textColor || '').trim();
      const img = String(track.imageUrl || '').trim();
      let scalePercent: number | undefined;
      if (track.scalePercent !== undefined) {
        const s = Number(track.scalePercent);
        if (!Number.isFinite(s)) {
          throw new Error(`Ribbon track #${idx + 1} scalePercent must be a valid number.`);
        }
        scalePercent = Math.min(220, Math.max(50, Math.round(s)));
      }
      let rotationDeg: number | undefined;
      if (track.rotationDeg !== undefined) {
        const deg = Number(track.rotationDeg);
        if (!Number.isFinite(deg)) {
          throw new Error(`Ribbon track #${idx + 1} rotationDeg must be a valid number.`);
        }
        rotationDeg = Math.round(Math.min(15, Math.max(-15, deg)) * 10) / 10;
      }
      if (bg && !isValidHexColor(bg)) {
        throw new Error(`Ribbon track #${idx + 1} backgroundColor must be a valid hex color.`);
      }
      if (fg && !isValidHexColor(fg)) {
        throw new Error(`Ribbon track #${idx + 1} textColor must be a valid hex color.`);
      }
      if (img && !isSafeBuilderMediaOrLinkUrl(img, false)) {
        throw new Error(`Ribbon track #${idx + 1} PNG/image URL is invalid or unsafe.`);
      }
      return {
        ...(track.enabled !== undefined ? { enabled: Boolean(track.enabled) } : {}),
        ...(bg ? { backgroundColor: bg } : {}),
        ...(fg ? { textColor: fg } : {}),
        ...(img ? { imageUrl: img } : {}),
        ...(scalePercent !== undefined ? { scalePercent } : {}),
        ...(rotationDeg !== undefined ? { rotationDeg } : {}),
      };
    });
  }
  if (patch.themeExposition !== undefined && patch.themeExposition !== null) {
    const exp = patch.themeExposition;
    if (exp.backgroundColor && !isValidHexColor(exp.backgroundColor)) {
      throw new Error('Theme exposition backgroundColor must be a valid hex color.');
    }
    if (exp.textColor && !isValidHexColor(exp.textColor)) {
      throw new Error('Theme exposition textColor must be a valid hex color.');
    }
    const containerWidth =
      exp.containerWidth === 'narrow' || exp.containerWidth === 'wide' ? exp.containerWidth : 'medium';
    const textAlign =
      exp.textAlign === 'left' || exp.textAlign === 'right' ? exp.textAlign : 'center';
    const validatedBlocks: ThemeExpositionBlock[] | undefined = Array.isArray(exp.blocks)
      ? exp.blocks.slice(0, 12).map((rawBlk, idx) => {
          const blk = (rawBlk && typeof rawBlk === 'object' ? rawBlk : {}) as Partial<ThemeExpositionBlock>;
          const blkBg = String(blk.backgroundColor || '').trim();
          const blkFg = String(blk.textColor || '').trim();
          if (blkBg && !isValidHexColor(blkBg)) {
            throw new Error(`Section 2 text container #${idx + 1} backgroundColor must be a valid hex color.`);
          }
          if (blkFg && !isValidHexColor(blkFg)) {
            throw new Error(`Section 2 text container #${idx + 1} textColor must be a valid hex color.`);
          }
          return {
            id: String(blk.id || `exp-blk-${idx + 1}`).trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || `exp-blk-${idx + 1}`,
            heading: String(blk.heading || '').trim().slice(0, 140),
            body: String(blk.body || '').trim().slice(0, 1200),
            align: blk.align === 'left' || blk.align === 'right' ? blk.align : 'center',
            ...(blkBg ? { backgroundColor: blkBg } : {}),
            ...(blkFg ? { textColor: blkFg } : {}),
          };
        })
      : undefined;

    const expHeadingFont = String(exp.headingFont || '').trim().slice(0, 64);
    const expBodyFont = String(exp.bodyFont || '').trim().slice(0, 64);

    validated.themeExposition = {
      enabled: Boolean(exp.enabled),
      eyebrow: String(exp.eyebrow || '').trim().slice(0, 80),
      heading: String(exp.heading || '').trim().slice(0, 140),
      body: String(exp.body || '').trim().slice(0, 1200),
      ...(expHeadingFont ? { headingFont: expHeadingFont } : {}),
      ...(expBodyFont ? { bodyFont: expBodyFont } : {}),
      containerWidth,
      textAlign,
      ...(exp.backgroundColor ? { backgroundColor: exp.backgroundColor.trim() } : {}),
      ...(exp.textColor ? { textColor: exp.textColor.trim() } : {}),
      ...(validatedBlocks !== undefined ? { blocks: validatedBlocks } : {}),
    };
  }
  if (patch.responsive !== undefined && patch.responsive !== null) {
    const sanitizeDevice = (raw?: DeviceResponsiveConfig): DeviceResponsiveConfig | undefined => {
      if (!raw || typeof raw !== 'object') return undefined;
      const clampPx = (v: unknown, min: number, max: number): number | undefined => {
        if (v === undefined || v === null || v === '') return undefined;
        const n = Number(v);
        if (!Number.isFinite(n)) return undefined;
        return Math.round(Math.min(max, Math.max(min, n)));
      };
      const heroTitleSizePx = clampPx(raw.heroTitleSizePx, 18, 96);
      const heroBodySizePx = clampPx(raw.heroBodySizePx, 12, 32);
      const section2HeadingSizePx = clampPx(raw.section2HeadingSizePx, 16, 72);
      const section2BodySizePx = clampPx(raw.section2BodySizePx, 12, 32);
      return {
        ...(heroTitleSizePx !== undefined ? { heroTitleSizePx } : {}),
        ...(heroBodySizePx !== undefined ? { heroBodySizePx } : {}),
        ...(section2HeadingSizePx !== undefined ? { section2HeadingSizePx } : {}),
        ...(section2BodySizePx !== undefined ? { section2BodySizePx } : {}),
        ...(raw.heroTextAlign === 'left' || raw.heroTextAlign === 'center' ? { heroTextAlign: raw.heroTextAlign } : {}),
        ...(raw.section2TextAlign === 'left' || raw.section2TextAlign === 'center' || raw.section2TextAlign === 'right'
          ? { section2TextAlign: raw.section2TextAlign }
          : {}),
        ...(raw.heroPadding === 'compact' || raw.heroPadding === 'normal' || raw.heroPadding === 'spacious'
          ? { heroPadding: raw.heroPadding }
          : {}),
        ...(raw.hideHeroArtwork !== undefined ? { hideHeroArtwork: Boolean(raw.hideHeroArtwork) } : {}),
        ...(raw.hideHeroRibbon !== undefined ? { hideHeroRibbon: Boolean(raw.hideHeroRibbon) } : {}),
      };
    };
    const nextResp: ThemeResponsiveSettings = {
      ...(patch.responsive.desktop ? { desktop: sanitizeDevice(patch.responsive.desktop) } : {}),
      ...(patch.responsive.tablet ? { tablet: sanitizeDevice(patch.responsive.tablet) } : {}),
      ...(patch.responsive.mobile ? { mobile: sanitizeDevice(patch.responsive.mobile) } : {}),
    };
    validated.responsive = nextResp;
  }
  if (patch.showHouseChampionshipLeaderboard !== undefined) {
    validated.showHouseChampionshipLeaderboard = Boolean(patch.showHouseChampionshipLeaderboard);
  }
  if (patch.defaultLocale !== undefined) {
    if (!isValidFestivalLocale(patch.defaultLocale)) throw new Error('Unsupported default locale.');
    validated.defaultLocale = patch.defaultLocale;
  }
  if (patch.enabledLocales !== undefined) {
    if (!Array.isArray(patch.enabledLocales) || patch.enabledLocales.length === 0) {
      throw new Error('At least one enabled locale is required.');
    }
    const deduped: FestivalLocale[] = [];
    for (const loc of patch.enabledLocales) {
      if (!isValidFestivalLocale(loc)) throw new Error(`Unsupported locale: ${String(loc)}`);
      if (!deduped.includes(loc)) deduped.push(loc);
    }
    validated.enabledLocales = deduped;
  }
  if (patch.publicSections !== undefined) {
    const sections: Partial<Record<PublicSectionKey, boolean>> = {};
    for (const key of PUBLIC_SECTION_KEYS) {
      if (patch.publicSections[key] !== undefined) {
        sections[key] = Boolean(patch.publicSections[key]);
      }
    }
    validated.publicSections = sections;
    if (sections.championship !== undefined && validated.showHouseChampionshipLeaderboard === undefined) {
      validated.showHouseChampionshipLeaderboard = sections.championship;
    }
  }
  if (patch.localizedContent !== undefined) {
    const localized: Partial<Record<FestivalLocale, LocalizedThemeContent>> = {};
    for (const loc of SUPPORTED_FESTIVAL_LOCALES) {
      const entry = patch.localizedContent[loc];
      if (!entry) continue;
      localized[loc] = {
        ...(entry.festivalName !== undefined ? { festivalName: String(entry.festivalName).trim().slice(0, 100) } : {}),
        ...(entry.institutionName !== undefined ? { institutionName: String(entry.institutionName).trim().slice(0, 150) } : {}),
        ...(entry.location !== undefined ? { location: String(entry.location).trim().slice(0, 150) } : {}),
        ...(entry.tagline !== undefined ? { tagline: String(entry.tagline).trim().slice(0, 200) } : {}),
        ...(entry.heroBannerText !== undefined ? { heroBannerText: String(entry.heroBannerText).trim().slice(0, 300) } : {}),
      };
    }
    validated.localizedContent = localized;
  }
  if (patch.logoUrl !== undefined) {
    const urlStr = String(patch.logoUrl).trim();
    if (urlStr) {
      let url: URL;
      try {
        url = new URL(urlStr);
      } catch {
        throw new Error('Logo URL must be a valid HTTPS image URL.');
      }
      if (url.protocol !== 'https:' || url.username || url.password || urlStr.length > 2048) {
        throw new Error('Logo URL must be a valid public HTTPS image URL.');
      }
    }
    validated.logoUrl = urlStr;
  }
  if (patch.brandWordmarkUrl !== undefined) {
    const clean = String(patch.brandWordmarkUrl || '').trim();
    if (clean && !isSafeBuilderMediaOrLinkUrl(clean, false)) {
      throw new Error('Header & Footer festival name PNG URL is invalid or unsafe.');
    }
    validated.brandWordmarkUrl = clean;
  }
  if (patch.footerBrandWordmarkUrl !== undefined) {
    const clean = String(patch.footerBrandWordmarkUrl || '').trim();
    if (clean && !isSafeBuilderMediaOrLinkUrl(clean, false)) {
      throw new Error('Footer festival name PNG URL is invalid or unsafe.');
    }
    validated.footerBrandWordmarkUrl = clean;
  }
  if (patch.brandWordmarkHeightPx !== undefined) {
    const num = Number(patch.brandWordmarkHeightPx);
    if (!Number.isFinite(num)) {
      throw new Error('Header & Footer PNG height must be a valid number.');
    }
    validated.brandWordmarkHeightPx = Math.min(64, Math.max(24, Math.round(num)));
  }
  if (patch.socialLinks !== undefined) {
    if (!patch.socialLinks || typeof patch.socialLinks !== 'object' || Array.isArray(patch.socialLinks)) {
      throw new Error('socialLinks must be an object.');
    }
    const allowedPlatforms = ['instagram', 'youtube', 'facebook', 'x'] as const;
    const validatedSocial: NonNullable<PublicThemeSettings['socialLinks']> = {};
    for (const key of allowedPlatforms) {
      const rawEntry = (patch.socialLinks as Record<string, unknown>)[key];
      if (rawEntry === undefined) continue;
      if (!rawEntry || typeof rawEntry !== 'object' || Array.isArray(rawEntry)) {
        throw new Error(`Social media "${key}" setting must be an object.`);
      }
      const entryObj = rawEntry as { enabled?: unknown; url?: unknown };
      const cleanUrl = entryObj.url !== undefined ? String(entryObj.url || '').trim() : undefined;
      if (cleanUrl) {
        if (cleanUrl.length > 2048) {
          throw new Error(`Social media "${key}" URL is too long.`);
        }
        let parsed: URL;
        try {
          parsed = new URL(cleanUrl);
        } catch {
          throw new Error(`Social media "${key}" URL must be a valid http(s) URL.`);
        }
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
          throw new Error(`Social media "${key}" URL must use http:// or https://.`);
        }
      }
      validatedSocial[key] = {
        ...(entryObj.enabled !== undefined ? { enabled: Boolean(entryObj.enabled) } : {}),
        ...(cleanUrl !== undefined ? { url: cleanUrl } : {}),
      };
    }
    validated.socialLinks = validatedSocial;
  }
  if (patch.builderSections !== undefined) {
    validated.builderSections = validateThemeBuilderSections(patch.builderSections);
  }

  const optionalColorFields = [
    'textColor',
    'mutedTextColor',
    'navBgColor',
    'navTextColor',
    'navActiveColor',
    'navCtaBgColor',
    'navCtaTextColor',
    'heroTitleColor',
    'heroTaglineColor',
    'heroBodyColor',
    'heroAccentGradientFrom',
    'heroAccentGradientTo',
    'heroOverlayColor',
    'heroBadgeBgColor',
    'heroBadgeTextColor',
    'heroPrimaryCtaBgColor',
    'heroPrimaryCtaTextColor',
    'heroSecondaryCtaTextColor',
    'sectionHeadingColor',
    'sectionBodyColor',
    'cardBgColor',
    'cardTextColor',
    'cardBorderColor',
    'footerBgColor',
    'footerTextColor',
    'footerAccentColor',
  ] as const;

  for (const field of optionalColorFields) {
    const rawVal = patch[field];
    if (rawVal === undefined) continue;
    const clean = String(rawVal || '').trim();
    if (clean && !isValidHexColor(clean)) {
      throw new Error(`${field} must be a valid hex color.`);
    }
    validated[field] = clean;
  }

  if (patch.navStyle !== undefined) {
    if (!['solid', 'transparent-overlay', 'glass'].includes(patch.navStyle)) {
      throw new Error('Invalid header navigation style.');
    }
    validated.navStyle = patch.navStyle;
  }
  if (patch.heroHeightMode !== undefined) {
    if (!['standard', 'compact', 'fullscreen'].includes(patch.heroHeightMode)) {
      throw new Error('Invalid hero height mode.');
    }
    validated.heroHeightMode = patch.heroHeightMode;
  }
  if (patch.heroOverlayOpacity !== undefined) {
    const num = Number(patch.heroOverlayOpacity);
    if (!Number.isFinite(num)) throw new Error('heroOverlayOpacity must be a valid number.');
    validated.heroOverlayOpacity = Math.min(95, Math.max(0, Math.round(num)));
  }
  if (patch.heroNoiseTexture !== undefined) {
    validated.heroNoiseTexture = Boolean(patch.heroNoiseTexture);
  }
  if (patch.heroAccentLine !== undefined) {
    validated.heroAccentLine = String(patch.heroAccentLine || '').trim().slice(0, 140);
  }
  if (patch.heroPrimaryCtaHref !== undefined) {
    const clean = String(patch.heroPrimaryCtaHref || '').trim();
    if (clean && !isSafeBuilderMediaOrLinkUrl(clean, true)) {
      throw new Error('Hero primary CTA link URL is invalid or unsafe.');
    }
    validated.heroPrimaryCtaHref = clean;
  }
  if (patch.heroSecondaryCtaHref !== undefined) {
    const clean = String(patch.heroSecondaryCtaHref || '').trim();
    if (clean && !isSafeBuilderMediaOrLinkUrl(clean, true)) {
      throw new Error('Hero secondary CTA link URL is invalid or unsafe.');
    }
    validated.heroSecondaryCtaHref = clean;
  }
  if (patch.heroSecondaryCtaVariant !== undefined) {
    if (!['outline', 'hand-drawn'].includes(patch.heroSecondaryCtaVariant)) {
      throw new Error('Invalid secondary CTA style.');
    }
    validated.heroSecondaryCtaVariant = patch.heroSecondaryCtaVariant;
  }
  if (patch.footerOrganizerNote !== undefined) {
    validated.footerOrganizerNote = String(patch.footerOrganizerNote || '').trim().slice(0, 240);
  }
  if (patch.galleryLayout !== undefined) {
    if (!['grid', 'masonry'].includes(patch.galleryLayout)) {
      throw new Error('Invalid gallery layout.');
    }
    validated.galleryLayout = patch.galleryLayout;
  }
  if (patch.sectionOrder !== undefined) {
    if (!Array.isArray(patch.sectionOrder)) {
      throw new Error('sectionOrder must be an array.');
    }
    const deduped: PublicSectionKey[] = [];
    for (const key of patch.sectionOrder) {
      if (PUBLIC_SECTION_KEYS.includes(key as PublicSectionKey) && !deduped.includes(key as PublicSectionKey)) {
        deduped.push(key as PublicSectionKey);
      }
    }
    validated.sectionOrder = deduped;
  }
  if (patch.sectionStyles !== undefined) {
    if (!patch.sectionStyles || typeof patch.sectionStyles !== 'object' || Array.isArray(patch.sectionStyles)) {
      throw new Error('sectionStyles must be an object.');
    }
    const secStyles: Partial<Record<PublicSectionKey, BuiltInSectionStyleConfig>> = {};
    const styleColorFields = [
      'backgroundColor',
      'gradientEndColor',
      'textColor',
      'mutedTextColor',
      'cardBgColor',
      'cardTextColor',
      'cardBorderColor',
      'accentColor',
    ] as const;
    for (const key of PUBLIC_SECTION_KEYS) {
      const rawEntry = (patch.sectionStyles as Record<string, unknown>)[key];
      if (!rawEntry || typeof rawEntry !== 'object' || Array.isArray(rawEntry)) continue;
      const src = rawEntry as Record<string, unknown>;
      const cleanEntry: BuiltInSectionStyleConfig = {};
      for (const colorKey of styleColorFields) {
        if (src[colorKey] === undefined) continue;
        const val = String(src[colorKey] || '').trim();
        if (val && !isValidHexColor(val)) {
          throw new Error(`Section "${key}" ${colorKey} must be a valid hex color.`);
        }
        cleanEntry[colorKey] = val;
      }
      if (src.eyebrow !== undefined) cleanEntry.eyebrow = String(src.eyebrow || '').trim().slice(0, 80);
      if (src.heading !== undefined) cleanEntry.heading = String(src.heading || '').trim().slice(0, 120);
      if (src.subtitle !== undefined) cleanEntry.subtitle = String(src.subtitle || '').trim().slice(0, 220);
      secStyles[key] = cleanEntry;
    }
    validated.sectionStyles = secStyles;
  }
  if (patch.stageDescriptions !== undefined) {
    if (!patch.stageDescriptions || typeof patch.stageDescriptions !== 'object' || Array.isArray(patch.stageDescriptions)) {
      throw new Error('stageDescriptions must be an object.');
    }
    const cleanStages: Record<string, StageEditorialDetail> = {};
    for (const [rawId, rawDetail] of Object.entries(patch.stageDescriptions).slice(0, 32)) {
      const id = String(rawId || '').trim().slice(0, 80);
      if (!id || !rawDetail || typeof rawDetail !== 'object' || Array.isArray(rawDetail)) continue;
      cleanStages[id] = {
        ...(rawDetail.subtitle !== undefined ? { subtitle: String(rawDetail.subtitle || '').trim().slice(0, 100) } : {}),
        ...(rawDetail.description !== undefined ? { description: String(rawDetail.description || '').trim().slice(0, 400) } : {}),
      };
    }
    validated.stageDescriptions = cleanStages;
  }

  return validated;
}

function isSafeBuilderMediaOrLinkUrl(value: string, allowAnchorAndRelative: boolean): boolean {
  const clean = value.trim();
  if (!clean) return true;
  if (clean.length > 2048) return false;
  if (allowAnchorAndRelative && (clean.startsWith('#') || (clean.startsWith('/') && !clean.startsWith('//')))) {
    return true;
  }
  if (!allowAnchorAndRelative && clean.startsWith('/') && !clean.startsWith('//')) {
    return true;
  }
  try {
    const parsed = new URL(clean);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function validateThemeBuilderSections(input: unknown): ThemeBuilderSection[] {
  if (!Array.isArray(input)) {
    throw new Error('Validation Error: builderSections must be an array.');
  }
  if (input.length > 24) {
    throw new Error('Validation Error: Maximum 24 builder sections allowed.');
  }

  const allowedTypes: readonly ThemeBuilderWidgetType[] = [
    'heading',
    'text',
    'image',
    'button',
    'spacer',
    'video',
    'feature-card',
    'countdown',
    'badge',
    'divider',
  ];

  return input.map((rawSec, secIdx) => {
    if (!rawSec || typeof rawSec !== 'object') {
      throw new Error(`Validation Error: Builder section #${secIdx + 1} is invalid.`);
    }
    const sec = rawSec as Partial<ThemeBuilderSection>;
    const id = String(sec.id || `sec-${secIdx + 1}`).trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    if (!id) throw new Error('Validation Error: Section ID is required.');
    const title = String(sec.title || `Container ${secIdx + 1}`).trim().slice(0, 80);
    const placement: ThemeBuilderSectionPlacement = BUILDER_SECTION_PLACEMENTS.includes(
      sec.placement as ThemeBuilderSectionPlacement
    )
      ? (sec.placement as ThemeBuilderSectionPlacement)
      : 'after-hero';
    const columns: 1 | 2 | 3 = sec.columns === 2 || sec.columns === 3 ? sec.columns : 1;

    for (const colorProp of ['backgroundColor', 'gradientEndColor', 'textColor', 'borderColor'] as const) {
      const colorVal = sec[colorProp];
      if (colorVal && !isValidHexColor(colorVal)) {
        throw new Error(`Validation Error: Section "${title}" ${colorProp} must be a valid hex color.`);
      }
    }
    if (sec.backgroundImageUrl && !isSafeBuilderMediaOrLinkUrl(sec.backgroundImageUrl, false)) {
      throw new Error(`Validation Error: Section "${title}" contains an unsafe or invalid backgroundImageUrl.`);
    }

    const rawWidgets = Array.isArray(sec.widgets) ? sec.widgets : [];
    if (rawWidgets.length > 30) {
      throw new Error(`Validation Error: Section "${title}" exceeds 30 widgets.`);
    }

    const widgets: ThemeBuilderWidget[] = rawWidgets.map((rawW, wIdx) => {
      if (!rawW || typeof rawW !== 'object') {
        throw new Error(`Validation Error: Widget #${wIdx + 1} in "${title}" is invalid.`);
      }
      const w = rawW as Partial<ThemeBuilderWidget>;
      const wId = String(w.id || `w-${secIdx + 1}-${wIdx + 1}`)
        .trim()
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 64);
      if (!wId) throw new Error('Validation Error: Widget ID is required.');

      const type: ThemeBuilderWidgetType = allowedTypes.includes(w.type as ThemeBuilderWidgetType)
        ? (w.type as ThemeBuilderWidgetType)
        : 'text';

      for (const colorProp of ['textColor', 'backgroundColor', 'borderColor'] as const) {
        const colorVal = w[colorProp];
        if (colorVal && !isValidHexColor(colorVal)) {
          throw new Error(`Validation Error: Widget "${wId}" ${colorProp} must be a valid hex color.`);
        }
      }
      if (w.imageUrl && !isSafeBuilderMediaOrLinkUrl(w.imageUrl, false)) {
        throw new Error(`Validation Error: Widget "${wId}" contains an unsafe or invalid imageUrl.`);
      }
      if (w.href && !isSafeBuilderMediaOrLinkUrl(w.href, true)) {
        throw new Error(`Validation Error: Widget "${wId}" contains an unsafe or invalid button URL.`);
      }
      const cleanVideoUrl = w.videoUrl !== undefined ? String(w.videoUrl || '').trim() : undefined;
      if (cleanVideoUrl && !parseSafeVideoEmbedUrl(cleanVideoUrl)) {
        throw new Error(`Validation Error: Widget "${wId}" videoUrl must be a valid YouTube or Vimeo URL.`);
      }

      const localizedText: Partial<Record<FestivalLocale, string>> = {};
      if (w.localizedText && typeof w.localizedText === 'object') {
        for (const loc of SUPPORTED_FESTIVAL_LOCALES) {
          const val = w.localizedText[loc];
          if (typeof val === 'string' && val.trim()) {
            localizedText[loc] = val.trim().slice(0, 1000);
          }
        }
      }

      let animation: WidgetAnimationConfig | undefined;
      if (w.animation && typeof w.animation === 'object') {
        const preset: WidgetAnimationPreset = WIDGET_ANIMATION_PRESETS.includes(
          w.animation.preset as WidgetAnimationPreset
        )
          ? (w.animation.preset as WidgetAnimationPreset)
          : 'none';
        const durationMs = Math.min(8000, Math.max(200, Number(w.animation.durationMs) || 800));
        const delayMs = Math.min(5000, Math.max(0, Number(w.animation.delayMs) || 0));
        const iteration = w.animation.iteration === 'infinite' ? 'infinite' : 'once';
        animation = { preset, durationMs, delayMs, iteration };
      }

      const align = w.align === 'left' || w.align === 'right' ? w.align : 'center';
      const fontSize = (['xs', 'sm', 'base', 'lg', 'xl', '2xl', '3xl', '4xl'] as const).includes(
        w.fontSize as NonNullable<ThemeBuilderWidget['fontSize']>
      )
        ? w.fontSize
        : 'base';
      const fontWeight = (['400', '600', '700', '800'] as const).includes(
        w.fontWeight as NonNullable<ThemeBuilderWidget['fontWeight']>
      )
        ? w.fontWeight
        : '600';
      const headingTag = w.headingTag === 'h1' || w.headingTag === 'h3' ? w.headingTag : 'h2';
      const borderRadius = (['none', 'md', 'xl', 'full'] as const).includes(
        w.borderRadius as NonNullable<ThemeBuilderWidget['borderRadius']>
      )
        ? w.borderRadius
        : 'md';
      const padding = (['none', 'sm', 'md', 'lg'] as const).includes(
        w.padding as NonNullable<ThemeBuilderWidget['padding']>
      )
        ? w.padding
        : 'sm';

      return {
        id: wId,
        type,
        visible: w.visible !== false,
        align,
        ...(w.text !== undefined ? { text: String(w.text).slice(0, 1000) } : {}),
        ...(Object.keys(localizedText).length > 0 ? { localizedText } : {}),
        headingTag,
        ...(w.fontFamily ? { fontFamily: String(w.fontFamily).trim().slice(0, 64) } : {}),
        fontSize,
        fontWeight,
        ...(w.textColor ? { textColor: w.textColor.trim() } : {}),
        ...(w.backgroundColor ? { backgroundColor: w.backgroundColor.trim() } : {}),
        ...(w.borderColor ? { borderColor: w.borderColor.trim() } : {}),
        ...(w.textGradient ? { textGradient: true } : {}),
        padding,
        ...(w.imageUrl ? { imageUrl: w.imageUrl.trim() } : {}),
        ...(w.imageAlt !== undefined ? { imageAlt: String(w.imageAlt).trim().slice(0, 150) } : {}),
        ...(w.imageWidthPct !== undefined
          ? { imageWidthPct: Math.min(100, Math.max(15, Number(w.imageWidthPct) || 100)) }
          : {}),
        ...(w.imageMaxHeightPx !== undefined
          ? { imageMaxHeightPx: Math.min(900, Math.max(40, Number(w.imageMaxHeightPx) || 320)) }
          : {}),
        objectFit: w.objectFit === 'cover' ? 'cover' : 'contain',
        borderRadius,
        dropShadow: Boolean(w.dropShadow),
        ...(w.href ? { href: w.href.trim() } : {}),
        buttonVariant:
          w.buttonVariant === 'outline' || w.buttonVariant === 'glow' ? w.buttonVariant : 'solid',
        ...(cleanVideoUrl ? { videoUrl: cleanVideoUrl } : {}),
        ...(w.videoTitle !== undefined ? { videoTitle: String(w.videoTitle).trim().slice(0, 160) } : {}),
        ...(w.videoBadge !== undefined ? { videoBadge: String(w.videoBadge).trim().slice(0, 40) } : {}),
        ...(w.isLiveBadge ? { isLiveBadge: true } : {}),
        ...(w.eyebrow !== undefined ? { eyebrow: String(w.eyebrow).trim().slice(0, 80) } : {}),
        ...(w.subtitle !== undefined ? { subtitle: String(w.subtitle).trim().slice(0, 140) } : {}),
        ...(w.ctaLabel !== undefined ? { ctaLabel: String(w.ctaLabel).trim().slice(0, 48) } : {}),
        ...(w.cardLayout === 'horizontal' ? { cardLayout: 'horizontal' as const } : {}),
        ...(w.targetDate !== undefined ? { targetDate: String(w.targetDate).trim().slice(0, 32) } : {}),
        ...(w.countdownLabel !== undefined ? { countdownLabel: String(w.countdownLabel).trim().slice(0, 100) } : {}),
        ...(w.spacerHeightPx !== undefined
          ? { spacerHeightPx: Math.min(240, Math.max(8, Number(w.spacerHeightPx) || 32)) }
          : {}),
        ...(animation ? { animation } : {}),
      };
    });

    return {
      id,
      title,
      placement,
      columns,
      visible: sec.visible !== false,
      ...(sec.backgroundColor ? { backgroundColor: sec.backgroundColor.trim() } : {}),
      ...(sec.gradientEndColor ? { gradientEndColor: sec.gradientEndColor.trim() } : {}),
      ...(sec.textColor ? { textColor: sec.textColor.trim() } : {}),
      ...(sec.borderColor ? { borderColor: sec.borderColor.trim() } : {}),
      ...(sec.backgroundImageUrl ? { backgroundImageUrl: sec.backgroundImageUrl.trim() } : {}),
      maxWidth: (['narrow', 'medium', 'wide', 'full'] as const).includes(
        sec.maxWidth as NonNullable<ThemeBuilderSection['maxWidth']>
      )
        ? sec.maxWidth
        : 'wide',
      ...(sec.animateOnScroll ? { animateOnScroll: true } : {}),
      borderRadius: (['none', 'md', 'xl', '2xl'] as const).includes(
        sec.borderRadius as NonNullable<ThemeBuilderSection['borderRadius']>
      )
        ? sec.borderRadius
        : 'xl',
      padding: (['sm', 'md', 'lg'] as const).includes(
        sec.padding as NonNullable<ThemeBuilderSection['padding']>
      )
        ? sec.padding
        : 'md',
      gap: (['sm', 'md', 'lg'] as const).includes(
        sec.gap as NonNullable<ThemeBuilderSection['gap']>
      )
        ? sec.gap
        : 'md',
      widgets,
    };
  });
}

export function isPublicSectionEnabled(
  theme: Pick<PublicThemeSettings, 'publicSections' | 'showHouseChampionshipLeaderboard'>,
  section: PublicSectionKey
): boolean {
  const override = theme.publicSections?.[section];
  if (typeof override === 'boolean') return override;
  if (section === 'championship' && typeof theme.showHouseChampionshipLeaderboard === 'boolean') {
    return theme.showHouseChampionshipLeaderboard;
  }
  return DEFAULT_PUBLIC_SECTIONS[section];
}

export function resolveLocalizedThemeText(
  theme: Pick<PublicThemeSettings, 'festivalName' | 'institutionName' | 'location' | 'tagline' | 'heroBannerText' | 'defaultLocale' | 'localizedContent'>,
  locale?: FestivalLocale
): Required<LocalizedThemeContent> {
  const targetLocale = locale ?? theme.defaultLocale ?? 'en';
  const targetOverride = theme.localizedContent?.[targetLocale];
  const defaultOverride = theme.defaultLocale ? theme.localizedContent?.[theme.defaultLocale] : undefined;

  return {
    festivalName: targetOverride?.festivalName || defaultOverride?.festivalName || theme.festivalName || '',
    institutionName: targetOverride?.institutionName || defaultOverride?.institutionName || theme.institutionName || '',
    location: targetOverride?.location || defaultOverride?.location || theme.location || '',
    tagline: targetOverride?.tagline || defaultOverride?.tagline || theme.tagline || '',
    heroBannerText: targetOverride?.heroBannerText || defaultOverride?.heroBannerText || theme.heroBannerText || '',
  };
}

export function validateScoringProfile(profile: ScoringProfileSettings): ScoringProfileSettings {
  if (!profile.id?.trim()) throw new Error('Scoring profile ID is required.');
  if (!profile.name?.trim()) throw new Error('Scoring profile name is required.');
  if (!Number.isInteger(profile.version) || profile.version < 1) {
    throw new Error('Scoring profile version must be a positive integer.');
  }

  const validGrades: Array<Exclude<ScoringGrade, 'NO_GRADE'>> = ['A+', 'A', 'B', 'C'];
  const allGrades: ScoringGrade[] = ['A+', 'A', 'B', 'C', 'NO_GRADE'];
  const positions: ScoringNormalizedPosition[] = [1, 2, 3, 'NO_PRIZE'];

  if (profile.useGrades) {
    if (!Array.isArray(profile.gradeBoundaries) || profile.gradeBoundaries.length === 0) {
      throw new Error('At least one grade boundary is required when grading is enabled.');
    }
    const seen = new Set<string>();
    let prevMin = 101;
    for (const rule of profile.gradeBoundaries) {
      if (!validGrades.includes(rule.grade)) {
        throw new Error(`Invalid grade boundary label: ${String(rule.grade)}`);
      }
      if (seen.has(rule.grade)) {
        throw new Error(`Duplicate grade boundary: ${rule.grade}`);
      }
      seen.add(rule.grade);
      if (typeof rule.minPercentage !== 'number' || !Number.isFinite(rule.minPercentage) || rule.minPercentage < 0 || rule.minPercentage > 100) {
        throw new Error(`Invalid minPercentage for grade ${rule.grade}: ${rule.minPercentage}`);
      }
      if (rule.minPercentage >= prevMin) {
        throw new Error('Grade boundaries must be ordered strictly descending by minPercentage.');
      }
      prevMin = rule.minPercentage;
    }
  }

  for (const compType of ['SOLO', 'GROUP'] as const) {
    const typeMatrix = profile.pointsMatrix?.[compType];
    if (!typeMatrix) throw new Error(`Missing pointsMatrix for competition type ${compType}.`);
    for (const grade of allGrades) {
      const row = typeMatrix[grade];
      if (!row) throw new Error(`Missing pointsMatrix row for (${compType}, ${grade}).`);
      for (const pos of positions) {
        const pts = row[pos];
        if (typeof pts !== 'number' || !Number.isFinite(pts) || pts < 0) {
          throw new Error(`Invalid points value at (${compType}, ${grade}, ${String(pos)}): ${String(pts)}`);
        }
      }
    }
  }

  const allowedTieBreakers: readonly TieBreakerPolicy[] = [
    'SHARED_DENSE_RANK',
    'STANDARD_COMPETITION_RANK',
    'PRIMARY_CRITERION_TIEBREAK',
    'MANUAL_ADMIN_OVERRIDE',
  ];
  if (!allowedTieBreakers.includes(profile.tieBreakerPolicy)) {
    throw new Error(`Invalid tieBreakerPolicy: ${String(profile.tieBreakerPolicy)}`);
  }

  return profile;
}

export function validateChampionshipDivisions(divisions: ChampionshipDivisionConfig[]): ChampionshipDivisionConfig[] {
  if (!Array.isArray(divisions) || divisions.length === 0) {
    throw new Error('At least one championship division is required.');
  }
  const seenIds = new Set<string>();
  return divisions.map(division => {
    const id = division.id.trim().toUpperCase().replace(/[^A-Z0-9_]+/g, '_');
    const label = division.label.trim();
    if (!id || !label) throw new Error('Each championship division requires a non-empty id and label.');
    if (seenIds.has(id)) throw new Error(`Duplicate championship division id: ${id}`);
    seenIds.add(id);
    const categoryNames = (division.categoryNames || []).map(c => c.trim()).filter(Boolean);
    if (categoryNames.length === 0) {
      throw new Error(`Championship division "${label}" must map to at least one category name.`);
    }
    return {
      id,
      label,
      categoryNames,
      ...(division.aliases?.length ? { aliases: division.aliases.map(a => a.trim()).filter(Boolean) } : {}),
    };
  });
}

export function projectPublicThemeFromProfile(
  profile: FestivalProfileSettings,
  existingTheme: PublicThemeSettings
): PublicThemeSettings {
  return {
    ...existingTheme,
    festivalName: profile.festivalName,
    institutionName: profile.institutionName,
    year: profile.year,
    festivalStartDate: profile.festivalStartDate,
    festivalEndDate: profile.festivalEndDate,
    timezone: profile.timezone,
    defaultLocale: profile.defaultLocale,
    enabledLocales: [...profile.enabledLocales],
  };
}
