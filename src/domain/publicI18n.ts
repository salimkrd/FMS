import {
  DEFAULT_PUBLIC_SECTIONS,
  SUPPORTED_FESTIVAL_LOCALES,
  isValidFestivalLocale,
  isValidHexColor,
} from '@/domain/platformConfig';
import type { FestivalLocale, PublicSectionKey, PublicThemeSettings } from '@/types/fest';

export interface LocaleMeta {
  code: FestivalLocale;
  label: string;
  nativeLabel: string;
  dir: 'ltr' | 'rtl';
}

export const FESTIVAL_LOCALE_META: Record<FestivalLocale, LocaleMeta> = {
  en: { code: 'en', label: 'English', nativeLabel: 'English', dir: 'ltr' },
  ml: { code: 'ml', label: 'Malayalam', nativeLabel: 'മലയാളം', dir: 'ltr' },
  ar: { code: 'ar', label: 'Arabic', nativeLabel: 'العربية', dir: 'rtl' },
};

export interface ColorThemePreset {
  id: string;
  name: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
}

export const CURATED_COLOR_PRESETS: readonly ColorThemePreset[] = [
  {
    id: 'royal-ruby',
    name: 'Royal Ruby & Gold',
    primaryColor: '#86152C',
    secondaryColor: '#BA1912',
    accentColor: '#FDBF0F',
  },
  {
    id: 'sapphire-amber',
    name: 'Sapphire & Amber',
    primaryColor: '#1E3A8A',
    secondaryColor: '#2563EB',
    accentColor: '#F59E0B',
  },
  {
    id: 'emerald-gold',
    name: 'Emerald & Crescent Gold',
    primaryColor: '#064E3B',
    secondaryColor: '#059669',
    accentColor: '#FBBF24',
  },
  {
    id: 'plum-rose',
    name: 'Royal Plum & Coral',
    primaryColor: '#4C1D95',
    secondaryColor: '#7C3AED',
    accentColor: '#FB7185',
  },
  {
    id: 'slate-teal',
    name: 'Midnight Slate & Sky',
    primaryColor: '#0F172A',
    secondaryColor: '#0D9488',
    accentColor: '#38BDF8',
  },
];

export const PUBLIC_SECTION_LABELS: Record<PublicSectionKey, { title: string; description: string }> = {
  hero: {
    title: 'Hero Banner',
    description: 'Festival title banner, dates badge, and primary action buttons',
  },
  championship: {
    title: 'House Championship Standings',
    description: 'Team leaderboard rankings and points standings across public portals',
  },
  results: {
    title: 'Results Console & Latest Results',
    description: 'Quick Competition Result Finder and published result scorecards',
  },
  schedule: {
    title: 'Live & Upcoming Schedule',
    description: 'Stage schedule cards synced from the festival timetable',
  },
  topScorers: {
    title: 'Individual Top Scorers',
    description: 'Top-performing participants ranked across ratified results',
  },
  posters: {
    title: 'Official Result Posters',
    description: 'Released poster showcase & quick link to poster studio downloads',
  },
  gallery: {
    title: 'Festival Photo Gallery',
    description: 'Highlights and published gallery moments preview',
  },
  directory: {
    title: 'Results Directory Banner',
    description: 'Full-archive callout banner linking to the complete directory',
  },
};

export interface PublicTranslations {
  navHome: string;
  navGallery: string;
  navDirectory: string;
  navChampionship: string;
  navPosters: string;
  participantLogin: string;
  customizeTheme: string;
  languageLabel: string;
  exploreResults: string;
  teamChampionship: string;
  venuePending: string;
  datesPending: string;
  ratifiedPortal: string;
  resultsAndStandings: string;
  officialLiveStanding: string;
  houseStandings: string;
  viewAllTeams: string;
  quickResultFinder: string;
  instantTabulation: string;
  finderHelp: string;
  categoryDivision: string;
  allCategories: string;
  competitionEvent: string;
  allRatifiedEvents: string;
  finderPlaceholder: string;
  lookupButton: string;
  matchedRecord: string;
  publishedBadge: string;
  noMatchingRecord: string;
  noMatchingHint: string;
  finderPrompt: string;
  latestResultsEyebrow: string;
  latestResultsTitle: string;
  latestResultsSubtitle: string;
  allEventsTab: string;
  noResultsTitle: string;
  viewAllResults: string;
  scheduleSectionTitle: string;
  scheduleSectionSubtitle: string;
  topScorersSectionTitle: string;
  topScorersSectionSubtitle: string;
  postersSectionTitle: string;
  postersSectionSubtitle: string;
  openPostersGallery: string;
  gallerySectionTitle: string;
  gallerySectionSubtitle: string;
  openPhotoGallery: string;
  directoryBannerEyebrow: string;
  directoryBannerTitle: string;
  directoryBannerDesc: string;
  openDirectory: string;
  rankLabel: string;
  pointsLabel: string;
  gradeLabel: string;
  fullResultLabel: string;
  publishedLabel: string;
  allRightsReserved: string;
  loadingText: string;
}

export const PUBLIC_I18N: Record<FestivalLocale, PublicTranslations> = {
  en: {
    navHome: 'HOME',
    navGallery: 'GALLERY',
    navDirectory: 'RESULTS DIRECTORY',
    navChampionship: 'TEAM CHAMPIONSHIP',
    navPosters: 'POSTERS',
    participantLogin: 'Participant Login',
    customizeTheme: 'Customize Theme',
    languageLabel: 'Language',
    exploreResults: 'Explore Results',
    teamChampionship: 'Team Championship',
    venuePending: 'Venue details to be announced',
    datesPending: 'Dates not configured',
    ratifiedPortal: 'Ratified Tabulation Portal',
    resultsAndStandings: 'Results & Standings Console',
    officialLiveStanding: 'Official Live Standing',
    houseStandings: 'House Championship Standings',
    viewAllTeams: 'View All Teams',
    quickResultFinder: 'Quick Competition Result Finder',
    instantTabulation: 'Instant Tabulation',
    finderHelp: 'Filter ratified scores by festival category, competition event, or candidate bib number:',
    categoryDivision: 'Category Division',
    allCategories: 'All Categories',
    competitionEvent: 'Competition Event',
    allRatifiedEvents: 'All Ratified Events',
    finderPlaceholder: 'Search Candidate Name, Bib # (e.g., 112), or Team...',
    lookupButton: 'Lookup',
    matchedRecord: 'Matched Ratified Record',
    publishedBadge: 'Published',
    noMatchingRecord: 'No Matching Ratified Record Found',
    noMatchingHint: 'Check the bib number or candidate name, or ensure the event result is published.',
    finderPrompt: 'Enter candidate name or bib above, or select a category and event to lookup results.',
    latestResultsEyebrow: 'Official Convocation Tabulation',
    latestResultsTitle: 'Latest Competition Results',
    latestResultsSubtitle: 'Authenticated scorecards ratified by the festival jury across active categories.',
    allEventsTab: 'All Events',
    noResultsTitle: 'No Ratified Results Published Yet',
    viewAllResults: 'View All Published Results',
    scheduleSectionTitle: 'Stage Schedule & Live Events',
    scheduleSectionSubtitle: 'Live and upcoming stage performances across festival venues.',
    topScorersSectionTitle: 'Top Individual Scorers',
    topScorersSectionSubtitle: 'Leading contestants ranked by points accumulated in published events.',
    postersSectionTitle: 'Official Result Posters',
    postersSectionSubtitle: 'Download shareable winner posters styled for your competition results.',
    openPostersGallery: 'Open Posters Studio',
    gallerySectionTitle: 'Festival Photo Gallery',
    gallerySectionSubtitle: 'Highlights, moments, and stage highlights curated by festival media.',
    openPhotoGallery: 'Open Full Gallery',
    directoryBannerEyebrow: 'Official Published Results',
    directoryBannerTitle: 'Explore the Results Directory',
    directoryBannerDesc: 'Browse officially published competition results, view awarded grades, and access released result posters.',
    openDirectory: 'Open Results Directory',
    rankLabel: 'Rank',
    pointsLabel: 'Points',
    gradeLabel: 'Grade',
    fullResultLabel: 'Full Result',
    publishedLabel: 'Published',
    allRightsReserved: 'All rights reserved.',
    loadingText: 'Loading…',
  },
  ml: {
    navHome: 'ഹോം',
    navGallery: 'ഗാലറി',
    navDirectory: 'ഫലങ്ങൾ',
    navChampionship: 'ചാമ്പ്യൻഷിപ്പ്',
    navPosters: 'പോസ്റ്ററുകൾ',
    participantLogin: 'പാർട്ടിസിപ്പന്റ് ലോഗിൻ',
    customizeTheme: 'തീം ക്രമീകരിക്കുക',
    languageLabel: 'ഭാഷ',
    exploreResults: 'ഫലങ്ങൾ കാണുക',
    teamChampionship: 'ടീം ചാമ്പ്യൻഷിപ്പ്',
    venuePending: 'വേദി വിവരങ്ങൾ ഉടൻ അറിയിക്കും',
    datesPending: 'തീയതി നിശ്ചയിച്ചിട്ടില്ല',
    ratifiedPortal: 'ഔദ്യോഗിക ഫലപ്രഖ്യാപന പോർട്ടൽ',
    resultsAndStandings: 'ഫലങ്ങളും പോയിന്റ് നിലയും',
    officialLiveStanding: 'തത്സമയ പോയിന്റ് നില',
    houseStandings: 'ടീം ചാമ്പ്യൻഷിപ്പ് നില',
    viewAllTeams: 'എല്ലാ ടീമുകളും',
    quickResultFinder: 'വേഗത്തിൽ ഫലം തിരയുക',
    instantTabulation: 'തത്സമയ തിരച്ചിൽ',
    finderHelp: 'കാറ്റഗറി, മത്സര ഇനം, അല്ലെങ്കിൽ ബിബ് നമ്പർ ഉപയോഗിച്ച് പ്രസിദ്ധീകരിച്ച ഫലങ്ങൾ തിരയുക:',
    categoryDivision: 'വിഭാഗം (Category)',
    allCategories: 'എല്ലാ വിഭാഗങ്ങളും',
    competitionEvent: 'മത്സര ഇനം',
    allRatifiedEvents: 'എല്ലാ ഇനങ്ങളും',
    finderPlaceholder: 'പേര്, ബിബ് നമ്പർ (#112), അല്ലെങ്കിൽ ടീം നൽകുക...',
    lookupButton: 'തിരയുക',
    matchedRecord: 'തിരഞ്ഞെടുത്ത ഫലം',
    publishedBadge: 'പ്രസിദ്ധീകരിച്ചു',
    noMatchingRecord: 'അനുയോജ്യമായ ഫലം കണ്ടെത്തിയില്ല',
    noMatchingHint: 'ബിബ് നമ്പറോ പേരോ പരിശോധിക്കുക, അല്ലെങ്കിൽ ഫലം പ്രസിദ്ധീകരിച്ചിട്ടുണ്ടെന്ന് ഉറപ്പാക്കുക.',
    finderPrompt: 'ഫലം കാണാൻ പേരോ ബിബ് നമ്പറോ നൽകുക അല്ലെങ്കിൽ മുകളിലുള്ള ലിസ്റ്റിൽ നിന്ന് തിരഞ്ഞെടുക്കുക.',
    latestResultsEyebrow: 'ഔദ്യോഗിക ജൂറി ഫലപ്രഖ്യാപനം',
    latestResultsTitle: 'ഏറ്റവും പുതിയ മത്സര ഫലങ്ങൾ',
    latestResultsSubtitle: 'എല്ലാ വിഭാഗങ്ങളിലെയും അംഗീകൃത ജൂറി പാനൽ പ്രസിദ്ധീകരിച്ച ഫലങ്ങൾ.',
    allEventsTab: 'എല്ലാ ഇനങ്ങളും',
    noResultsTitle: 'ഫലങ്ങൾ ഇതുവരെ പ്രസിദ്ധീകരിച്ചിട്ടില്ല',
    viewAllResults: 'എല്ലാ ഫലങ്ങളും കാണുക',
    scheduleSectionTitle: 'സ്റ്റേജ് ഷെഡ്യൂളും തത്സമയ ഇനങ്ങളും',
    scheduleSectionSubtitle: 'വേദികളിൽ നടക്കുന്നതും വരാനിരിക്കുന്നതുമായ മത്സര സമയം.',
    topScorersSectionTitle: 'മികച്ച വ്യക്തിഗത താരങ്ങൾ',
    topScorersSectionSubtitle: 'പ്രസിദ്ധീകരിച്ച ഫലങ്ങളുടെ അടിസ്ഥാനത്തിൽ മുന്നിൽ നിൽക്കുന്ന മത്സരാർത്ഥികൾ.',
    postersSectionTitle: 'ഔദ്യോഗിക വിജയി പോസ്റ്ററുകൾ',
    postersSectionSubtitle: 'പ്രസിദ്ധീകരിച്ച ഓരോ ഫലത്തിനും തയ്യാറാക്കിയ പോസ്റ്ററുകൾ ഡൗൺലോഡ് ചെയ്യാം.',
    openPostersGallery: 'പോസ്റ്റർ ഗാലറി തുറക്കുക',
    gallerySectionTitle: 'ഫെസ്റ്റ് ഫോട്ടോ ഗാലറി',
    gallerySectionSubtitle: 'വേദികളിലെ മനോഹര നിമിഷങ്ങളും ഫോട്ടോകളും.',
    openPhotoGallery: 'മുഴുവൻ ഗാലറി കാണുക',
    directoryBannerEyebrow: 'ഔദ്യോഗിക ഫല ഡയറക്ടറി',
    directoryBannerTitle: 'എല്ലാ മത്സര ഫലങ്ങളും പരിശോധിക്കുക',
    directoryBannerDesc: 'പ്രസിദ്ധീകരിച്ച എല്ലാ മത്സര ഫലങ്ങളും ഗ്രേഡുകളും പോസ്റ്ററുകളും ഒരിടത്ത് കാണാം.',
    openDirectory: 'ഫല ഡയറക്ടറി തുറക്കുക',
    rankLabel: 'റാങ്ക്',
    pointsLabel: 'പോയിന്റ്',
    gradeLabel: 'ഗ്രേഡ്',
    fullResultLabel: 'പൂർണ്ണ ഫലം',
    publishedLabel: 'പ്രസിദ്ധീകരിച്ചത്',
    allRightsReserved: 'എല്ലാ അവകാശങ്ങളും നിക്ഷിപ്തം.',
    loadingText: 'ലോഡ് ചെയ്യുന്നു…',
  },
  ar: {
    navHome: 'الرئيسية',
    navGallery: 'المعرض',
    navDirectory: 'سجل النتائج',
    navChampionship: 'بطولة الفرق',
    navPosters: 'الملصقات',
    participantLogin: 'دخول المشاركين',
    customizeTheme: 'تخصيص المظهر',
    languageLabel: 'اللغة',
    exploreResults: 'استكشاف النتائج',
    teamChampionship: 'بطولة الفرق',
    venuePending: 'سيتم الإعلان عن المقر قريباً',
    datesPending: 'لم يتم تحديد التواريخ',
    ratifiedPortal: 'بوابة النتائج المعتمدة',
    resultsAndStandings: 'لوحة النتائج والترتيب العام',
    officialLiveStanding: 'الترتيب المباشر الرسمي',
    houseStandings: 'ترتيب بطولة الفرق',
    viewAllTeams: 'عرض جميع الفرق',
    quickResultFinder: 'البحث السريع عن النتائج',
    instantTabulation: 'فرز فوري',
    finderHelp: 'تصفية النتائج المعتمدة حسب الفئة أو المسابقة أو رقم المتسابق:',
    categoryDivision: 'الفئة',
    allCategories: 'جميع الفئات',
    competitionEvent: 'المسابقة',
    allRatifiedEvents: 'جميع المسابقات',
    finderPlaceholder: 'ابحث بالاسم أو الرقم التعريفي أو الفريق...',
    lookupButton: 'بحث',
    matchedRecord: 'السجل المعتمد المطابق',
    publishedBadge: 'منشور',
    noMatchingRecord: 'لم يتم العثور على نتيجة مطابقة',
    noMatchingHint: 'تأكد من الرقم أو الاسم، أو تأكد من نشر نتيجة المسابقة.',
    finderPrompt: 'أدخل اسم المتسابق أو رقمه أعلاه، أو اختر الفئة والمسابقة للعرض.',
    latestResultsEyebrow: 'الاعتماد الرسمي للجنة التحكيم',
    latestResultsTitle: 'أحدث نتائج المسابقات',
    latestResultsSubtitle: 'بطاقات الدرجات المعتمدة والمنشورة عبر جميع الفئات.',
    allEventsTab: 'جميع المسابقات',
    noResultsTitle: 'لم يتم نشر نتائج معتمدة بعد',
    viewAllResults: 'عرض جميع النتائج المنشورة',
    scheduleSectionTitle: 'جدول المسابقات والعروض',
    scheduleSectionSubtitle: 'الفعاليات الجارية والقادمة عبر منصات المهرجان.',
    topScorersSectionTitle: 'أعلى المتسابقين نقاطاً',
    topScorersSectionSubtitle: 'المشاركون الأوائل حسب النقاط المكتسبة في النتائج المنشورة.',
    postersSectionTitle: 'ملصقات النتائج الرسمية',
    postersSectionSubtitle: 'حمّل ملصقات الفائزين المصممة لكل مسابقة منشورة.',
    openPostersGallery: 'فتح استوديو الملصقات',
    gallerySectionTitle: 'معرض صور المهرجان',
    gallerySectionSubtitle: 'لقطات مميزة وتوثيق حي لفعاليات المهرجان.',
    openPhotoGallery: 'فتح المعرض الكامل',
    directoryBannerEyebrow: 'النتائج الرسمية المعتمدة',
    directoryBannerTitle: 'تصفح سجل النتائج الكامل',
    directoryBannerDesc: 'استعرض جميع النتائج المنشورة والدرجات الممنوحة وملصقات التهنئة.',
    openDirectory: 'فتح سجل النتائج',
    rankLabel: 'المركز',
    pointsLabel: 'النقاط',
    gradeLabel: 'التقدير',
    fullResultLabel: 'النتيجة الكاملة',
    publishedLabel: 'تاريخ النشر',
    allRightsReserved: 'جميع الحقوق محفوظة.',
    loadingText: 'جارٍ التحميل…',
  },
};

export function getLocaleDirection(locale: FestivalLocale): 'ltr' | 'rtl' {
  return FESTIVAL_LOCALE_META[locale]?.dir ?? 'ltr';
}

export function resolveEffectiveEnabledLocales(
  theme: Pick<PublicThemeSettings, 'defaultLocale' | 'enabledLocales'>
): FestivalLocale[] {
  const configured = Array.isArray(theme.enabledLocales)
    ? theme.enabledLocales.filter((loc): loc is FestivalLocale => isValidFestivalLocale(loc))
    : [];
  const base = configured.length > 0 ? [...configured] : [...SUPPORTED_FESTIVAL_LOCALES];
  if (theme.defaultLocale && isValidFestivalLocale(theme.defaultLocale) && !base.includes(theme.defaultLocale)) {
    base.unshift(theme.defaultLocale);
  }
  return Array.from(new Set(base));
}

export function resolveInitialFestivalLocale(
  theme: Pick<PublicThemeSettings, 'defaultLocale' | 'enabledLocales'>,
  storedLocale?: string | null
): FestivalLocale {
  const enabled = resolveEffectiveEnabledLocales(theme);
  if (storedLocale && isValidFestivalLocale(storedLocale) && enabled.includes(storedLocale)) {
    return storedLocale;
  }
  if (theme.defaultLocale && isValidFestivalLocale(theme.defaultLocale) && enabled.includes(theme.defaultLocale)) {
    return theme.defaultLocale;
  }
  return enabled[0] || 'en';
}

export function resolveLocalizedTheme(
  theme: PublicThemeSettings,
  locale: FestivalLocale
): PublicThemeSettings {
  const entry = theme.localizedContent?.[locale];
  if (!entry) return theme;
  return {
    ...theme,
    festivalName: entry.festivalName?.trim() || theme.festivalName,
    institutionName: entry.institutionName?.trim() || theme.institutionName,
    tagline: entry.tagline?.trim() || theme.tagline,
    heroBannerText: entry.heroBannerText?.trim() || theme.heroBannerText,
  };
}

export function isPublicSectionVisible(
  theme: Pick<PublicThemeSettings, 'showHouseChampionshipLeaderboard' | 'publicSections'>,
  section: PublicSectionKey
): boolean {
  if (section === 'championship') {
    return (
      theme.showHouseChampionshipLeaderboard !== false &&
      theme.publicSections?.championship !== false
    );
  }
  return theme.publicSections?.[section] !== false;
}

export function normalizePublicSections(
  theme: Pick<PublicThemeSettings, 'showHouseChampionshipLeaderboard' | 'publicSections'>
): Record<PublicSectionKey, boolean> {
  return {
    ...DEFAULT_PUBLIC_SECTIONS,
    ...(theme.publicSections || {}),
    championship: isPublicSectionVisible(theme, 'championship'),
  };
}

function hexToRgbChannels(hex: string, fallbackRgb: string): string {
  if (!isValidHexColor(hex)) return fallbackRgb;
  let clean = hex.trim().slice(1);
  if (clean.length === 3) {
    clean = clean
      .split('')
      .map((c) => c + c)
      .join('');
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some((n) => Number.isNaN(n))) return fallbackRgb;
  return `${r}, ${g}, ${b}`;
}

export interface CanvaThemeTemplate {
  id: string;
  name: string;
  description: string;
  patch: Pick<
    PublicThemeSettings,
    | 'primaryColor'
    | 'secondaryColor'
    | 'accentColor'
    | 'surfaceColor'
    | 'backgroundStyle'
    | 'cardStyle'
    | 'containerMode'
    | 'heroLayout'
    | 'containerRadius'
    | 'containerBorderStyle'
  >;
}

export const CANVA_THEME_TEMPLATES: readonly CanvaThemeTemplate[] = [
  {
    id: 'royal-stage',
    name: 'Royal Crimson Stage',
    description: 'Full-width editorial banner with warm gold accents',
    patch: {
      primaryColor: '#86152C',
      secondaryColor: '#BA1912',
      accentColor: '#FDBF0F',
      surfaceColor: '#1B090B',
      backgroundStyle: 'subtle-pattern',
      cardStyle: 'elevated',
      containerMode: 'full-bleed',
      heroLayout: 'split',
      containerRadius: 'rounded',
      containerBorderStyle: 'accent',
    },
  },
  {
    id: 'canvas-boxed-blue',
    name: 'Boxed Sapphire Canvas',
    description: 'Centered framed containers with frosted cards',
    patch: {
      primaryColor: '#1E3A8A',
      secondaryColor: '#2563EB',
      accentColor: '#F59E0B',
      surfaceColor: '#0F172A',
      backgroundStyle: 'gradient-mesh',
      cardStyle: 'glassmorphism',
      containerMode: 'boxed',
      heroLayout: 'centered',
      containerRadius: 'pill',
      containerBorderStyle: 'subtle',
    },
  },
  {
    id: 'emerald-floating',
    name: 'Floating Emerald Deck',
    description: 'Floating separated sections with crisp sharp borders',
    patch: {
      primaryColor: '#064E3B',
      secondaryColor: '#059669',
      accentColor: '#FBBF24',
      surfaceColor: '#041C15',
      backgroundStyle: 'festive-aurora',
      cardStyle: 'bordered',
      containerMode: 'floating',
      heroLayout: 'split',
      containerRadius: 'rounded',
      containerBorderStyle: 'accent',
    },
  },
  {
    id: 'plum-compact',
    name: 'Compact Editorial Plum',
    description: 'Streamlined header spotlight with minimal cards',
    patch: {
      primaryColor: '#4C1D95',
      secondaryColor: '#7C3AED',
      accentColor: '#FB7185',
      surfaceColor: '#130724',
      backgroundStyle: 'clean-white',
      cardStyle: 'minimal',
      containerMode: 'boxed',
      heroLayout: 'compact',
      containerRadius: 'sharp',
      containerBorderStyle: 'subtle',
    },
  },
];

export function buildThemeCssVariables(theme: PublicThemeSettings): Record<string, string> {
  const primary = isValidHexColor(theme.primaryColor) ? theme.primaryColor.trim() : '#86152C';
  const secondary = isValidHexColor(theme.secondaryColor) ? theme.secondaryColor.trim() : '#BA1912';
  const accent = isValidHexColor(theme.accentColor) ? theme.accentColor.trim() : '#FDBF0F';
  const surface = isValidHexColor(theme.surfaceColor) ? theme.surfaceColor.trim() : '#1B090B';
  const primaryRgb = hexToRgbChannels(primary, '134, 21, 44');
  const secondaryRgb = hexToRgbChannels(secondary, '186, 25, 18');
  const accentRgb = hexToRgbChannels(accent, '253, 191, 15');

  const radius =
    theme.containerRadius === 'sharp'
      ? '0.25rem'
      : theme.containerRadius === 'pill'
        ? '1.5rem'
        : '0.875rem';

  const borderColor =
    theme.containerBorderStyle === 'none'
      ? 'transparent'
      : theme.containerBorderStyle === 'accent'
        ? `rgba(${accentRgb}, 0.5)`
        : 'rgba(255, 255, 255, 0.14)';

  return {
    '--fest-primary': primary,
    '--fest-secondary': secondary,
    '--fest-accent': accent,
    '--fest-surface': surface,
    '--fest-primary-rgb': primaryRgb,
    '--fest-secondary-rgb': secondaryRgb,
    '--fest-accent-rgb': accentRgb,
    '--fest-radius': radius,
    '--fest-container-border': borderColor,
  };
}
