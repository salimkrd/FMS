import { DEMO_POSTER_REF_BG_DATA_URL } from '@/domain/demoPosterArtwork';
import {
  DEFAULT_PUBLIC_PAGES,
  DEFAULT_PUBLIC_SECTIONS,
} from '@/domain/platformConfig';
import { EDITORIAL_2026_THEME_PATCH } from '@/domain/publicI18n';
import {
  DEMO_FESTIVAL_NAME,
  DEMO_FESTIVAL_YEAR,
  DEMO_INSTITUTION_NAME,
} from '@/lib/demoConfig';
import type {
  GalleryAlbumId,
  GalleryStatus,
} from '@/domain/gallery';
import type {
  FestivalLocale,
  PosterConfig,
  PublicThemeSettings,
  StageEditorialDetail,
  ThemeBuilderSection,
} from '@/types/fest';

export interface DemoGallerySeedItem {
  id: string;
  albumId: GalleryAlbumId;
  title: string;
  caption: string;
  altText: string;
  imageUrl: string;
  storagePath: string;
  status: GalleryStatus;
  mimeType: string;
  fileSize: number;
}

export const DEMO_SHOWCASE_GALLERY_ITEMS: readonly DemoGallerySeedItem[] = [
  {
    id: 'demo-gallery-inauguration',
    albumId: 'inauguration',
    title: 'Grand Lamp Lighting & Inaugural Conclave',
    caption: 'Dignitaries inaugurating FESTIO Live Showcase 2026 inside the illuminated Main Auditorium.',
    altText: 'Grand college festival stage inauguration ceremony with dignitaries lighting a traditional lamp in front of an audience',
    imageUrl: '/demo-assets/gallery-inauguration.jpg',
    storagePath: 'demo-assets/gallery-inauguration.jpg',
    status: 'PUBLISHED',
    mimeType: 'image/jpeg',
    fileSize: 175861,
  },
  {
    id: 'demo-gallery-elocution',
    albumId: 'competitions',
    title: 'Senior English Elocution Finals',
    caption: 'Finalist delivering an impassioned address under warm editorial spotlights at Literary Pavilion.',
    altText: 'College student speaking passionately at a podium microphone during an elocution competition',
    imageUrl: '/demo-assets/gallery-elocution.jpg',
    storagePath: 'demo-assets/gallery-elocution.jpg',
    status: 'PUBLISHED',
    mimeType: 'image/jpeg',
    fileSize: 77963,
  },
  {
    id: 'demo-gallery-ensemble',
    albumId: 'stage-moments',
    title: 'Traditional Harmony & Group Ensemble',
    caption: 'Performers accompanied by harmonium and tabla uniting voices at Open Amphitheatre.',
    altText: 'Six college vocalists performing a traditional cultural ensemble with harmonium and tabla on a lit stage',
    imageUrl: '/demo-assets/gallery-ensemble.jpg',
    storagePath: 'demo-assets/gallery-ensemble.jpg',
    status: 'PUBLISHED',
    mimeType: 'image/jpeg',
    fileSize: 154005,
  },
  {
    id: 'demo-gallery-awards',
    albumId: 'awards-closing',
    title: 'Championship Trophy & Laureate Honours',
    caption: 'Winners celebrating with golden trophies and official festival certificates at the closing ceremony.',
    altText: 'Four smiling student winners holding golden championship trophies and framed certificates on stage',
    imageUrl: '/demo-assets/gallery-awards.jpg',
    storagePath: 'demo-assets/gallery-awards.jpg',
    status: 'PUBLISHED',
    mimeType: 'image/jpeg',
    fileSize: 142238,
  },
] as const;

export const DEMO_STAGE_DESCRIPTIONS: Record<string, StageEditorialDetail> = {
  'demo-stage-1': {
    subtitle: 'The Grand Conclave',
    description: 'Flagship main auditorium hosting inaugural sessions, Senior Elocution finals, Duff Muttu ensembles, and championship awards.',
  },
  'demo-stage-2': {
    subtitle: 'Word & Dialogue',
    description: 'Heritage literary pavilion dedicated to Malayalam Poetry Recitation, Short Story Writing, and bilingual essay sessions.',
  },
  'demo-stage-3': {
    subtitle: 'Rhythm & Ensemble',
    description: 'Open-air amphitheatre spotlighting Mappilapattu melodies, folk harmonies, and evening cultural showcases.',
  },
};

export const DEMO_THEME_EXPOSITION: NonNullable<PublicThemeSettings['themeExposition']> = {
  enabled: true,
  eyebrow: 'THE THEME · WORD, CRAFT & STAGE',
  heading: 'From Thought to Performance',
  body: 'Inspired by editorial literary festivals, this showcase celebrates campus creativity, fluent oratory, and cultural harmony — backed by anonymous jury evaluation and real-time public standings.',
  containerWidth: 'wide',
  textAlign: 'left',
  backgroundColor: '#1E1B19',
  textColor: '#F4EFE6',
  blocks: [
    {
      id: 'demo-theme-blk-heritage',
      heading: '01 · Literary & Stage Craft',
      body: 'Stage and off-stage divisions unite elocution, poetry, calligraphy, quiz, and ensemble arts under one festival calendar.',
      align: 'left',
      backgroundColor: '#26221F',
      textColor: '#F4EFE6',
    },
    {
      id: 'demo-theme-blk-jury',
      heading: '02 · Code-Letter Transparency',
      body: 'Every finalist checks into the Green Room for a randomized code letter, ensuring zero-bias judging and instant result posters.',
      align: 'left',
      backgroundColor: '#26221F',
      textColor: '#F4EFE6',
    },
  ],
};

export const DEMO_BUILDER_SECTIONS: ThemeBuilderSection[] = [
  {
    id: 'demo-sec-live-streams',
    title: 'Live Stage Streams (YouTube)',
    placement: 'after-hero',
    columns: 2,
    visible: true,
    maxWidth: 'wide',
    padding: 'lg',
    gap: 'lg',
    borderRadius: '2xl',
    backgroundColor: '#241918',
    gradientEndColor: '#181414',
    textColor: '#F4EFE6',
    borderColor: '#4A3431',
    widgets: [
      {
        id: 'demo-vid-live-1',
        type: 'video',
        visible: true,
        align: 'center',
        padding: 'sm',
        borderRadius: 'xl',
        videoUrl: 'https://youtu.be/ubPGJGuE8io',
        videoTitle: 'Day 01 — Main Auditorium (Stage 01)',
        videoBadge: 'Stage 01',
        isLiveBadge: true,
      },
      {
        id: 'demo-vid-live-2',
        type: 'video',
        visible: true,
        align: 'center',
        padding: 'sm',
        borderRadius: 'xl',
        videoUrl: 'https://youtu.be/ubPGJGuE8io',
        videoTitle: 'Day 01 — Literary Pavilion (Stage 02)',
        videoBadge: 'Stage 02',
        isLiveBadge: true,
      },
    ],
  },
  {
    id: 'demo-sec-video-replays',
    title: 'Festival Video Highlights',
    placement: 'after-results',
    columns: 2,
    visible: true,
    maxWidth: 'wide',
    padding: 'lg',
    gap: 'lg',
    borderRadius: '2xl',
    backgroundColor: '#1B2520',
    gradientEndColor: '#131A16',
    textColor: '#F4EFE6',
    borderColor: '#2F4339',
    widgets: [
      {
        id: 'demo-vid-replay-1',
        type: 'video',
        visible: true,
        align: 'center',
        padding: 'sm',
        borderRadius: 'xl',
        videoUrl: 'https://youtu.be/ubPGJGuE8io',
        videoTitle: 'Literary Dialogue & Stage Keynote Highlight',
        videoBadge: 'Spotlight',
        isLiveBadge: false,
      },
      {
        id: 'demo-vid-replay-2',
        type: 'video',
        visible: true,
        align: 'center',
        padding: 'sm',
        borderRadius: 'xl',
        videoUrl: 'https://youtu.be/ubPGJGuE8io',
        videoTitle: '1st Place · Arabic Poem Recitation Replay',
        videoBadge: 'Winner Clip',
        isLiveBadge: false,
      },
    ],
  },
];

export function buildDemoShowcaseThemePatch(params: {
  todayDate: string;
  tomorrowDate: string;
  updatedAt: string;
  updatedBy: string;
}) {
  return {
    ...EDITORIAL_2026_THEME_PATCH,
    festivalName: DEMO_FESTIVAL_NAME,
    institutionName: DEMO_INSTITUTION_NAME,
    year: DEMO_FESTIVAL_YEAR,
    festivalStartDate: params.todayDate,
    festivalEndDate: params.tomorrowDate,
    location: 'Crescent Campus Auditorium',
    tagline: 'Where Voice Meets Craft · 2026 Live Edition',
    heroTitle: DEMO_FESTIVAL_NAME,
    heroBannerText:
      'Experience editorial literary stages, live YouTube streams, anonymous Green Room jury scoring, instant result posters, and real-time championship standings.',
    heroAccentLine: 'From Word to Stage · Live Festival Showcase',
    heroAccentGradientFrom: '#4D8F63',
    heroAccentGradientTo: '#E6B450',
    heroPrimaryCtaLabel: 'View Results',
    heroPrimaryCtaHref: '/demo/directory',
    heroSecondaryCtaLabel: 'Schedule & Stages',
    heroSecondaryCtaHref: '/demo/schedule',
    heroArtworkUrl: '/demo-assets/hero-emblem.jpg',
    heroArtworkLayer: 'stage' as const,
    heroArtworkScalePercent: 92,
    heroShowHalo: true,
    heroRibbonEnabled: true,
    heroRibbonText:
      'FESTIO LIVE SHOWCASE 2026 · LITERARY & PERFORMING ARTS · LIVE RESULTS & STAGE STREAMS',
    themeExposition: DEMO_THEME_EXPOSITION,
    stageDescriptions: DEMO_STAGE_DESCRIPTIONS,
    builderSections: DEMO_BUILDER_SECTIONS,
    socialLinks: {
      youtube: {
        enabled: true,
        url: 'https://youtu.be/ubPGJGuE8io',
      },
    },
    defaultLocale: 'en' as FestivalLocale,
    enabledLocales: ['en', 'ml', 'ar'] as FestivalLocale[],
    publicSections: {
      ...DEFAULT_PUBLIC_SECTIONS,
      stages: true,
    },
    publicPages: { ...DEFAULT_PUBLIC_PAGES },
    footerOrganizerNote:
      'Live Sandbox Edition on FESTIO · Try editing Hero, Theme, Stages, and YouTube Streams inside the Theme Builder.',
    footerCopyrightText: `© ${DEMO_FESTIVAL_YEAR} ${DEMO_FESTIVAL_NAME}`,
    registrationLocked: false,
    updatedAt: params.updatedAt,
    updatedBy: params.updatedBy,
  };
}

/**
 * Editable Media Studio result poster template matching the uploaded
 * Sahityotsav editorial cogwheel + torn blue band reference layout,
 * with clean Festio dynamic bindings instead of external competition/sponsor text.
 */
export function buildDemoReferencePosterConfig(): PosterConfig {
  return {
    version: 2,
    aspectRatio: '4:5',
    colorPreset: 'royal',
    fontFamily: 'Arial',
    fontSize: 'standard',
    fontWeight: '800',
    backgroundColor: '#2B2B2D',
    accentColor: '#F59E0B',
    textColor: '#F4EFE6',
    backgroundImage: DEMO_POSTER_REF_BG_DATA_URL,
    backgroundOpacity: 1,
    decoration: 'minimal',
    winnerPositionFormat: 'number',
    elements: [
      {
        id: 'festival',
        type: 'text',
        label: 'Festival Name',
        field: 'festivalName',
        text: '',
        x: 11,
        y: 10,
        width: 44,
        height: 4,
        fontSize: 22,
        fontFamily: 'Poppins',
        fontWeight: '600',
        color: '#D1D5DB',
        align: 'left',
      },
      {
        id: 'announcement',
        type: 'text',
        label: 'Result Label',
        field: 'text',
        text: 'Result',
        x: 16,
        y: 23,
        width: 24,
        height: 4.5,
        fontSize: 34,
        fontFamily: 'Poppins',
        fontWeight: '600',
        color: '#E5E7EB',
        align: 'left',
      },
      {
        id: 'competition-code',
        type: 'text',
        label: 'Competition Code',
        field: 'competitionCode',
        text: '',
        x: 16,
        y: 28,
        width: 24,
        height: 7,
        fontSize: 52,
        fontFamily: 'Montserrat',
        fontWeight: '800',
        color: '#FFFFFF',
        align: 'left',
      },
      {
        id: 'category',
        type: 'text',
        label: 'Category',
        field: 'categoryName',
        text: '',
        x: 16,
        y: 37,
        width: 26,
        height: 4,
        fontSize: 28,
        fontFamily: 'Poppins',
        fontWeight: '600',
        color: '#E5E7EB',
        align: 'left',
      },
      {
        id: 'competition',
        type: 'text',
        label: 'Competition Name',
        field: 'competitionName',
        text: '',
        x: 16,
        y: 42,
        width: 29,
        height: 15,
        fontSize: 38,
        fontFamily: 'Montserrat',
        fontWeight: '800',
        color: '#F59E0B',
        align: 'left',
      },
      {
        id: 'institution',
        type: 'text',
        label: 'Institution / Edition',
        field: 'institutionName',
        text: '',
        x: 42,
        y: 78,
        width: 52,
        height: 9,
        fontSize: 24,
        fontFamily: 'Poppins',
        fontWeight: '800',
        color: '#FFFFFF',
        align: 'center',
      },
    ],
    winnerContainer: {
      x: 49,
      y: 19,
      width: 45,
      height: 40,
      rowGap: 2,
      layers: [
        {
          id: 'winner-position',
          field: 'position',
          label: 'Position',
          type: 'text',
          text: '',
          x: 0,
          y: 6,
          width: 10,
          height: 44,
          fontSize: 28,
          fontFamily: 'Poppins',
          fontWeight: '600',
          color: '#D1D5DB',
          align: 'left',
        },
        {
          id: 'winner-name',
          field: 'name',
          label: 'Name',
          type: 'text',
          text: '',
          x: 11,
          y: 2,
          width: 89,
          height: 50,
          fontSize: 32,
          fontFamily: 'Poppins',
          fontWeight: '800',
          color: '#FFFFFF',
          align: 'left',
        },
        {
          id: 'winner-team',
          field: 'team',
          label: 'Team',
          type: 'text',
          text: '',
          x: 11,
          y: 54,
          width: 89,
          height: 36,
          fontSize: 22,
          fontFamily: 'Poppins',
          fontWeight: '600',
          color: '#F59E0B',
          align: 'left',
        },
      ],
    },
  };
}
