/**
 * Platform & Multi-Festival Configuration Schemas and Validators.
 *
 * Keeps INSPIRATH compatibility intact while providing typed, schema-versioned
 * configuration contracts for multi-festival installations, localized public
 * themes (en/ml/ar), public section toggles, and configurable scoring profiles.
 */

import type {
  CompetitionType,
  FestivalLocale,
  FestivalRecord,
  LocalizedThemeContent,
  PublicSectionKey,
  PublicThemeSettings,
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

  return validated;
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
  theme: Pick<PublicThemeSettings, 'festivalName' | 'institutionName' | 'tagline' | 'heroBannerText' | 'defaultLocale' | 'localizedContent'>,
  locale?: FestivalLocale
): Required<LocalizedThemeContent> {
  const targetLocale = locale ?? theme.defaultLocale ?? 'en';
  const targetOverride = theme.localizedContent?.[targetLocale];
  const defaultOverride = theme.defaultLocale ? theme.localizedContent?.[theme.defaultLocale] : undefined;

  return {
    festivalName: targetOverride?.festivalName || defaultOverride?.festivalName || theme.festivalName || '',
    institutionName: targetOverride?.institutionName || defaultOverride?.institutionName || theme.institutionName || '',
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
