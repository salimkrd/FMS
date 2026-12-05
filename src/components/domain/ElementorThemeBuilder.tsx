'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from '@/lib/firebase/client';
import { FestivalFontPicker } from '@/components/domain/FestivalFontPicker';
import {
  DEFAULT_FESTIVAL_NAME_FONT,
  collectThemeFontNames,
  festivalFontStylesheet,
  festivalNameFontFamily,
  resolveGoogleFontFamily,
} from '@/domain/festivalFonts';
import { ElementorSectionRenderer } from '@/components/domain/ElementorSectionRenderer';
import { DynamicHeroRibbon } from '@/components/domain/DynamicHeroRibbon';
import { formatPublicFestivalDates } from '@/components/layout/PublicIcon';
import {
  SOCIAL_PLATFORM_META,
  SocialPlatformIcon,
  resolveActiveSocialLinks,
} from '@/components/layout/SocialMediaIcons';
import {
  PUBLIC_SECTION_KEYS,
  SUPPORTED_FESTIVAL_LOCALES,
  isValidHexColor,
} from '@/domain/platformConfig';
import {
  ANIMATION_PRESET_OPTIONS,
  CANVA_THEME_TEMPLATES,
  CURATED_COLOR_PRESETS,
  FESTIVAL_LOCALE_META,
  PUBLIC_I18N,
  PUBLIC_SECTION_LABELS,
  buildThemeCssVariables,
  buildWidgetAnimationStyle,
  deriveSurfaceFromPrimary,
  getLocaleDirection,
  normalizePublicSections,
  resolveLocalizedTheme,
} from '@/domain/publicI18n';
import type {
  DeviceResponsiveConfig,
  FestivalLocale,
  FestivalRecord,
  HeroRibbonTrackSetting,
  PublicThemeSettings,
  SocialMediaLinkSetting,
  SocialPlatformKey,
  ThemeBuilderSection,
  ThemeBuilderSectionPlacement,
  ThemeBuilderWidget,
  ThemeBuilderWidgetType,
  ThemeExpositionBlock,
  WidgetAnimationPreset,
} from '@/types/fest';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Box,
  Check,
  Columns,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Heading,
  ImagePlus,
  Loader2,
  Monitor,
  MousePointerClick,
  Palette,
  Play,
  Plus,
  RotateCcw,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Type,
  Undo2,
  Upload,
} from 'lucide-react';

type BuilderTab = 'hero' | 'content' | 'extra' | 'global';
type ExtraSubTab = 'add' | 'inspect' | 'layers';
type DeviceMode = 'desktop' | 'tablet' | 'mobile';

const PLACEMENT_LABELS: Record<ThemeBuilderSectionPlacement, string> = {
  'above-hero': 'Above Hero Banner',
  'hero-right': 'Hero Visual Stage (Right Column)',
  'after-hero': 'Below Hero Banner',
  'before-footer': 'Above Footer',
};

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

function createDefaultTheme(festival: FestivalRecord | null): PublicThemeSettings {
  return {
    festivalName: festival?.name || 'Festival',
    institutionName: festival?.name || 'Host Campus',
    tagline: `${festival?.name || 'Festival'} Official Portal`,
    year: festival?.year || String(new Date().getFullYear()),
    primaryColor: '#86152C',
    secondaryColor: '#BA1912',
    accentColor: '#FDBF0F',
    surfaceColor: '#1B090B',
    headingFont: 'Montserrat',
    bodyFont: 'Montserrat',
    fontFamily: 'Montserrat',
    festivalNameFont: DEFAULT_FESTIVAL_NAME_FONT,
    backgroundStyle: 'clean-white',
    cardStyle: 'elevated',
    containerMode: 'full-bleed',
    heroLayout: 'split',
    containerRadius: 'rounded',
    containerBorderStyle: 'accent',
    showHeroBadge: true,
    showHeroStats: true,
    heroBackdropStyle: festival?.isLegacyRoot ? 'halftone' : 'gradient',
    heroShowHalo: Boolean(festival?.isLegacyRoot),
    heroRibbonEnabled: Boolean(festival?.isLegacyRoot),
    heroRibbonText: festival?.name || '',
    heroBannerText: `Welcome to ${festival?.name || 'the festival'}`,
    showHouseChampionshipLeaderboard: true,
    defaultLocale: 'en',
    enabledLocales: ['en', 'ml', 'ar'],
    publicSections: {
      hero: true,
      championship: true,
      results: true,
      schedule: true,
      topScorers: true,
      posters: true,
      gallery: true,
      directory: true,
    },
    builderSections: [],
  };
}

function buildStarterWidget(type: ThemeBuilderWidgetType): ThemeBuilderWidget {
  const id = makeId('w');
  switch (type) {
    case 'heading':
      return {
        id,
        type: 'heading',
        headingTag: 'h2',
        text: 'Celebrating Art & Excellence',
        fontSize: '3xl',
        fontWeight: '800',
        textColor: '#FDBF0F',
        align: 'center',
        padding: 'sm',
        animation: { preset: 'slide-up', durationMs: 800, delayMs: 0, iteration: 'once' },
      };
    case 'text':
      return {
        id,
        type: 'text',
        text: 'Add announcements, schedule notes, cultural theme descriptions, or multilingual highlights.',
        fontSize: 'base',
        fontWeight: '400',
        textColor: '#F2F3E6',
        align: 'center',
        padding: 'sm',
        animation: { preset: 'fade-in', durationMs: 900, delayMs: 100, iteration: 'once' },
      };
    case 'image':
      return {
        id,
        type: 'image',
        imageUrl: '',
        imageAlt: 'Festival Artwork',
        imageWidthPct: 85,
        imageMaxHeightPx: 380,
        objectFit: 'contain',
        borderRadius: 'xl',
        dropShadow: true,
        align: 'center',
        padding: 'sm',
        animation: { preset: 'float-slow', durationMs: 3600, delayMs: 0, iteration: 'infinite' },
      };
    case 'button':
      return {
        id,
        type: 'button',
        text: 'Explore Live Results',
        href: '#results-directory',
        buttonVariant: 'glow',
        borderRadius: 'md',
        align: 'center',
        padding: 'sm',
        animation: { preset: 'zoom-in', durationMs: 700, delayMs: 150, iteration: 'once' },
      };
    case 'spacer':
    default:
      return {
        id,
        type: 'spacer',
        spacerHeightPx: 32,
      };
  }
}

export function ElementorThemeBuilder({
  festivalId = 'default',
  mode = 'super-admin',
  backHref,
}: {
  festivalId?: string;
  mode?: 'super-admin' | 'fest-admin';
  backHref?: string;
}) {
  const isFestAdminMode = mode === 'fest-admin';
  const resolvedBackHref = backHref || (isFestAdminMode ? '/admin' : '/super-admin');
  const resolvedBackLabel = isFestAdminMode ? 'Admin Workspace' : 'Super Admin';
  const [authChecking, setAuthChecking] = useState(true);
  const [authError, setAuthError] = useState('');
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [festival, setFestival] = useState<FestivalRecord | null>(null);
  const [themeState, setThemeState] = useState<PublicThemeSettings>(() => createDefaultTheme(null));
  const [savedSnapshot, setSavedSnapshot] = useState<PublicThemeSettings>(() => createDefaultTheme(null));
  const [history, setHistory] = useState<PublicThemeSettings[]>([]);

  const [activeTab, setActiveTab] = useState<BuilderTab>('hero');
  const [extraSubTab, setExtraSubTab] = useState<ExtraSubTab>('add');
  const [device, setDevice] = useState<DeviceMode>('desktop');
  const [canvasLocale, setCanvasLocale] = useState<FestivalLocale>('en');
  const [targetPlacement, setTargetPlacement] = useState<ThemeBuilderSectionPlacement>('after-hero');
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [selectedWidgetId, setSelectedWidgetId] = useState<string | null>(null);
  const [animationEpoch, setAnimationEpoch] = useState(0);

  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const heroSectionRef = useRef<HTMLElement | null>(null);
  const contentSectionRef = useRef<HTMLDivElement | null>(null);

  const builderFontsKey = collectThemeFontNames(themeState).join('|');

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const href = festivalFontStylesheet(builderFontsKey ? builderFontsKey.split('|') : []);
    if (!href) return;
    let link = document.getElementById('builder-theme-fonts') as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement('link');
      link.id = 'builder-theme-fonts';
      link.rel = 'stylesheet';
      document.head.appendChild(link);
    }
    if (link.href !== href) link.href = href;
  }, [builderFontsKey]);

  useEffect(() => {
    if (activeTab === 'content') {
      requestAnimationFrame(() => {
        contentSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    } else if (activeTab === 'hero') {
      requestAnimationFrame(() => {
        heroSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }, [activeTab]);

  const loadFestivalTheme = useCallback(
    async (user: User) => {
      try {
        const token = await user.getIdToken();
        const endpoint = isFestAdminMode
          ? '/api/admin/theme'
          : `/api/super-admin/festivals/${encodeURIComponent(festivalId)}/theme`;
        const headers: Record<string, string> = {
          Authorization: `Bearer ${token}`,
        };
        if (isFestAdminMode && festivalId && festivalId !== 'default') {
          headers['x-festival-id'] = festivalId;
        }
        const res = await fetch(endpoint, {
          headers,
          cache: 'no-store',
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Could not load festival theme builder.');
        }
        if (isFestAdminMode && data.themeBuilderEnabled !== true) {
          throw new Error(
            'Theme Builder access is currently disabled for this festival. Ask your Super Administrator to enable it.'
          );
        }
        const fest = data.festival as FestivalRecord;
        const base = createDefaultTheme(fest);
        const merged: PublicThemeSettings = {
          ...base,
          ...(data.theme || {}),
          publicSections: normalizePublicSections({ ...base, ...(data.theme || {}) }),
          builderSections: Array.isArray(data.theme?.builderSections) ? data.theme.builderSections : [],
        };
        setFestival(fest);
        setThemeState(merged);
        setSavedSnapshot(merged);
        setCanvasLocale(merged.defaultLocale || 'en');
        if (merged.builderSections && merged.builderSections.length > 0) {
          setSelectedSectionId(merged.builderSections[0].id);
        }
        setAuthError('');
      } catch (err: unknown) {
        setAuthError(err instanceof Error ? err.message : 'Unauthorized or unavailable festival.');
      } finally {
        setAuthChecking(false);
      }
    },
    [festivalId, isFestAdminMode]
  );

  useEffect(() => {
    if (!auth) {
      setAuthError('Firebase Auth unavailable.');
      setAuthChecking(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setAuthError(
          isFestAdminMode
            ? 'Festival Administrator sign-in is required to access Theme Builder.'
            : 'Super Administrator sign-in is required to access Theme Builder.'
        );
        setAuthChecking(false);
        return;
      }
      let tokenRes = await user.getIdTokenResult();
      let role = tokenRes.claims.role as string | undefined;

      if (isFestAdminMode && role !== 'ADMIN' && role !== 'SUPER_ADMIN') {
        try {
          const syncRes = await fetch('/api/auth/sync-claims', {
            method: 'POST',
            headers: { Authorization: `Bearer ${await user.getIdToken()}` },
          });
          if (syncRes.ok) {
            tokenRes = await user.getIdTokenResult(true);
            role = tokenRes.claims.role as string | undefined;
          }
        } catch {
          // ignore sync errors and enforce role check below
        }
      }

      const isAllowed = isFestAdminMode
        ? role === 'ADMIN' || role === 'SUPER_ADMIN'
        : role === 'SUPER_ADMIN';

      if (!isAllowed) {
        setAuthError(
          isFestAdminMode
            ? 'Access Denied: Only authorized Festival Administrators may open Theme Builder.'
            : 'Access Denied: Only Super Administrators may open Theme Builder.'
        );
        setAuthChecking(false);
        return;
      }
      setCurrentUser(user);
      await loadFestivalTheme(user);
    });
    return () => unsub();
  }, [loadFestivalTheme, isFestAdminMode]);

  const commitChange = (updater: (prev: PublicThemeSettings) => PublicThemeSettings) => {
    setStatusMessage(null);
    setThemeState(prev => {
      const next = updater(prev);
      setHistory(h => [...h.slice(-19), prev]);
      return next;
    });
  };

  const handleUndo = () => {
    setHistory(prevHist => {
      if (prevHist.length === 0) return prevHist;
      const previous = prevHist[prevHist.length - 1];
      setThemeState(previous);
      return prevHist.slice(0, -1);
    });
  };

  const handleReset = () => {
    setThemeState(savedSnapshot);
    setHistory([]);
    setStatusMessage({ tone: 'success', text: 'Reverted canvas to the last published version.' });
  };

  const handlePublish = async () => {
    if (!currentUser || saving) return;
    setSaving(true);
    setStatusMessage(null);
    try {
      const token = await currentUser.getIdToken();
      const targetFestId = festival?.id || festivalId;
      const endpoint = isFestAdminMode
        ? '/api/admin/theme'
        : `/api/super-admin/festivals/${encodeURIComponent(targetFestId)}/theme`;
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      };
      if (isFestAdminMode && targetFestId && targetFestId !== 'default' && !festival?.isLegacyRoot) {
        headers['x-festival-id'] = targetFestId;
      }
      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(themeState),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not publish theme design.');
      const syncedNow = new Date().toISOString();
      setThemeState(prev => ({ ...prev, updatedAt: syncedNow }));
      setSavedSnapshot({ ...themeState, updatedAt: syncedNow });
      setStatusMessage({
        tone: 'success',
        text: `Published design live for ${festival?.isLegacyRoot ? '/public' : `/${festival?.slug || targetFestId}`}!`,
      });
    } catch (err: unknown) {
      setStatusMessage({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Publish failed.',
      });
    } finally {
      setSaving(false);
    }
  };

  const sections = themeState.builderSections || [];
  const selectedSection = sections.find(s => s.id === selectedSectionId) || null;
  const selectedWidget =
    selectedSection?.widgets.find(w => w.id === selectedWidgetId) || null;

  const updateSections = (updater: (prevSecs: ThemeBuilderSection[]) => ThemeBuilderSection[]) => {
    commitChange(prev => ({
      ...prev,
      builderSections: updater(prev.builderSections || []),
    }));
  };

  const handleAddSection = (
    columns: 1 | 2 | 3,
    placement: ThemeBuilderSectionPlacement = targetPlacement,
    initialWidgets: ThemeBuilderWidget[] = []
  ) => {
    const newSec: ThemeBuilderSection = {
      id: makeId('sec'),
      title: `${columns}-Col Container`,
      placement,
      columns,
      visible: true,
      borderRadius: 'xl',
      padding: 'md',
      gap: 'md',
      widgets: initialWidgets,
    };
    updateSections(prev => [...prev, newSec]);
    setSelectedSectionId(newSec.id);
    setSelectedWidgetId(initialWidgets[0]?.id || null);
    setActiveTab('extra');
    setExtraSubTab('inspect');
  };

  const handleAddWidget = (type: ThemeBuilderWidgetType, explicitSectionId?: string) => {
    const newWidget = buildStarterWidget(type);
    const targetSecId = explicitSectionId || selectedSectionId;

    if (targetSecId && sections.some(s => s.id === targetSecId)) {
      updateSections(prev =>
        prev.map(s => (s.id === targetSecId ? { ...s, widgets: [...s.widgets, newWidget] } : s))
      );
      setSelectedSectionId(targetSecId);
      setSelectedWidgetId(newWidget.id);
      setActiveTab('extra');
      setExtraSubTab('inspect');
      return;
    }

    handleAddSection(1, targetPlacement, [newWidget]);
  };

  const updateHeroLocalizedText = (
    field: 'festivalName' | 'institutionName' | 'location' | 'tagline' | 'heroBannerText',
    value: string
  ) => {
    commitChange(prev => {
      const defaultLoc = prev.defaultLocale || 'en';
      const nextLocalized = { ...(prev.localizedContent || {}) };
      nextLocalized[canvasLocale] = {
        ...(nextLocalized[canvasLocale] || {}),
        [field]: value,
      };
      return {
        ...prev,
        ...(canvasLocale === defaultLoc ? { [field]: value } : {}),
        localizedContent: nextLocalized,
      };
    });
  };

  const updateRibbonTrack = (trackIndex: 0 | 1 | 2, patch: Partial<HeroRibbonTrackSetting>) => {
    commitChange(prev => {
      const next: HeroRibbonTrackSetting[] = [
        ...(prev.heroRibbonTracks?.[0] ? [prev.heroRibbonTracks[0]] : [{}]),
        ...(prev.heroRibbonTracks?.[1] ? [prev.heroRibbonTracks[1]] : [{}]),
        ...(prev.heroRibbonTracks?.[2] ? [prev.heroRibbonTracks[2]] : [{}]),
      ];
      next[trackIndex] = { ...next[trackIndex], ...patch };
      return {
        ...prev,
        heroRibbonTracks: next,
      };
    });
  };

  const updateSocialLink = (platform: SocialPlatformKey, patch: Partial<SocialMediaLinkSetting>) => {
    commitChange(prev => {
      const existing = prev.socialLinks?.[platform] || {};
      return {
        ...prev,
        socialLinks: {
          ...(prev.socialLinks || {}),
          [platform]: {
            ...existing,
            ...patch,
          },
        },
      };
    });
  };

  const updateDeviceResponsive = (patch: Partial<DeviceResponsiveConfig>) => {
    commitChange(prev => ({
      ...prev,
      responsive: {
        ...(prev.responsive || {}),
        [device]: {
          ...(prev.responsive?.[device] || {}),
          ...patch,
        },
      },
    }));
  };

  const addSection2TextContainer = () => {
    const newBlock: ThemeExpositionBlock = {
      id: makeId('exp'),
      heading: 'Highlight Note',
      body: 'Add your wrapped description, announcement, or festival highlights inside this container.',
      align: 'center',
      backgroundColor: '#FFFDF7',
      textColor: '#1A080B',
    };
    commitChange(prev => ({
      ...prev,
      themeExposition: {
        ...(prev.themeExposition || {}),
        enabled: true,
        blocks: [...(prev.themeExposition?.blocks || []), newBlock],
      },
    }));
  };

  const updateSection2Block = (blockId: string, patch: Partial<ThemeExpositionBlock>) => {
    commitChange(prev => ({
      ...prev,
      themeExposition: {
        ...(prev.themeExposition || {}),
        blocks: (prev.themeExposition?.blocks || []).map(b =>
          b.id === blockId ? { ...b, ...patch } : b
        ),
      },
    }));
  };

  const deleteSection2Block = (blockId: string) => {
    commitChange(prev => ({
      ...prev,
      themeExposition: {
        ...(prev.themeExposition || {}),
        blocks: (prev.themeExposition?.blocks || []).filter(b => b.id !== blockId),
      },
    }));
  };

  const moveSection2Block = (blockId: string, dir: 'up' | 'down') => {
    commitChange(prev => {
      const list = [...(prev.themeExposition?.blocks || [])];
      const idx = list.findIndex(b => b.id === blockId);
      const swap = dir === 'up' ? idx - 1 : idx + 1;
      if (idx === -1 || swap < 0 || swap >= list.length) return prev;
      [list[idx], list[swap]] = [list[swap], list[idx]];
      return {
        ...prev,
        themeExposition: {
          ...(prev.themeExposition || {}),
          blocks: list,
        },
      };
    });
  };

  const handleApplyStarterBlock = (preset: 'hero-art' | 'announcement' | 'feature-duo') => {
    if (preset === 'hero-art') {
      const img = buildStarterWidget('image');
      img.animation = { preset: 'float-slow', durationMs: 3600, delayMs: 0, iteration: 'infinite' };
      const title = buildStarterWidget('heading');
      title.text = festival?.name || 'Grand Arts Festival';
      title.fontSize = 'xl';
      handleAddSection(1, 'hero-right', [img, title]);
    } else if (preset === 'announcement') {
      const h = buildStarterWidget('heading');
      h.text = 'Welcome to Official Results & Cultural Showcase';
      h.fontSize = '2xl';
      const p = buildStarterWidget('text');
      p.text = 'Check live stage scores, competition highlights, and team standings.';
      const btn = buildStarterWidget('button');
      handleAddSection(1, 'after-hero', [h, p, btn]);
    } else {
      const img = buildStarterWidget('image');
      const txt = buildStarterWidget('text');
      txt.align = 'left';
      txt.text = 'Featured Stage Highlight — Upload any artwork on the left and pair with custom localized festival notes.';
      handleAddSection(2, 'after-hero', [img, txt]);
    }
  };

  const updateSelectedSection = (patch: Partial<ThemeBuilderSection>) => {
    if (!selectedSection) return;
    updateSections(prev => prev.map(s => (s.id === selectedSection.id ? { ...s, ...patch } : s)));
  };

  const updateSelectedWidget = (patch: Partial<ThemeBuilderWidget>) => {
    if (!selectedSection || !selectedWidget) return;
    updateSections(prev =>
      prev.map(s =>
        s.id === selectedSection.id
          ? {
              ...s,
              widgets: s.widgets.map(w => (w.id === selectedWidget.id ? { ...w, ...patch } : w)),
            }
          : s
      )
    );
  };

  const handleMoveSection = (sectionId: string, dir: 'up' | 'down') => {
    updateSections(prev => {
      const idx = prev.findIndex(s => s.id === sectionId);
      if (idx === -1) return prev;
      const swap = dir === 'up' ? idx - 1 : idx + 1;
      if (swap < 0 || swap >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[swap]] = [copy[swap], copy[idx]];
      return copy;
    });
  };

  const handleDuplicateSection = (sectionId: string) => {
    const src = sections.find(s => s.id === sectionId);
    if (!src) return;
    const cloned: ThemeBuilderSection = {
      ...src,
      id: makeId('sec'),
      title: `${src.title} Copy`,
      widgets: src.widgets.map(w => ({ ...w, id: makeId('w') })),
    };
    updateSections(prev => [...prev, cloned]);
    setSelectedSectionId(cloned.id);
    setSelectedWidgetId(null);
  };

  const handleDeleteSection = (sectionId: string) => {
    updateSections(prev => prev.filter(s => s.id !== sectionId));
    if (selectedSectionId === sectionId) {
      setSelectedSectionId(null);
      setSelectedWidgetId(null);
    }
  };

  const handleMoveWidget = (sectionId: string, widgetId: string, dir: 'up' | 'down') => {
    updateSections(prev =>
      prev.map(sec => {
        if (sec.id !== sectionId) return sec;
        const idx = sec.widgets.findIndex(w => w.id === widgetId);
        const swap = dir === 'up' ? idx - 1 : idx + 1;
        if (idx === -1 || swap < 0 || swap >= sec.widgets.length) return sec;
        const nextW = [...sec.widgets];
        [nextW[idx], nextW[swap]] = [nextW[swap], nextW[idx]];
        return { ...sec, widgets: nextW };
      })
    );
  };

  const handleDeleteWidget = (sectionId: string, widgetId: string) => {
    updateSections(prev =>
      prev.map(sec =>
        sec.id === sectionId ? { ...sec, widgets: sec.widgets.filter(w => w.id !== widgetId) } : sec
      )
    );
    if (selectedWidgetId === widgetId) setSelectedWidgetId(null);
  };

  const uploadBrandingAsset = async (file: File, prefix: string): Promise<string | null> => {
    if (!currentUser) return null;
    const extByType: Record<string, string> = {
      'image/png': 'png',
      'image/jpeg': 'jpg',
      'image/webp': 'webp',
      'image/svg+xml': 'svg',
    };
    const ext = extByType[file.type];
    if (!ext || file.size === 0 || file.size >= 5 * 1024 * 1024) {
      setStatusMessage({
        tone: 'error',
        text: 'Upload a PNG, JPG, WebP, or SVG image smaller than 5 MB.',
      });
      return null;
    }
    setUploadingImage(true);
    setStatusMessage(null);
    try {
      const token = await currentUser.getIdToken();
      const formData = new FormData();
      formData.append('file', file);
      formData.append('kind', 'builder');
      formData.append('prefix', prefix);
      const headers: Record<string, string> = {
        Authorization: `Bearer ${token}`,
      };
      const uploadFestId = festival?.id || festivalId;
      if (festival && !festival.isLegacyRoot && uploadFestId && uploadFestId !== 'default') {
        headers['x-festival-id'] = uploadFestId;
      }
      const res = await fetch('/api/admin/storage/upload', {
        method: 'POST',
        headers,
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'Image upload failed.');
      }
      setStatusMessage({ tone: 'success', text: 'Image uploaded cleanly into festival storage.' });
      return String(data.url);
    } catch (err: unknown) {
      setStatusMessage({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Image upload failed.',
      });
      return null;
    } finally {
      setUploadingImage(false);
    }
  };

  const handleUploadImageForWidget = async (file: File) => {
    if (!selectedWidget) return;
    const url = await uploadBrandingAsset(file, 'builder');
    if (url) updateSelectedWidget({ imageUrl: url });
  };

  const handleApplyPublicSignaturePreset = () => {
    commitChange(prev => {
      const existingHeroRight = (prev.builderSections || []).some(s => s.placement === 'hero-right');
      const nextSections: ThemeBuilderSection[] = existingHeroRight
        ? prev.builderSections || []
        : [
            ...(prev.builderSections || []),
            {
              id: makeId('sec'),
              title: 'Hero Featured Artwork',
              placement: 'hero-right',
              columns: 1,
              visible: true,
              borderRadius: 'xl',
              padding: 'sm',
              gap: 'sm',
              widgets: [
                {
                  id: makeId('w'),
                  type: 'image',
                  visible: true,
                  align: 'center',
                  imageUrl: '/images/lamp.png',
                  imageAlt: `${prev.festivalName || 'Festival'} Featured Artwork`,
                  imageWidthPct: 88,
                  imageMaxHeightPx: 420,
                  objectFit: 'contain',
                  borderRadius: 'none',
                  dropShadow: true,
                  animation: {
                    preset: 'swing-pendulum',
                    durationMs: 4200,
                    delayMs: 0,
                    iteration: 'infinite',
                  },
                },
              ],
            },
          ];

      return {
        ...prev,
        primaryColor: '#86152C',
        secondaryColor: '#BA1912',
        accentColor: '#FDBF0F',
        surfaceColor: '#1B090B',
        containerMode: 'full-bleed',
        heroLayout: 'split',
        heroBackdropStyle: 'halftone',
        heroShowHalo: true,
        heroRibbonEnabled: true,
        heroRibbonText: prev.heroRibbonText || prev.festivalName || 'OFFICIAL FESTIVAL PORTAL',
        themeExposition: {
          enabled: true,
          eyebrow: prev.themeExposition?.eyebrow || 'The Idea Behind the Theme',
          heading: prev.themeExposition?.heading || prev.festivalName || 'Festival Vision',
          body:
            prev.themeExposition?.body ||
            prev.heroBannerText ||
            'Celebrating youth creativity, literature, stage artistry, and healthy team competition.',
          backgroundColor: prev.themeExposition?.backgroundColor || '#FDBF0F',
          textColor: prev.themeExposition?.textColor || '#1A080B',
        },
        builderSections: nextSections,
      };
    });
    setStatusMessage({
      tone: 'success',
      text: 'Applied /public Signature Design (Halftone Hero, Golden Halo, Animated Artwork, Ribbon & Editorial Band)!',
    });
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center gap-2 text-sm">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>Opening Elementor Theme Builder...</span>
      </div>
    );
  }

  if (authError) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-6 text-center space-y-4">
        <p className="text-sm font-semibold text-red-300">{authError}</p>
        <Link
          href={resolvedBackHref}
          className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
        >
          Return to {resolvedBackLabel}
        </Link>
      </div>
    );
  }

  const localized = resolveLocalizedTheme(themeState, canvasLocale);
  const cssVars = buildThemeCssVariables(themeState);
  const dir = getLocaleDirection(canvasLocale);
  const t = PUBLIC_I18N[canvasLocale];
  const publicSections = normalizePublicSections(themeState);
  const hasHeroRight = sections.some(s => s.placement === 'hero-right');
  const brandWordmarkHeight = Math.min(64, Math.max(24, Number(themeState.brandWordmarkHeightPx) || 36));
  const headerBrandWordmarkUrl = themeState.brandWordmarkUrl?.trim() || '';
  const footerBrandWordmarkUrl = themeState.footerBrandWordmarkUrl?.trim() || headerBrandWordmarkUrl;

  const renderHeaderFooterBrandCard = () => (
    <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
          Header &amp; Footer Festival Name
        </p>
        {headerBrandWordmarkUrl ? (
          <button
            type="button"
            onClick={() =>
              commitChange(prev => ({
                ...prev,
                brandWordmarkUrl: '',
                footerBrandWordmarkUrl: '',
              }))
            }
            className="text-[10px] font-semibold text-amber-300 hover:underline cursor-pointer"
          >
            Use Text &amp; Font
          </button>
        ) : (
          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] font-bold uppercase text-slate-300">
            Text Mode
          </span>
        )}
      </div>

      <p className="text-[10px] text-slate-400 leading-relaxed">
        {headerBrandWordmarkUrl
          ? 'Showing uploaded Festival Name PNG across both Header & Footer. Clear PNG to display the Festival Settings name & font.'
          : `Currently showing "${localized.festivalName || 'Festival'}" in the selected Festival Name Font. Upload a PNG below to replace both Header & Footer with artwork.`}
      </p>

      <div className="space-y-1.5">
        <label className="block text-[10px] text-slate-300">
          Upload Festival Name PNG (Header &amp; Footer)
        </label>
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          disabled={uploadingImage}
          onChange={async e => {
            const file = e.target.files?.[0];
            if (!file) return;
            const url = await uploadBrandingAsset(file, 'brand-wordmark');
            if (url) commitChange(prev => ({ ...prev, brandWordmarkUrl: url }));
          }}
          className="block w-full text-[10px] text-slate-300 file:mr-2 file:rounded file:border-0 file:bg-amber-400 file:px-2 py-1 file:text-[10px] file:font-bold file:text-slate-950 cursor-pointer"
        />
        <input
          type="text"
          value={themeState.brandWordmarkUrl || ''}
          onChange={e => commitChange(prev => ({ ...prev, brandWordmarkUrl: e.target.value }))}
          placeholder="Or paste Festival Name PNG URL..."
          className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-white"
        />
      </div>

      {headerBrandWordmarkUrl && (
        <div className="space-y-2 border-t border-slate-800 pt-2">
          <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-black/40 px-2.5 py-2">
            <img
              src={headerBrandWordmarkUrl}
              alt={localized.festivalName || 'Festival Name Preview'}
              style={{ height: `${brandWordmarkHeight}px` }}
              className="w-auto max-w-[200px] object-contain"
            />
            <span className="text-[10px] font-mono text-slate-400">{brandWordmarkHeight}px</span>
          </div>

          <label className="block space-y-1">
            <div className="flex items-center justify-between text-[10px] text-slate-400">
              <span>Logo Height (Header / Footer)</span>
              <span className="font-mono text-slate-200">{brandWordmarkHeight}px</span>
            </div>
            <input
              type="range"
              min={24}
              max={64}
              value={brandWordmarkHeight}
              onChange={e =>
                commitChange(prev => ({
                  ...prev,
                  brandWordmarkHeightPx: Number(e.target.value) || 36,
                }))
              }
              className="w-full accent-amber-400 cursor-pointer"
            />
          </label>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-slate-400">
                Optional Separate Footer PNG (blank = same PNG)
              </span>
              {themeState.footerBrandWordmarkUrl && (
                <button
                  type="button"
                  onClick={() => commitChange(prev => ({ ...prev, footerBrandWordmarkUrl: '' }))}
                  className="text-[10px] text-rose-400 hover:underline cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              disabled={uploadingImage}
              onChange={async e => {
                const file = e.target.files?.[0];
                if (!file) return;
                const url = await uploadBrandingAsset(file, 'footer-wordmark');
                if (url) commitChange(prev => ({ ...prev, footerBrandWordmarkUrl: url }));
              }}
              className="block w-full text-[10px] text-slate-300 file:mr-2 file:rounded file:border-0 file:bg-slate-700 file:px-2 file:py-0.5 file:text-[10px] file:font-semibold file:text-white cursor-pointer"
            />
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div dir="ltr" className="h-screen w-screen flex flex-col bg-slate-950 text-slate-100 overflow-hidden">
      {/* Top Elementor Studio Toolbar (No Sidebar) */}
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-3 sm:px-4 py-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href={resolvedBackHref}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{resolvedBackLabel}</span>
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs sm:text-sm font-bold text-white truncate">
                {festival?.name || localized.festivalName}
              </span>
              {festival?.slug && (
                <span className="hidden sm:inline rounded bg-slate-800 px-2 py-0.5 text-[10px] font-mono text-sky-300">
                  {festival.isLegacyRoot ? '/public' : `/${festival.slug}`}
                </span>
              )}
            </div>
            <p className="text-[10px] text-slate-400 hidden sm:block">
              {isFestAdminMode
                ? 'Festival Admin Elementor Page & Theme Builder'
                : 'Super Admin Elementor Page & Theme Builder'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-slate-700 bg-slate-950 p-0.5">
            {(
              [
                ['desktop', Monitor, 'Desktop'],
                ['tablet', Tablet, 'Tablet'],
                ['mobile', Smartphone, 'Mobile'],
              ] as const
            ).map(([modeId, Icon, label]) => (
              <button
                key={modeId}
                type="button"
                onClick={() => setDevice(modeId)}
                aria-label={`${label} view`}
                className={`rounded-md p-1.5 cursor-pointer transition ${
                  device === modeId ? 'bg-pink-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            ))}
          </div>

          <div className="inline-flex items-center rounded-lg border border-slate-700 bg-slate-950 p-0.5">
            {SUPPORTED_FESTIVAL_LOCALES.map(loc => (
              <button
                key={loc}
                type="button"
                onClick={() => setCanvasLocale(loc)}
                className={`rounded-md px-2 py-1 text-[10px] font-semibold cursor-pointer ${
                  canvasLocale === loc ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                {FESTIVAL_LOCALE_META[loc].nativeLabel}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setAnimationEpoch(e => e + 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 text-xs font-medium text-sky-300 cursor-pointer"
          >
            <Play className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Replay Animations</span>
          </button>

          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0 || saving}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-200 disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Undo</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            disabled={saving}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-200 disabled:opacity-40 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Reset</span>
          </button>

          {festival && (
            <Link
              href={festival.isLegacyRoot ? '/public' : `/${encodeURIComponent(festival.slug || festival.id)}`}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-200"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Preview Site</span>
            </Link>
          )}

          <button
            type="button"
            onClick={handlePublish}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-pink-600 hover:bg-pink-500 px-3.5 py-1.5 text-xs font-bold text-white disabled:opacity-50 cursor-pointer shadow-sm"
          >
            <Check className="h-3.5 w-3.5" />
            <span>{saving ? 'Publishing…' : 'Publish'}</span>
          </button>
        </div>
      </header>

      {statusMessage && (
        <div
          className={`shrink-0 px-4 py-2 text-xs font-semibold border-b ${
            statusMessage.tone === 'error'
              ? 'border-red-500/40 bg-red-500/15 text-red-200'
              : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {/* Elementor Two-Column Studio Workspace */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
        {/* Left Elementor Drawer (340px) */}
        <aside className="w-full lg:w-[340px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-800 bg-slate-900 flex flex-col min-h-0 max-h-[44vh] lg:max-h-none">
          {/* Drawer Tabs */}
          <div className="grid grid-cols-4 border-b border-slate-800 bg-slate-950/60 text-[11px] font-bold">
            {(
              [
                ['hero', Sparkles, '1. Hero'],
                ['content', Type, '2. Content'],
                ['extra', Plus, '+ Extra'],
                ['global', Palette, 'Theme'],
              ] as const
            ).map(([tabId, Icon, label]) => (
              <button
                key={tabId}
                type="button"
                onClick={() => setActiveTab(tabId)}
                className={`flex flex-col items-center justify-center gap-1 py-2.5 border-b-2 cursor-pointer transition ${
                  activeTab === tabId
                    ? 'border-pink-500 text-pink-400 bg-slate-900'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {activeTab === 'hero' && (
              <div className="space-y-4">
                <div className="rounded-xl border border-amber-400/35 bg-gradient-to-br from-rose-950/60 via-slate-900 to-amber-950/35 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                      Section 1 · Hero Studio
                    </span>
                    <button
                      type="button"
                      onClick={handleApplyPublicSignaturePreset}
                      className="rounded bg-amber-400 hover:bg-amber-300 px-2 py-1 text-[10px] font-extrabold text-slate-950 cursor-pointer"
                    >
                      Load /public Style
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    Customize the Hero background image (replace dotted art), text, featured image &amp; animation.
                  </p>
                </div>

                {/* Header & Footer Festival Name (PNG or Text + Font) */}
                {renderHeaderFooterBrandCard()}

                {/* 1A. Hero Background */}
                <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                    Hero Background (Replace Dotted Art)
                  </p>
                  <div className="grid grid-cols-3 gap-1.5 text-[10px] font-bold">
                    {(
                      [
                        ['custom-image', 'Custom Image'],
                        ['halftone', 'Dotted Art'],
                        ['gradient', 'Gradient'],
                      ] as const
                    ).map(([mode, lbl]) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() =>
                          commitChange(prev => ({
                            ...prev,
                            heroBackdropStyle: mode,
                          }))
                        }
                        className={`rounded-lg border px-2 py-1.5 cursor-pointer transition ${
                          (themeState.heroBackdropStyle || (festival?.isLegacyRoot ? 'halftone' : 'gradient')) === mode
                            ? 'border-pink-500 bg-pink-600/20 text-white'
                            : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  <p className="text-[10px] text-slate-400">
                    Choose <strong className="text-slate-200">Custom Image</strong> to replace the red dotted backdrop, or <strong className="text-slate-200">Gradient</strong> to apply your Theme Colors.
                  </p>

                  <div className="space-y-1.5 pt-1">
                    <label className="block text-[11px] text-slate-300">
                      Upload Hero Background Image (PNG/JPG/WebP)
                    </label>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      disabled={uploadingImage}
                      onChange={async e => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const url = await uploadBrandingAsset(file, 'hero-bg');
                        if (url) {
                          commitChange(prev => ({
                            ...prev,
                            heroBackdropStyle: 'custom-image',
                            heroBackgroundImageUrl: url,
                          }));
                        }
                      }}
                      className="block w-full text-[11px] text-slate-300 file:mr-2 file:rounded file:border-0 file:bg-pink-600 file:px-2.5 file:py-1 file:text-[11px] file:font-semibold file:text-white cursor-pointer"
                    />
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={themeState.heroBackgroundImageUrl || ''}
                        onChange={e =>
                          commitChange(prev => ({
                            ...prev,
                            heroBackdropStyle: e.target.value ? 'custom-image' : prev.heroBackdropStyle,
                            heroBackgroundImageUrl: e.target.value,
                          }))
                        }
                        placeholder="Or paste background image URL..."
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-white"
                      />
                      {themeState.heroBackgroundImageUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            commitChange(prev => ({
                              ...prev,
                              heroBackgroundImageUrl: '',
                              heroBackdropStyle: 'halftone',
                            }))
                          }
                          className="shrink-0 rounded border border-slate-700 px-2 text-[10px] text-rose-300 hover:bg-slate-800 cursor-pointer"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* 1B. Hero Texts & Title Artwork */}
                <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                      Hero Text ({FESTIVAL_LOCALE_META[canvasLocale].nativeLabel})
                    </p>
                    <label className="inline-flex items-center gap-1.5 text-[10px] text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={themeState.showHeroBadge !== false}
                        onChange={e => commitChange(prev => ({ ...prev, showHeroBadge: e.target.checked }))}
                        className="accent-pink-500"
                      />
                      Show Badge
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-[10px] text-slate-400">Campus / Organization Badge</span>
                    <input
                      type="text"
                      dir={dir}
                      maxLength={150}
                      value={localized.institutionName || ''}
                      onChange={e => updateHeroLocalizedText('institutionName', e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[10px] text-slate-400">Hero Main Title</span>
                    <input
                      type="text"
                      dir={dir}
                      maxLength={100}
                      value={localized.festivalName || ''}
                      onChange={e => updateHeroLocalizedText('festivalName', e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                    />
                  </label>

                  <div className="space-y-1.5 rounded-lg border border-slate-800 bg-slate-900/60 p-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] text-slate-300">Optional Hero Title Artwork (PNG/SVG)</span>
                      <div className="flex items-center gap-2">
                        {festival?.isLegacyRoot && !themeState.heroTitleImageUrl && (
                          <button
                            type="button"
                            onClick={() => commitChange(prev => ({ ...prev, heroTitleImageUrl: '/images/theme.png' }))}
                            className="text-[10px] text-amber-300 hover:underline cursor-pointer"
                          >
                            Use theme.png
                          </button>
                        )}
                        {themeState.heroTitleImageUrl && (
                          <button
                            type="button"
                            onClick={() => commitChange(prev => ({ ...prev, heroTitleImageUrl: '' }))}
                            className="text-[10px] text-rose-400 hover:underline cursor-pointer"
                          >
                            Use Text Title
                          </button>
                        )}
                      </div>
                    </div>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      disabled={uploadingImage}
                      onChange={async e => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const url = await uploadBrandingAsset(file, 'hero-title');
                        if (url) commitChange(prev => ({ ...prev, heroTitleImageUrl: url }));
                      }}
                      className="block w-full text-[10px] text-slate-300 file:mr-2 file:rounded file:border-0 file:bg-amber-400 file:px-2 file:py-0.5 file:text-[10px] file:font-bold file:text-slate-950"
                    />
                  </div>

                  <label className="block space-y-1">
                    <span className="text-[10px] text-slate-400">Subtitle / Tagline</span>
                    <input
                      type="text"
                      dir={dir}
                      maxLength={200}
                      value={localized.tagline || ''}
                      onChange={e => updateHeroLocalizedText('tagline', e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[10px] text-slate-400">Hero Description</span>
                    <textarea
                      rows={2}
                      dir={dir}
                      maxLength={300}
                      value={localized.heroBannerText || ''}
                      onChange={e => updateHeroLocalizedText('heroBannerText', e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[10px] text-slate-400">Location / Venue</span>
                    <input
                      type="text"
                      dir={dir}
                      maxLength={150}
                      value={localized.location || ''}
                      onChange={e => updateHeroLocalizedText('location', e.target.value)}
                      placeholder="e.g. Vavoor, Malappuram, Kerala"
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="block space-y-1">
                      <span className="text-[10px] text-slate-400">Primary CTA Text</span>
                      <input
                        type="text"
                        maxLength={48}
                        value={themeState.heroPrimaryCtaLabel || ''}
                        onChange={e => commitChange(prev => ({ ...prev, heroPrimaryCtaLabel: e.target.value }))}
                        placeholder={t.exploreResults}
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-white"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[10px] text-slate-400">Secondary CTA Text</span>
                      <input
                        type="text"
                        maxLength={48}
                        value={themeState.heroSecondaryCtaLabel || ''}
                        onChange={e => commitChange(prev => ({ ...prev, heroSecondaryCtaLabel: e.target.value }))}
                        placeholder={t.teamChampionship}
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-white"
                      />
                    </label>
                  </div>
                </div>

                {/* 1C. Hero Featured Image (Right Column) & Animation */}
                <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                      Hero Image &amp; Animation (Right)
                    </p>
                    <div className="flex items-center gap-2">
                      {!themeState.heroArtworkUrl && (
                        <button
                          type="button"
                          onClick={() => commitChange(prev => ({ ...prev, heroArtworkUrl: '/images/lamp.png' }))}
                          className="text-[10px] text-amber-300 hover:underline cursor-pointer"
                        >
                          Use lamp.png
                        </button>
                      )}
                      {themeState.heroArtworkUrl && (
                        <button
                          type="button"
                          onClick={() => commitChange(prev => ({ ...prev, heroArtworkUrl: '' }))}
                          className="text-[10px] text-rose-400 hover:underline cursor-pointer"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    disabled={uploadingImage}
                    onChange={async e => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const url = await uploadBrandingAsset(file, 'hero-art');
                      if (url) commitChange(prev => ({ ...prev, heroArtworkUrl: url }));
                    }}
                    className="block w-full text-[11px] text-slate-300 file:mr-2 file:rounded file:border-0 file:bg-pink-600 file:px-2.5 file:py-1 file:text-[11px] file:font-semibold file:text-white cursor-pointer"
                  />
                  <input
                    type="text"
                    value={themeState.heroArtworkUrl || ''}
                    onChange={e => commitChange(prev => ({ ...prev, heroArtworkUrl: e.target.value }))}
                    placeholder="Or image URL (e.g. /images/lamp.png)"
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-white"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block space-y-1">
                      <span className="text-[10px] text-slate-400">
                        Image Animation ({ANIMATION_PRESET_OPTIONS.length - 1} Effects)
                      </span>
                      <select
                        value={themeState.heroArtworkAnimation?.preset || (festival?.isLegacyRoot ? 'swing-pendulum' : 'float-slow')}
                        onChange={e => {
                          const preset = e.target.value as WidgetAnimationPreset;
                          const opt = ANIMATION_PRESET_OPTIONS.find(o => o.id === preset);
                          commitChange(prev => ({
                            ...prev,
                            heroArtworkAnimation: {
                              preset,
                              durationMs: prev.heroArtworkAnimation?.durationMs || 3600,
                              delayMs: 0,
                              iteration: opt?.defaultIteration || 'infinite',
                            },
                          }));
                          setAnimationEpoch(n => n + 1);
                        }}
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-white"
                      >
                        {ANIMATION_PRESET_OPTIONS.map(opt => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[10px] text-slate-400">Duration (ms)</span>
                      <input
                        type="number"
                        min={300}
                        max={8000}
                        step={200}
                        value={themeState.heroArtworkAnimation?.durationMs || 3600}
                        onChange={e =>
                          commitChange(prev => ({
                            ...prev,
                            heroArtworkAnimation: {
                              preset: prev.heroArtworkAnimation?.preset || 'float-slow',
                              durationMs: Number(e.target.value) || 3600,
                              delayMs: 0,
                              iteration: prev.heroArtworkAnimation?.iteration || 'infinite',
                            },
                          }))
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-white"
                      />
                    </label>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[10px] text-slate-300">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={(themeState.heroArtworkAnimation?.iteration || 'infinite') === 'infinite'}
                        onChange={e =>
                          commitChange(prev => ({
                            ...prev,
                            heroArtworkAnimation: {
                              preset: prev.heroArtworkAnimation?.preset || (festival?.isLegacyRoot ? 'swing-pendulum' : 'float-slow'),
                              durationMs: prev.heroArtworkAnimation?.durationMs || 3600,
                              delayMs: 0,
                              iteration: e.target.checked ? 'infinite' : 'once',
                            },
                          }))
                        }
                        className="h-3.5 w-3.5 accent-amber-400"
                      />
                      <span>Loop Continuously (∞)</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setAnimationEpoch(n => n + 1)}
                      className="inline-flex items-center gap-1 text-[10px] text-sky-300 hover:underline cursor-pointer"
                    >
                      <Play className="h-3 w-3" />
                      Replay
                    </button>
                  </div>
                  <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer pt-1">
                    <span>Golden Animated Halo Rings</span>
                    <input
                      type="checkbox"
                      checked={themeState.heroShowHalo ?? Boolean(festival?.isLegacyRoot)}
                      onChange={e => commitChange(prev => ({ ...prev, heroShowHalo: e.target.checked }))}
                      className="h-4 w-4 accent-amber-400"
                    />
                  </label>
                </div>

                {/* 1D. Scroll Ribbon */}
                <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                  <label className="flex items-center justify-between text-xs font-semibold text-slate-200 cursor-pointer">
                    <span>Animated Scrolling Ribbon (3 Strips)</span>
                    <input
                      type="checkbox"
                      checked={Boolean(themeState.heroRibbonEnabled)}
                      onChange={e => commitChange(prev => ({ ...prev, heroRibbonEnabled: e.target.checked }))}
                      className="h-4 w-4 accent-amber-400"
                    />
                  </label>
                  {themeState.heroRibbonEnabled && (
                    <div className="space-y-2.5">
                      <label className="block space-y-1">
                        <span className="text-[10px] text-slate-400">Fallback Text (used when a strip has no PNG)</span>
                        <input
                          type="text"
                          maxLength={120}
                          value={themeState.heroRibbonText || ''}
                          onChange={e => commitChange(prev => ({ ...prev, heroRibbonText: e.target.value }))}
                          placeholder="Ribbon text (e.g. INSPIRAATH 25 · SUFFA CAMPUS)"
                          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                        />
                      </label>

                      <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2 space-y-1.5">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="font-bold text-slate-200">Overall Ribbon Zoom / Scale</span>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-amber-300">
                              {themeState.heroRibbonScalePercent ?? 100}%
                            </span>
                            {(themeState.heroRibbonScalePercent ?? 100) !== 100 && (
                              <button
                                type="button"
                                onClick={() => commitChange(prev => ({ ...prev, heroRibbonScalePercent: 100 }))}
                                className="text-[10px] text-slate-400 hover:underline cursor-pointer"
                              >
                                Reset
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              commitChange(prev => ({
                                ...prev,
                                heroRibbonScalePercent: Math.max(50, (prev.heroRibbonScalePercent ?? 100) - 10),
                              }))
                            }
                            aria-label="Zoom out all ribbons"
                            className="h-6 w-6 rounded border border-slate-700 bg-slate-950 text-xs font-bold text-slate-200 hover:border-amber-400 cursor-pointer"
                          >
                            −
                          </button>
                          <input
                            type="range"
                            min={50}
                            max={220}
                            step={5}
                            value={themeState.heroRibbonScalePercent ?? 100}
                            onChange={e =>
                              commitChange(prev => ({
                                ...prev,
                                heroRibbonScalePercent: Number(e.target.value) || 100,
                              }))
                            }
                            className="flex-1 accent-amber-400 cursor-pointer"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              commitChange(prev => ({
                                ...prev,
                                heroRibbonScalePercent: Math.min(220, (prev.heroRibbonScalePercent ?? 100) + 10),
                              }))
                            }
                            aria-label="Zoom in all ribbons"
                            className="h-6 w-6 rounded border border-slate-700 bg-slate-950 text-xs font-bold text-slate-200 hover:border-amber-400 cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                          Per-Ribbon Color &amp; Looping PNG
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            commitChange(prev => ({
                              ...prev,
                              heroRibbonTracks: [
                                { backgroundColor: '#BA200F', imageUrl: '/images/brand-ribbon-gold.png' },
                                { backgroundColor: '#2A0C0C', imageUrl: '/images/brand-ribbon-gold.png' },
                                { backgroundColor: '#FDBF0F', imageUrl: '/images/brand-ribbon-yellow.png' },
                              ],
                            }))
                          }
                          className="text-[10px] text-amber-300 hover:underline cursor-pointer"
                        >
                          Use Classic PNGs
                        </button>
                      </div>

                      {(
                        [
                          { idx: 0 as const, title: 'Ribbon 1 (Bottom)', defaultBg: '#BA1912', defaultFg: '#FFF8EE', defaultDeg: 1.5 },
                          { idx: 1 as const, title: 'Ribbon 2 (Middle)', defaultBg: '#2A0C0C', defaultFg: '#FDBF0F', defaultDeg: 0.4 },
                          { idx: 2 as const, title: 'Ribbon 3 (Top)', defaultBg: '#FDBF0F', defaultFg: '#1B090B', defaultDeg: -1.9 },
                        ] as const
                      ).map(strip => {
                        const track = themeState.heroRibbonTracks?.[strip.idx] || {};
                        const isTrackEnabled = track.enabled !== false;
                        return (
                          <div
                            key={strip.idx}
                            className={`space-y-1.5 rounded-lg border border-slate-800 bg-slate-900/70 p-2 transition ${
                              isTrackEnabled ? '' : 'opacity-65'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={isTrackEnabled}
                                  onChange={e =>
                                    updateRibbonTrack(strip.idx, { enabled: e.target.checked })
                                  }
                                  className="h-3.5 w-3.5 accent-amber-400 cursor-pointer"
                                />
                                <span className="text-[10px] font-bold text-slate-200">{strip.title}</span>
                              </label>
                              <div className="flex items-center gap-2">
                                <span
                                  className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                                    isTrackEnabled
                                      ? 'bg-emerald-500/15 text-emerald-300'
                                      : 'bg-slate-800 text-slate-400'
                                  }`}
                                >
                                  {isTrackEnabled ? 'ON' : 'OFF'}
                                </span>
                                {isTrackEnabled && track.imageUrl && (
                                  <button
                                    type="button"
                                    onClick={() => updateRibbonTrack(strip.idx, { imageUrl: '' })}
                                    className="text-[10px] text-rose-400 hover:underline cursor-pointer"
                                  >
                                    Clear PNG
                                  </button>
                                )}
                                {isTrackEnabled && (track.backgroundColor || track.textColor) && (
                                  <button
                                    type="button"
                                    onClick={() => updateRibbonTrack(strip.idx, { backgroundColor: '', textColor: '' })}
                                    className="text-[10px] text-slate-400 hover:underline cursor-pointer"
                                  >
                                    Reset Colors
                                  </button>
                                )}
                              </div>
                            </div>

                            {isTrackEnabled && (
                              <>
                            <div className="grid grid-cols-2 gap-1.5">
                              <label className="flex items-center justify-between gap-1.5 rounded border border-slate-700 bg-slate-950/70 px-1.5 py-1 text-[10px] text-slate-300">
                                <span>Ribbon Color</span>
                                <input
                                  type="color"
                                  value={
                                    isValidHexColor(track.backgroundColor)
                                      ? track.backgroundColor!
                                      : strip.defaultBg
                                  }
                                  onChange={e => updateRibbonTrack(strip.idx, { backgroundColor: e.target.value })}
                                  className="h-5 w-7 rounded border border-slate-700 bg-transparent cursor-pointer"
                                />
                              </label>
                              <label className="flex items-center justify-between gap-1.5 rounded border border-slate-700 bg-slate-950/70 px-1.5 py-1 text-[10px] text-slate-300">
                                <span>Text Color</span>
                                <input
                                  type="color"
                                  value={
                                    isValidHexColor(track.textColor)
                                      ? track.textColor!
                                      : strip.defaultFg
                                  }
                                  onChange={e => updateRibbonTrack(strip.idx, { textColor: e.target.value })}
                                  className="h-5 w-7 rounded border border-slate-700 bg-transparent cursor-pointer"
                                />
                              </label>
                            </div>

                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp,image/svg+xml"
                              disabled={uploadingImage}
                              onChange={async e => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                const url = await uploadBrandingAsset(file, `ribbon-${strip.idx + 1}`);
                                if (url) updateRibbonTrack(strip.idx, { imageUrl: url });
                              }}
                              className="block w-full text-[10px] text-slate-300 file:mr-2 file:rounded file:border-0 file:bg-pink-600 file:px-2 file:py-0.5 file:text-[10px] file:font-semibold file:text-white cursor-pointer"
                            />
                            <input
                              type="text"
                              value={track.imageUrl || ''}
                              onChange={e => updateRibbonTrack(strip.idx, { imageUrl: e.target.value })}
                              placeholder="Or PNG URL (loops across this strip)"
                              className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[10px] text-white"
                            />
                            <div className="rounded border border-slate-800 bg-slate-950/70 px-2 py-1.5 space-y-1">
                              <div className="flex items-center justify-between text-[10px]">
                                <span className="text-slate-300">Strip Zoom / Scale</span>
                                <div className="flex items-center gap-2">
                                  <span className="font-mono font-bold text-sky-300">
                                    {track.scalePercent ?? 100}%
                                  </span>
                                  {(track.scalePercent ?? 100) !== 100 && (
                                    <button
                                      type="button"
                                      onClick={() => updateRibbonTrack(strip.idx, { scalePercent: 100 })}
                                      className="text-[10px] text-slate-400 hover:underline cursor-pointer"
                                    >
                                      Reset
                                    </button>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateRibbonTrack(strip.idx, {
                                      scalePercent: Math.max(50, (track.scalePercent ?? 100) - 10),
                                    })
                                  }
                                  aria-label={`Zoom out ${strip.title}`}
                                  className="h-5 w-5 rounded border border-slate-700 bg-slate-900 text-[11px] font-bold text-slate-200 hover:border-sky-400 cursor-pointer"
                                >
                                  −
                                </button>
                                <input
                                  type="range"
                                  min={50}
                                  max={220}
                                  step={5}
                                  value={track.scalePercent ?? 100}
                                  onChange={e =>
                                    updateRibbonTrack(strip.idx, {
                                      scalePercent: Number(e.target.value) || 100,
                                    })
                                  }
                                  className="flex-1 accent-sky-400 cursor-pointer"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateRibbonTrack(strip.idx, {
                                      scalePercent: Math.min(220, (track.scalePercent ?? 100) + 10),
                                    })
                                  }
                                  aria-label={`Zoom in ${strip.title}`}
                                  className="h-5 w-5 rounded border border-slate-700 bg-slate-900 text-[11px] font-bold text-slate-200 hover:border-sky-400 cursor-pointer"
                                >
                                  +
                                </button>
                              </div>
                            </div>

                            {(() => {
                              const activeDeg = track.rotationDeg ?? strip.defaultDeg;
                              const isCustomDeg = track.rotationDeg !== undefined && track.rotationDeg !== strip.defaultDeg;
                              return (
                                <div className="rounded border border-slate-800 bg-slate-950/70 px-2 py-1.5 space-y-1">
                                  <div className="flex items-center justify-between text-[10px]">
                                    <span className="text-slate-300">Strip Tilt / Angle</span>
                                    <div className="flex items-center gap-2">
                                      <span className="font-mono font-bold text-amber-300">
                                        {activeDeg > 0 ? `+${activeDeg}` : activeDeg}°
                                      </span>
                                      {isCustomDeg && (
                                        <button
                                          type="button"
                                          onClick={() => updateRibbonTrack(strip.idx, { rotationDeg: strip.defaultDeg })}
                                          className="text-[10px] text-slate-400 hover:underline cursor-pointer"
                                        >
                                          Reset
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateRibbonTrack(strip.idx, {
                                          rotationDeg: Math.round(Math.max(-15, activeDeg - 0.5) * 10) / 10,
                                        })
                                      }
                                      aria-label={`Tilt ${strip.title} counter-clockwise`}
                                      className="h-5 w-5 rounded border border-slate-700 bg-slate-900 text-[11px] font-bold text-slate-200 hover:border-amber-400 cursor-pointer"
                                    >
                                      −
                                    </button>
                                    <input
                                      type="range"
                                      min={-15}
                                      max={15}
                                      step={0.5}
                                      value={activeDeg}
                                      onChange={e =>
                                        updateRibbonTrack(strip.idx, {
                                          rotationDeg: Number(e.target.value),
                                        })
                                      }
                                      className="flex-1 accent-amber-400 cursor-pointer"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateRibbonTrack(strip.idx, {
                                          rotationDeg: Math.round(Math.min(15, activeDeg + 0.5) * 10) / 10,
                                        })
                                      }
                                      aria-label={`Tilt ${strip.title} clockwise`}
                                      className="h-5 w-5 rounded border border-slate-700 bg-slate-900 text-[11px] font-bold text-slate-200 hover:border-amber-400 cursor-pointer"
                                    >
                                      +
                                    </button>
                                  </div>
                                </div>
                              );
                            })()}
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 1E. Hero Typography & Responsive (Desktop / Tablet / Mobile) */}
                <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                      Hero Fonts &amp; Responsive ({device.toUpperCase()})
                    </p>
                    <div className="flex rounded-md border border-slate-700 bg-slate-900 p-0.5 text-[10px]">
                      {(['desktop', 'tablet', 'mobile'] as const).map(d => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setDevice(d)}
                          className={`px-2 py-0.5 rounded capitalize cursor-pointer ${
                            device === d ? 'bg-pink-600 text-white font-bold' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>

                  <FestivalFontPicker
                    variant="dark"
                    testId="hero-title-font-picker"
                    label="Hero Title Font"
                    previewLabel=""
                    value={themeState.festivalNameFont || DEFAULT_FESTIVAL_NAME_FONT}
                    previewName={localized.festivalName || 'Festival'}
                    onChange={font => commitChange(prev => ({ ...prev, festivalNameFont: font }))}
                  />

                  <FestivalFontPicker
                    variant="dark"
                    testId="hero-body-font-picker"
                    label="Hero Body & UI Font"
                    previewLabel=""
                    value={themeState.bodyFont || 'Sora'}
                    previewName={localized.tagline || 'Official Portal'}
                    onChange={font => commitChange(prev => ({ ...prev, bodyFont: font, fontFamily: font }))}
                  />

                  <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-800/80">
                    <label className="block space-y-1">
                      <span className="text-[10px] text-slate-400">
                        Title Size on {device} (px)
                      </span>
                      <input
                        type="number"
                        min={18}
                        max={96}
                        value={
                          themeState.responsive?.[device]?.heroTitleSizePx ??
                          (device === 'mobile' ? 30 : device === 'tablet' ? 42 : 56)
                        }
                        onChange={e =>
                          updateDeviceResponsive({ heroTitleSizePx: Number(e.target.value) || undefined })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-white"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[10px] text-slate-400">
                        Body Size on {device} (px)
                      </span>
                      <input
                        type="number"
                        min={12}
                        max={32}
                        value={
                          themeState.responsive?.[device]?.heroBodySizePx ??
                          (device === 'mobile' ? 14 : device === 'tablet' ? 15 : 16)
                        }
                        onChange={e =>
                          updateDeviceResponsive({ heroBodySizePx: Number(e.target.value) || undefined })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-white"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="block space-y-1">
                      <span className="text-[10px] text-slate-400">{device} Alignment</span>
                      <select
                        value={themeState.responsive?.[device]?.heroTextAlign || (themeState.heroLayout === 'centered' ? 'center' : 'left')}
                        onChange={e =>
                          updateDeviceResponsive({
                            heroTextAlign: e.target.value as 'left' | 'center',
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-white"
                      >
                        <option value="left">Left</option>
                        <option value="center">Center</option>
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[10px] text-slate-400">{device} Padding</span>
                      <select
                        value={themeState.responsive?.[device]?.heroPadding || 'normal'}
                        onChange={e =>
                          updateDeviceResponsive({
                            heroPadding: e.target.value as 'compact' | 'normal' | 'spacious',
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-white"
                      >
                        <option value="compact">Compact</option>
                        <option value="normal">Normal</option>
                        <option value="spacious">Spacious</option>
                      </select>
                    </label>
                  </div>

                  <div className="flex flex-col gap-1.5 pt-1">
                    <label className="flex items-center justify-between text-[11px] text-slate-300 cursor-pointer">
                      <span>Hide Hero Right Image on {device}</span>
                      <input
                        type="checkbox"
                        checked={Boolean(themeState.responsive?.[device]?.hideHeroArtwork)}
                        onChange={e => updateDeviceResponsive({ hideHeroArtwork: e.target.checked })}
                        className="h-3.5 w-3.5 accent-amber-400"
                      />
                    </label>
                    <label className="flex items-center justify-between text-[11px] text-slate-300 cursor-pointer">
                      <span>Hide Scroll Ribbon on {device}</span>
                      <input
                        type="checkbox"
                        checked={Boolean(themeState.responsive?.[device]?.hideHeroRibbon)}
                        onChange={e => updateDeviceResponsive({ hideHeroRibbon: e.target.checked })}
                        className="h-3.5 w-3.5 accent-amber-400"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'content' && (
              <div className="space-y-4">
                <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                      Section 2 · Below-Hero Content
                    </p>
                    <button
                      type="button"
                      onClick={() => contentSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                      className="rounded bg-slate-800 hover:bg-slate-700 px-2 py-0.5 text-[10px] font-bold text-sky-300 cursor-pointer"
                    >
                      Focus Preview ↓
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    Main content showcase directly below the Hero section. Long text wraps cleanly inside the page on mobile, tablet &amp; desktop.
                  </p>
                  <label className="flex items-center justify-between text-xs font-semibold text-white cursor-pointer pt-1">
                    <span>Show Section 2 Content Band</span>
                    <input
                      type="checkbox"
                      checked={festival?.isLegacyRoot ? themeState.themeExposition?.enabled !== false : Boolean(themeState.themeExposition?.enabled)}
                      onChange={e =>
                        commitChange(prev => ({
                          ...prev,
                          themeExposition: {
                            ...(prev.themeExposition || {}),
                            enabled: e.target.checked,
                          },
                        }))
                      }
                      className="h-4 w-4 accent-amber-400"
                    />
                  </label>
                </div>

                <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-400">Small Eyebrow Badge</span>
                    <input
                      type="text"
                      maxLength={80}
                      value={themeState.themeExposition?.eyebrow || ''}
                      onChange={e =>
                        commitChange(prev => ({
                          ...prev,
                          themeExposition: { ...(prev.themeExposition || {}), eyebrow: e.target.value },
                        }))
                      }
                      placeholder="The Idea Behind the Theme"
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-400">Section Heading</span>
                    <input
                      type="text"
                      maxLength={140}
                      value={themeState.themeExposition?.heading || ''}
                      onChange={e =>
                        commitChange(prev => ({
                          ...prev,
                          themeExposition: { ...(prev.themeExposition || {}), heading: e.target.value },
                        }))
                      }
                      placeholder="e.g. Proactive Paradigms"
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-400">Main Content Body</span>
                    <textarea
                      rows={5}
                      maxLength={1200}
                      value={themeState.themeExposition?.body || ''}
                      onChange={e =>
                        commitChange(prev => ({
                          ...prev,
                          themeExposition: { ...(prev.themeExposition || {}), body: e.target.value },
                        }))
                      }
                      placeholder="Write the main story, theme philosophy, or festival welcome content..."
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white leading-relaxed"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-[11px] text-slate-400 space-y-1">
                      <span>Container Width</span>
                      <select
                        value={themeState.themeExposition?.containerWidth || 'medium'}
                        onChange={e =>
                          commitChange(prev => ({
                            ...prev,
                            themeExposition: {
                              ...(prev.themeExposition || {}),
                              containerWidth: e.target.value as 'narrow' | 'medium' | 'wide',
                            },
                          }))
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-white"
                      >
                        <option value="narrow">Narrow (672px)</option>
                        <option value="medium">Medium (896px)</option>
                        <option value="wide">Wide (1152px)</option>
                      </select>
                    </label>
                    <label className="text-[11px] text-slate-400 space-y-1">
                      <span>Text Alignment</span>
                      <select
                        value={themeState.themeExposition?.textAlign || 'center'}
                        onChange={e =>
                          commitChange(prev => ({
                            ...prev,
                            themeExposition: {
                              ...(prev.themeExposition || {}),
                              textAlign: e.target.value as 'left' | 'center' | 'right',
                            },
                          }))
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-white"
                      >
                        <option value="left">Left</option>
                        <option value="center">Center</option>
                        <option value="right">Right</option>
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-[11px] text-slate-400 space-y-1">
                      <span>Background Color</span>
                      <input
                        type="color"
                        value={
                          isValidHexColor(themeState.themeExposition?.backgroundColor)
                            ? themeState.themeExposition!.backgroundColor!
                            : '#FDBF0F'
                        }
                        onChange={e =>
                          commitChange(prev => ({
                            ...prev,
                            themeExposition: { ...(prev.themeExposition || {}), backgroundColor: e.target.value },
                          }))
                        }
                        className="h-8 w-full rounded border border-slate-700 bg-slate-900 cursor-pointer"
                      />
                    </label>
                    <label className="text-[11px] text-slate-400 space-y-1">
                      <span>Text Color</span>
                      <input
                        type="color"
                        value={
                          isValidHexColor(themeState.themeExposition?.textColor)
                            ? themeState.themeExposition!.textColor!
                            : '#1A080B'
                        }
                        onChange={e =>
                          commitChange(prev => ({
                            ...prev,
                            themeExposition: { ...(prev.themeExposition || {}), textColor: e.target.value },
                          }))
                        }
                        className="h-8 w-full rounded border border-slate-700 bg-slate-900 cursor-pointer"
                      />
                    </label>
                  </div>
                </div>

                {/* Section 2 Typography & Per-Device Responsive Tuning */}
                <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                      Section 2 Fonts &amp; Responsive ({device.toUpperCase()})
                    </p>
                    <div className="flex rounded-md border border-slate-700 bg-slate-900 p-0.5 text-[10px]">
                      {(['desktop', 'tablet', 'mobile'] as const).map(d => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setDevice(d)}
                          className={`px-2 py-0.5 rounded capitalize cursor-pointer ${
                            device === d ? 'bg-pink-600 text-white font-bold' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-slate-400">Section 2 Headings Font</span>
                      {themeState.themeExposition?.headingFont && (
                        <button
                          type="button"
                          onClick={() =>
                            commitChange(prev => ({
                              ...prev,
                              themeExposition: { ...(prev.themeExposition || {}), headingFont: '' },
                            }))
                          }
                          className="text-[10px] text-amber-300 hover:underline cursor-pointer"
                        >
                          Use Global
                        </button>
                      )}
                    </div>
                    <FestivalFontPicker
                      variant="dark"
                      testId="section2-heading-font-picker"
                      label=""
                      previewLabel=""
                      value={themeState.themeExposition?.headingFont || themeState.headingFont || DEFAULT_FESTIVAL_NAME_FONT}
                      previewName={themeState.themeExposition?.heading || 'Heading'}
                      onChange={font =>
                        commitChange(prev => ({
                          ...prev,
                          themeExposition: { ...(prev.themeExposition || {}), headingFont: font },
                        }))
                      }
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-slate-400">Section 2 Body Font</span>
                      {themeState.themeExposition?.bodyFont && (
                        <button
                          type="button"
                          onClick={() =>
                            commitChange(prev => ({
                              ...prev,
                              themeExposition: { ...(prev.themeExposition || {}), bodyFont: '' },
                            }))
                          }
                          className="text-[10px] text-amber-300 hover:underline cursor-pointer"
                        >
                          Use Global
                        </button>
                      )}
                    </div>
                    <FestivalFontPicker
                      variant="dark"
                      testId="section2-body-font-picker"
                      label=""
                      previewLabel=""
                      value={themeState.themeExposition?.bodyFont || themeState.bodyFont || 'Sora'}
                      previewName={themeState.themeExposition?.body || 'Body content'}
                      onChange={font =>
                        commitChange(prev => ({
                          ...prev,
                          themeExposition: { ...(prev.themeExposition || {}), bodyFont: font },
                        }))
                      }
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-slate-800/80">
                    <label className="block space-y-1">
                      <span className="text-[10px] text-slate-400">Head ({device})</span>
                      <input
                        type="number"
                        min={16}
                        max={72}
                        value={
                          themeState.responsive?.[device]?.section2HeadingSizePx ??
                          (device === 'mobile' ? 22 : device === 'tablet' ? 28 : 34)
                        }
                        onChange={e =>
                          updateDeviceResponsive({ section2HeadingSizePx: Number(e.target.value) || undefined })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[11px] text-white"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[10px] text-slate-400">Body ({device})</span>
                      <input
                        type="number"
                        min={12}
                        max={32}
                        value={
                          themeState.responsive?.[device]?.section2BodySizePx ??
                          (device === 'mobile' ? 15 : device === 'tablet' ? 16 : 17)
                        }
                        onChange={e =>
                          updateDeviceResponsive({ section2BodySizePx: Number(e.target.value) || undefined })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[11px] text-white"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[10px] text-slate-400">Align ({device})</span>
                      <select
                        value={
                          themeState.responsive?.[device]?.section2TextAlign ||
                          themeState.themeExposition?.textAlign ||
                          'center'
                        }
                        onChange={e =>
                          updateDeviceResponsive({
                            section2TextAlign: e.target.value as 'left' | 'center' | 'right',
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[11px] text-white"
                      >
                        <option value="left">Left</option>
                        <option value="center">Center</option>
                        <option value="right">Right</option>
                      </select>
                    </label>
                  </div>
                </div>

                {/* Section 2 Extra Text Containers */}
                <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                      Section 2 Text Containers ({(themeState.themeExposition?.blocks || []).length})
                    </p>
                    <button
                      type="button"
                      onClick={addSection2TextContainer}
                      className="inline-flex items-center gap-1 rounded bg-emerald-500 hover:bg-emerald-400 px-2 py-1 text-[10px] font-extrabold text-slate-950 cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                      Add Text Container
                    </button>
                  </div>

                  {(themeState.themeExposition?.blocks || []).length === 0 ? (
                    <p className="text-[11px] text-slate-400">
                      Add separate wrapped text cards/containers inside Section 2 so multiple notes never overflow the page.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {(themeState.themeExposition?.blocks || []).map((blk, idx) => (
                        <div
                          key={blk.id}
                          className="space-y-2 rounded-lg border border-slate-700 bg-slate-900/80 p-2.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold text-slate-200">
                              Text Container #{idx + 1}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => moveSection2Block(blk.id, 'up')}
                                className="rounded p-0.5 text-slate-300 hover:bg-slate-800 cursor-pointer"
                                title="Move Up"
                              >
                                <ArrowUp className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveSection2Block(blk.id, 'down')}
                                className="rounded p-0.5 text-slate-300 hover:bg-slate-800 cursor-pointer"
                                title="Move Down"
                              >
                                <ArrowDown className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteSection2Block(blk.id)}
                                className="rounded p-0.5 text-rose-400 hover:bg-slate-800 cursor-pointer"
                                title="Delete"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                          <input
                            type="text"
                            maxLength={140}
                            value={blk.heading || ''}
                            onChange={e => updateSection2Block(blk.id, { heading: e.target.value })}
                            placeholder="Container heading..."
                            className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                          />
                          <textarea
                            rows={3}
                            maxLength={1200}
                            value={blk.body || ''}
                            onChange={e => updateSection2Block(blk.id, { body: e.target.value })}
                            placeholder="Wrapped text content..."
                            className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white leading-relaxed"
                          />
                          <div className="grid grid-cols-3 gap-1.5">
                            <select
                              value={blk.align || 'center'}
                              onChange={e =>
                                updateSection2Block(blk.id, {
                                  align: e.target.value as 'left' | 'center' | 'right',
                                })
                              }
                              className="rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[10px] text-white"
                            >
                              <option value="left">Left</option>
                              <option value="center">Center</option>
                              <option value="right">Right</option>
                            </select>
                            <label className="flex items-center justify-between gap-1 rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[10px] text-slate-300">
                              <span>BG</span>
                              <input
                                type="color"
                                value={isValidHexColor(blk.backgroundColor) ? blk.backgroundColor! : '#FFFDF7'}
                                onChange={e => updateSection2Block(blk.id, { backgroundColor: e.target.value })}
                                className="h-4 w-5 bg-transparent cursor-pointer"
                              />
                            </label>
                            <label className="flex items-center justify-between gap-1 rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[10px] text-slate-300">
                              <span>Text</span>
                              <input
                                type="color"
                                value={isValidHexColor(blk.textColor) ? blk.textColor! : '#1A080B'}
                                onChange={e => updateSection2Block(blk.id, { textColor: e.target.value })}
                                className="h-4 w-5 bg-transparent cursor-pointer"
                              />
                            </label>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="border-t border-slate-800 pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      handleApplyStarterBlock('announcement');
                      setActiveTab('extra');
                      setExtraSubTab('inspect');
                    }}
                    className="w-full rounded-xl border border-dashed border-sky-400/50 bg-sky-500/10 hover:bg-sky-500/20 px-3 py-2.5 text-xs font-bold text-sky-300 cursor-pointer transition"
                  >
                    + Add Optional Extra Section Below
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'extra' && (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-950 p-1 text-[11px] font-bold">
                  {(
                    [
                      ['add', 'Add Blocks'],
                      ['inspect', 'Inspector'],
                      ['layers', `Layers (${sections.length})`],
                    ] as const
                  ).map(([sub, label]) => (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => setExtraSubTab(sub)}
                      className={`rounded-md py-1.5 cursor-pointer transition ${
                        extraSubTab === sub ? 'bg-pink-600 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {extraSubTab === 'add' && (
                  <>
                <div className="space-y-2">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Placement for Extra Section
                    </span>
                    <select
                      value={targetPlacement}
                      onChange={e => setTargetPlacement(e.target.value as ThemeBuilderSectionPlacement)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
                    >
                      {(Object.keys(PLACEMENT_LABELS) as ThemeBuilderSectionPlacement[]).map(p => (
                        <option key={p} value={p}>
                          {PLACEMENT_LABELS[p]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Add Elementor Widgets {selectedSection ? `→ ${selectedSection.title}` : ''}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        ['image', ImagePlus, 'Image / Art'],
                        ['heading', Heading, 'Heading'],
                        ['text', Type, 'Extra Text'],
                        ['button', MousePointerClick, 'CTA Button'],
                        ['spacer', Box, 'Spacer'],
                      ] as const
                    ).map(([wType, Icon, label]) => (
                      <button
                        key={wType}
                        type="button"
                        onClick={() => handleAddWidget(wType)}
                        className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950/70 p-3 text-xs font-semibold text-slate-200 hover:border-pink-500 hover:bg-slate-800 cursor-pointer transition"
                      >
                        <Icon className="h-5 w-5 text-pink-400" />
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Add Empty Container
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {([1, 2, 3] as const).map(cols => (
                      <button
                        key={cols}
                        type="button"
                        onClick={() => handleAddSection(cols, targetPlacement)}
                        className="flex flex-col items-center gap-1 rounded-xl border border-slate-700 bg-slate-950/70 py-2.5 text-[11px] font-semibold text-slate-200 hover:border-sky-400 cursor-pointer"
                      >
                        <Columns className="h-4 w-4 text-sky-400" />
                        <span>{cols} Col</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 border-t border-slate-800 pt-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Quick Animated Starter Blocks
                  </p>
                  <button
                    type="button"
                    onClick={() => handleApplyStarterBlock('hero-art')}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/80 p-3 text-left hover:border-amber-400 cursor-pointer"
                  >
                    <p className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5" /> Floating Hero Artwork Stage
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Animated floating PNG/SVG artwork + title placed in Hero Right Stage
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyStarterBlock('announcement')}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/80 p-3 text-left hover:border-amber-400 cursor-pointer"
                  >
                    <p className="text-xs font-bold text-white">Animated Heading + Extra Text + Button</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Adds a centered showcase container right below the hero banner
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyStarterBlock('feature-duo')}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/80 p-3 text-left hover:border-amber-400 cursor-pointer"
                  >
                    <p className="text-xs font-bold text-white">2-Column Image + Story Container</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Side-by-side uploaded image &amp; extra description text block
                    </p>
                  </button>
                </div>
              </>
            )}

            {extraSubTab === 'inspect' && (
              <div className="space-y-4">
                {selectedWidget && selectedSection ? (
                  <>
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-pink-400">
                          Editing {selectedWidget.type} Widget
                        </span>
                        <p className="text-xs font-semibold text-white">{selectedSection.title}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteWidget(selectedSection.id, selectedWidget.id)}
                        className="rounded-lg bg-red-500/15 px-2 py-1 text-[11px] font-semibold text-red-300 hover:bg-red-500/25 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>

                    {(selectedWidget.type === 'heading' ||
                      selectedWidget.type === 'text' ||
                      selectedWidget.type === 'button') && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-slate-300">
                            Content ({FESTIVAL_LOCALE_META[canvasLocale].nativeLabel})
                          </span>
                          <span className="text-[10px] text-amber-300">
                            {canvasLocale === 'ar' ? 'RTL Active' : canvasLocale.toUpperCase()}
                          </span>
                        </div>
                        <textarea
                          dir={dir}
                          rows={selectedWidget.type === 'text' ? 4 : 2}
                          value={
                            selectedWidget.localizedText?.[canvasLocale] ??
                            selectedWidget.text ??
                            ''
                          }
                          onChange={e => {
                            const val = e.target.value;
                            updateSelectedWidget({
                              ...(canvasLocale === 'en' ? { text: val } : {}),
                              localizedText: {
                                ...(selectedWidget.localizedText || {}),
                                [canvasLocale]: val,
                              },
                            });
                          }}
                          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                        />

                        {selectedWidget.type === 'heading' && (
                          <div className="grid grid-cols-2 gap-2">
                            <label className="block space-y-1">
                              <span className="text-[11px] text-slate-400">HTML Tag</span>
                              <select
                                value={selectedWidget.headingTag || 'h2'}
                                onChange={e =>
                                  updateSelectedWidget({
                                    headingTag: e.target.value as 'h1' | 'h2' | 'h3',
                                  })
                                }
                                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
                              >
                                <option value="h1">H1</option>
                                <option value="h2">H2</option>
                                <option value="h3">H3</option>
                              </select>
                            </label>
                            <label className="block space-y-1">
                              <span className="text-[11px] text-slate-400">Font Size</span>
                              <select
                                value={selectedWidget.fontSize || '2xl'}
                                onChange={e =>
                                  updateSelectedWidget({
                                    fontSize: e.target.value as ThemeBuilderWidget['fontSize'],
                                  })
                                }
                                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
                              >
                                {(['sm', 'base', 'lg', 'xl', '2xl', '3xl', '4xl'] as const).map(s => (
                                  <option key={s} value={s}>{s.toUpperCase()}</option>
                                ))}
                              </select>
                            </label>
                          </div>
                        )}

                        {selectedWidget.type === 'button' && (
                          <div className="grid grid-cols-2 gap-2">
                            <label className="block space-y-1">
                              <span className="text-[11px] text-slate-400">Link / Anchor</span>
                              <input
                                type="text"
                                value={selectedWidget.href || '#results-directory'}
                                onChange={e => updateSelectedWidget({ href: e.target.value })}
                                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
                              />
                            </label>
                            <label className="block space-y-1">
                              <span className="text-[11px] text-slate-400">Button Style</span>
                              <select
                                value={selectedWidget.buttonVariant || 'solid'}
                                onChange={e =>
                                  updateSelectedWidget({
                                    buttonVariant: e.target.value as 'solid' | 'outline' | 'glow',
                                  })
                                }
                                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
                              >
                                <option value="solid">Solid Accent</option>
                                <option value="glow">Accent Halo Glow</option>
                                <option value="outline">Outline</option>
                              </select>
                            </label>
                          </div>
                        )}

                        <div className="grid grid-cols-2 gap-2">
                          <label className="block space-y-1">
                            <span className="text-[11px] text-slate-400">Text Color</span>
                            <input
                              type="color"
                              value={isValidHexColor(selectedWidget.textColor) ? selectedWidget.textColor : '#FFFFFF'}
                              onChange={e => updateSelectedWidget({ textColor: e.target.value })}
                              className="h-8 w-full rounded border border-slate-700 bg-slate-950 cursor-pointer"
                            />
                          </label>
                          <label className="block space-y-1">
                            <span className="text-[11px] text-slate-400">Alignment</span>
                            <select
                              value={selectedWidget.align || 'center'}
                              onChange={e =>
                                updateSelectedWidget({
                                  align: e.target.value as 'left' | 'center' | 'right',
                                })
                              }
                              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
                            >
                              <option value="left">Left</option>
                              <option value="center">Center</option>
                              <option value="right">Right</option>
                            </select>
                          </label>
                        </div>

                        <div className="space-y-1 pt-1 border-t border-slate-800/80">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] text-slate-400">
                              Widget Font Family (Optional Override)
                            </span>
                            {selectedWidget.fontFamily && (
                              <button
                                type="button"
                                onClick={() => updateSelectedWidget({ fontFamily: '' })}
                                className="text-[10px] text-amber-300 hover:underline cursor-pointer"
                              >
                                Use Global
                              </button>
                            )}
                          </div>
                          <FestivalFontPicker
                            variant="dark"
                            testId="widget-font-picker"
                            label=""
                            previewLabel=""
                            value={
                              selectedWidget.fontFamily ||
                              (selectedWidget.type === 'heading'
                                ? themeState.headingFont || DEFAULT_FESTIVAL_NAME_FONT
                                : themeState.bodyFont || 'Sora')
                            }
                            previewName={
                              selectedWidget.localizedText?.[canvasLocale] ||
                              selectedWidget.text ||
                              'Sample Text'
                            }
                            onChange={font => updateSelectedWidget({ fontFamily: font })}
                          />
                        </div>
                      </div>
                    )}

                    {selectedWidget.type === 'image' && (
                      <div className="space-y-3">
                        <div className="rounded-xl border border-slate-700 bg-slate-950 p-3 space-y-2">
                          <label className="block text-[11px] font-bold text-sky-300">
                            Upload Artwork / Image (PNG, JPG, WebP, SVG)
                          </label>
                          <label className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-sky-500 hover:bg-sky-400 px-3 py-2 text-xs font-bold text-slate-950 cursor-pointer">
                            <Upload className="h-3.5 w-3.5" />
                            <span>{uploadingImage ? 'Uploading…' : 'Choose Image File'}</span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp,image/svg+xml"
                              className="sr-only"
                              disabled={uploadingImage}
                              onChange={e => {
                                const file = e.target.files?.[0];
                                if (file) handleUploadImageForWidget(file);
                              }}
                            />
                          </label>
                        </div>

                        <label className="block space-y-1">
                          <span className="text-[11px] text-slate-400">Or Direct Image URL</span>
                          <input
                            type="text"
                            value={selectedWidget.imageUrl || ''}
                            onChange={e => updateSelectedWidget({ imageUrl: e.target.value })}
                            placeholder="https://... or /images/lamp.png"
                            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                          />
                        </label>

                        <div className="grid grid-cols-2 gap-2">
                          <label className="block space-y-1">
                            <span className="text-[11px] text-slate-400">
                              Width ({selectedWidget.imageWidthPct ?? 100}%)
                            </span>
                            <input
                              type="range"
                              min={20}
                              max={100}
                              value={selectedWidget.imageWidthPct ?? 100}
                              onChange={e =>
                                updateSelectedWidget({ imageWidthPct: Number(e.target.value) })
                              }
                              className="w-full accent-pink-500"
                            />
                          </label>
                          <label className="block space-y-1">
                            <span className="text-[11px] text-slate-400">
                              Max Height ({selectedWidget.imageMaxHeightPx ?? 360}px)
                            </span>
                            <input
                              type="range"
                              min={80}
                              max={720}
                              step={10}
                              value={selectedWidget.imageMaxHeightPx ?? 360}
                              onChange={e =>
                                updateSelectedWidget({ imageMaxHeightPx: Number(e.target.value) })
                              }
                              className="w-full accent-pink-500"
                            />
                          </label>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <label className="block space-y-1">
                            <span className="text-[11px] text-slate-400">Fit</span>
                            <select
                              value={selectedWidget.objectFit || 'contain'}
                              onChange={e =>
                                updateSelectedWidget({ objectFit: e.target.value as 'contain' | 'cover' })
                              }
                              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
                            >
                              <option value="contain">Contain (Full Artwork)</option>
                              <option value="cover">Cover (Crop Fill)</option>
                            </select>
                          </label>
                          <label className="block space-y-1">
                            <span className="text-[11px] text-slate-400">Corners</span>
                            <select
                              value={selectedWidget.borderRadius || 'xl'}
                              onChange={e =>
                                updateSelectedWidget({
                                  borderRadius: e.target.value as 'none' | 'md' | 'xl' | 'full',
                                })
                              }
                              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
                            >
                              <option value="none">Square</option>
                              <option value="md">Soft</option>
                              <option value="xl">Rounded</option>
                              <option value="full">Circle / Pill</option>
                            </select>
                          </label>
                        </div>

                        <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
                          <span>Drop Shadow Glow</span>
                          <input
                            type="checkbox"
                            checked={Boolean(selectedWidget.dropShadow)}
                            onChange={e => updateSelectedWidget({ dropShadow: e.target.checked })}
                            className="h-4 w-4 accent-pink-500"
                          />
                        </label>
                      </div>
                    )}

                    {selectedWidget.type === 'spacer' && (
                      <label className="block space-y-1">
                        <span className="text-[11px] text-slate-400">
                          Height ({selectedWidget.spacerHeightPx ?? 32}px)
                        </span>
                        <input
                          type="range"
                          min={8}
                          max={200}
                          value={selectedWidget.spacerHeightPx ?? 32}
                          onChange={e => updateSelectedWidget({ spacerHeightPx: Number(e.target.value) })}
                          className="w-full accent-pink-500"
                        />
                      </label>
                    )}

                    {/* Per-Widget Animation Settings (Images, Text, Headings, Buttons) */}
                    {selectedWidget.type !== 'spacer' && (
                      <div className="rounded-xl border border-slate-700 bg-slate-950/80 p-3 space-y-3">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                          <Sparkles className="h-3.5 w-3.5" /> Motion &amp; Animation
                        </p>

                        <label className="block space-y-1">
                          <span className="text-[11px] text-slate-400">Animation Effect</span>
                          <select
                            value={selectedWidget.animation?.preset || 'none'}
                            onChange={e => {
                              const preset = e.target.value as WidgetAnimationPreset;
                              const meta = ANIMATION_PRESET_OPTIONS.find(o => o.id === preset);
                              updateSelectedWidget({
                                animation: {
                                  preset,
                                  durationMs:
                                    meta?.defaultIteration === 'infinite'
                                      ? 3600
                                      : selectedWidget.animation?.durationMs || 800,
                                  delayMs: selectedWidget.animation?.delayMs || 0,
                                  iteration: meta?.defaultIteration || 'once',
                                },
                              });
                              setAnimationEpoch(n => n + 1);
                            }}
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                          >
                            {ANIMATION_PRESET_OPTIONS.map(opt => (
                              <option key={opt.id} value={opt.id}>{opt.label}</option>
                            ))}
                          </select>
                        </label>

                        {selectedWidget.animation?.preset && selectedWidget.animation.preset !== 'none' && (
                          <div className="grid grid-cols-3 gap-2">
                            <label className="block space-y-1">
                              <span className="text-[10px] text-slate-400">Duration (ms)</span>
                              <input
                                type="number"
                                min={200}
                                max={8000}
                                step={100}
                                value={selectedWidget.animation.durationMs ?? 800}
                                onChange={e =>
                                  updateSelectedWidget({
                                    animation: {
                                      ...selectedWidget.animation!,
                                      durationMs: Number(e.target.value) || 800,
                                    },
                                  })
                                }
                                className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
                              />
                            </label>
                            <label className="block space-y-1">
                              <span className="text-[10px] text-slate-400">Delay (ms)</span>
                              <input
                                type="number"
                                min={0}
                                max={5000}
                                step={100}
                                value={selectedWidget.animation.delayMs ?? 0}
                                onChange={e =>
                                  updateSelectedWidget({
                                    animation: {
                                      ...selectedWidget.animation!,
                                      delayMs: Number(e.target.value) || 0,
                                    },
                                  })
                                }
                                className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
                              />
                            </label>
                            <label className="block space-y-1">
                              <span className="text-[10px] text-slate-400">Repeat</span>
                              <select
                                value={selectedWidget.animation.iteration || 'once'}
                                onChange={e =>
                                  updateSelectedWidget({
                                    animation: {
                                      ...selectedWidget.animation!,
                                      iteration: e.target.value as 'once' | 'infinite',
                                    },
                                  })
                                }
                                className="w-full rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-xs text-white"
                              >
                                <option value="once">Once</option>
                                <option value="infinite">Loop</option>
                              </select>
                            </label>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                ) : selectedSection ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-sky-400">
                          Container Section
                        </span>
                        <p className="text-xs font-bold text-white">{selectedSection.title}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteSection(selectedSection.id)}
                        className="rounded-lg bg-red-500/15 px-2 py-1 text-[11px] font-semibold text-red-300 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>

                    <label className="block space-y-1">
                      <span className="text-[11px] text-slate-400">Container Name</span>
                      <input
                        type="text"
                        value={selectedSection.title}
                        onChange={e => updateSelectedSection({ title: e.target.value })}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11px] text-slate-400">Page Placement</span>
                      <select
                        value={selectedSection.placement}
                        onChange={e =>
                          updateSelectedSection({
                            placement: e.target.value as ThemeBuilderSectionPlacement,
                          })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                      >
                        {(Object.keys(PLACEMENT_LABELS) as ThemeBuilderSectionPlacement[]).map(p => (
                          <option key={p} value={p}>{PLACEMENT_LABELS[p]}</option>
                        ))}
                      </select>
                    </label>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="block space-y-1">
                        <span className="text-[11px] text-slate-400">Columns</span>
                        <select
                          value={selectedSection.columns}
                          onChange={e =>
                            updateSelectedSection({ columns: Number(e.target.value) as 1 | 2 | 3 })
                          }
                          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
                        >
                          <option value={1}>1 Column</option>
                          <option value={2}>2 Columns</option>
                          <option value={3}>3 Columns</option>
                        </select>
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11px] text-slate-400">Background</span>
                        <div className="flex gap-1">
                          <input
                            type="color"
                            value={
                              isValidHexColor(selectedSection.backgroundColor)
                                ? selectedSection.backgroundColor
                                : '#1B090B'
                            }
                            onChange={e => updateSelectedSection({ backgroundColor: e.target.value })}
                            className="h-8 w-full rounded border border-slate-700 bg-slate-950 cursor-pointer"
                          />
                          {selectedSection.backgroundColor && (
                            <button
                              type="button"
                              onClick={() => updateSelectedSection({ backgroundColor: undefined })}
                              className="rounded border border-slate-700 px-2 text-[10px] text-slate-300"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                      </label>
                    </div>

                    <div className="pt-2 border-t border-slate-800 space-y-2">
                      <p className="text-[11px] font-bold text-slate-300">Add Widget Inside Container</p>
                      <div className="flex flex-wrap gap-1.5">
                        {(['image', 'heading', 'text', 'button'] as const).map(wType => (
                          <button
                            key={wType}
                            type="button"
                            onClick={() => handleAddWidget(wType, selectedSection.id)}
                            className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-semibold text-white hover:border-pink-500 cursor-pointer"
                          >
                            + {wType}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 py-8 text-center">
                    Click any Container or Widget on the Elementor canvas to inspect &amp; animate it.
                  </p>
                )}
              </div>
            )}

            {extraSubTab === 'layers' && (
              <div className="space-y-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Page Layers &amp; Tree ({sections.length} Containers)
                </p>
                {sections.length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center">
                    No optional extra sections yet. Switch to Add Blocks above if you want extra sections.
                  </p>
                ) : (
                  sections.map(sec => (
                    <div key={sec.id} className="rounded-xl border border-slate-800 bg-slate-950/75 p-2.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSectionId(sec.id);
                            setSelectedWidgetId(null);
                            setActiveTab('extra');
                            setExtraSubTab('inspect');
                          }}
                          className="text-left text-xs font-bold text-sky-300 truncate cursor-pointer"
                        >
                          {sec.title} ({sec.placement})
                        </button>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              updateSections(prev =>
                                prev.map(s => (s.id === sec.id ? { ...s, visible: s.visible === false } : s))
                              )
                            }
                            className="p-1 text-slate-400 hover:text-white cursor-pointer"
                          >
                            {sec.visible === false ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicateSection(sec.id)}
                            className="p-1 text-slate-400 hover:text-white cursor-pointer"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSection(sec.id)}
                            className="p-1 text-slate-400 hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="space-y-1 pl-3 border-l border-slate-800">
                        {sec.widgets.map(w => (
                          <div key={w.id} className="flex items-center justify-between gap-2 text-[11px]">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedSectionId(sec.id);
                                setSelectedWidgetId(w.id);
                                setActiveTab('extra');
                                setExtraSubTab('inspect');
                              }}
                              className={`truncate text-left cursor-pointer ${
                                selectedWidgetId === w.id ? 'text-pink-400 font-bold' : 'text-slate-300'
                              }`}
                            >
                              [{w.type}] {w.text?.slice(0, 26) || w.imageAlt || w.id}
                            </button>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleMoveWidget(sec.id, w.id, 'up')}
                                className="p-0.5 text-slate-400 hover:text-white cursor-pointer"
                              >
                                <ArrowUp className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMoveWidget(sec.id, w.id, 'down')}
                                className="p-0.5 text-slate-400 hover:text-white cursor-pointer"
                              >
                                <ArrowDown className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
              </div>
            )}

            {activeTab === 'global' && (
              <div className="space-y-4">
                <div className="rounded-xl border border-amber-400/40 bg-gradient-to-br from-rose-950/70 via-slate-900 to-amber-950/40 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                      /public Signature Studio
                    </span>
                    <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
                      1-Click
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Load the exact Sahithyolsav /public layout: Halftone Hero, Concentric Halo Rings, Swinging Artwork, 3-Track Scroll Ribbon &amp; Editorial Exposition.
                  </p>
                  <button
                    type="button"
                    onClick={handleApplyPublicSignaturePreset}
                    className="w-full rounded-lg bg-amber-400 hover:bg-amber-300 px-3 py-2 text-xs font-extrabold text-slate-950 transition cursor-pointer"
                  >
                    Load /public Signature Layout
                  </button>
                </div>

                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Theme Presets
                  </p>
                  <div className="space-y-1.5">
                    {CANVA_THEME_TEMPLATES.map(tpl => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => commitChange(prev => ({ ...prev, ...tpl.patch }))}
                        className="w-full flex items-center justify-between rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 hover:border-pink-500 cursor-pointer"
                      >
                        <span className="font-semibold">{tpl.name}</span>
                        <span className="flex gap-1">
                          <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: tpl.patch.primaryColor }} />
                          <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: tpl.patch.secondaryColor }} />
                          <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: tpl.patch.accentColor }} />
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Color Palette
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        ['primaryColor', 'Primary'],
                        ['secondaryColor', 'Secondary'],
                        ['accentColor', 'Accent'],
                        ['surfaceColor', 'Background Surface'],
                      ] as const
                    ).map(([field, label]) => (
                      <label key={field} className="block space-y-1">
                        <span className="text-[11px] text-slate-400">{label}</span>
                        <input
                          type="color"
                          value={isValidHexColor(themeState[field]) ? themeState[field] : '#86152C'}
                          onChange={e => {
                            const val = e.target.value;
                            commitChange(prev => ({
                              ...prev,
                              [field]: val,
                              ...(field === 'primaryColor'
                                ? { surfaceColor: deriveSurfaceFromPrimary(val) }
                                : {}),
                            }));
                          }}
                          className="h-8 w-full rounded border border-slate-700 bg-slate-950 cursor-pointer"
                        />
                      </label>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {CURATED_COLOR_PRESETS.map(p => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          commitChange(prev => ({
                            ...prev,
                            primaryColor: p.primaryColor,
                            secondaryColor: p.secondaryColor,
                            accentColor: p.accentColor,
                            surfaceColor: p.surfaceColor,
                          }))
                        }
                        className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[10px] text-slate-300 hover:border-white/40 cursor-pointer"
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                    Global Font Family &amp; Typography
                  </p>
                  {renderHeaderFooterBrandCard()}

                  <div className="rounded-lg border border-amber-400/35 bg-amber-500/10 p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-amber-300">
                        Global Public Site Font Family
                      </span>
                      <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-200">
                        All Pages
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-300 leading-relaxed">
                      Applies across Home, Directory, Championship, Gallery, Scorecard, Headings, Body, and Buttons.
                    </p>
                    <FestivalFontPicker
                      variant="dark"
                      testId="global-font-picker"
                      label=""
                      previewLabel="Global Font Preview"
                      value={themeState.fontFamily || themeState.bodyFont || 'Sora'}
                      previewName={`${themeState.festivalName || 'Festival'} — Results & Showcase`}
                      onChange={font =>
                        commitChange(prev => ({
                          ...prev,
                          fontFamily: font,
                          bodyFont: font,
                          headingFont: font,
                        }))
                      }
                    />
                    <button
                      type="button"
                      onClick={() =>
                        commitChange(prev => {
                          const globalFont = prev.fontFamily || prev.bodyFont || DEFAULT_FESTIVAL_NAME_FONT;
                          return {
                            ...prev,
                            festivalNameFont: globalFont,
                            headingFont: globalFont,
                            bodyFont: globalFont,
                            fontFamily: globalFont,
                            ...(prev.themeExposition
                              ? {
                                  themeExposition: {
                                    ...prev.themeExposition,
                                    headingFont: '',
                                    bodyFont: '',
                                  },
                                }
                              : {}),
                          };
                        })
                      }
                      className="w-full rounded border border-amber-400/40 bg-slate-900 hover:bg-slate-800 px-2 py-1 text-[10px] font-bold text-amber-300 cursor-pointer"
                    >
                      Apply Global Font to Festival Title &amp; Section 2 Too
                    </button>
                  </div>

                  <FestivalFontPicker
                    variant="dark"
                    testId="festival-font-picker"
                    label="Festival Name / Hero Title Font"
                    previewLabel="Title Preview"
                    value={themeState.festivalNameFont || DEFAULT_FESTIVAL_NAME_FONT}
                    previewName={themeState.festivalName || 'Festival'}
                    onChange={font => commitChange(prev => ({ ...prev, festivalNameFont: font }))}
                  />
                  <FestivalFontPicker
                    variant="dark"
                    testId="heading-font-picker"
                    label="Global Headings Font"
                    previewLabel="Heading Preview"
                    value={themeState.headingFont || DEFAULT_FESTIVAL_NAME_FONT}
                    previewName={themeState.themeExposition?.heading || 'Official Showcase'}
                    onChange={font => commitChange(prev => ({ ...prev, headingFont: font }))}
                  />
                  <FestivalFontPicker
                    variant="dark"
                    testId="body-font-picker"
                    label="Global Body & UI Font"
                    previewLabel="Body Preview"
                    value={themeState.bodyFont || 'Sora'}
                    previewName={themeState.heroBannerText || 'Welcome to the Official Portal'}
                    onChange={font => commitChange(prev => ({ ...prev, bodyFont: font, fontFamily: font }))}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-400">Container Mode</span>
                    <select
                      value={themeState.containerMode || 'full-bleed'}
                      onChange={e =>
                        commitChange(prev => ({
                          ...prev,
                          containerMode: e.target.value as PublicThemeSettings['containerMode'],
                        }))
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
                    >
                      <option value="full-bleed">Full Width</option>
                      <option value="boxed">Boxed</option>
                      <option value="floating">Floating</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-400">Hero Alignment</span>
                    <select
                      value={themeState.heroLayout || 'split'}
                      onChange={e =>
                        commitChange(prev => ({
                          ...prev,
                          heroLayout: e.target.value as PublicThemeSettings['heroLayout'],
                        }))
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
                    >
                      <option value="split">Split Stage</option>
                      <option value="centered">Centered</option>
                      <option value="compact">Compact</option>
                    </select>
                  </label>
                </div>

                <div className="space-y-2 border-t border-slate-800 pt-3">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Default Public Language
                    </span>
                    <select
                      value={themeState.defaultLocale || 'en'}
                      onChange={e => {
                        const nextLoc = e.target.value as FestivalLocale;
                        setCanvasLocale(nextLoc);
                        commitChange(prev => ({
                          ...prev,
                          defaultLocale: nextLoc,
                          enabledLocales: Array.from(new Set([nextLoc, ...(prev.enabledLocales || ['en'])])),
                        }));
                      }}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
                    >
                      {SUPPORTED_FESTIVAL_LOCALES.map(loc => (
                        <option key={loc} value={loc}>
                          {FESTIVAL_LOCALE_META[loc].label} ({FESTIVAL_LOCALE_META[loc].nativeLabel})
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Location / Venue
                    </span>
                    <input
                      type="text"
                      maxLength={150}
                      value={themeState.location || ''}
                      onChange={e => commitChange(prev => ({ ...prev, location: e.target.value }))}
                      placeholder="e.g. Vavoor, Malappuram, Kerala"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                    />
                  </label>
                </div>

                {/* Hero Showcase & Section 2 Content are dedicated tabs: 1. Hero and 2. Content */}
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 flex items-center justify-between gap-2 text-[11px] text-slate-300">
                  <span>Edit Hero BG &amp; Text in <strong>1. Hero</strong> or Section 2 in <strong>2. Content</strong>.</span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('hero')}
                    className="shrink-0 rounded bg-slate-800 hover:bg-slate-700 px-2 py-1 text-[10px] font-bold text-amber-300 cursor-pointer"
                  >
                    Go to Hero
                  </button>
                </div>

                <div className="space-y-2.5 border-t border-slate-800 pt-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                      Footer Social Links (ON/OFF &amp; URL)
                    </p>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Enable or turn off Instagram, YouTube, Facebook &amp; X and set your custom link for each icon.
                  </p>
                  <div className="space-y-2">
                    {SOCIAL_PLATFORM_META.map(meta => {
                      const isLegacy = Boolean(festival?.isLegacyRoot);
                      const entry = themeState.socialLinks?.[meta.id];
                      const isEnabled =
                        entry?.enabled !== undefined
                          ? Boolean(entry.enabled)
                          : isLegacy && Boolean(meta.legacyDefaultUrl);
                      const currentUrl =
                        entry?.url !== undefined
                          ? entry.url
                          : isLegacy
                            ? meta.legacyDefaultUrl || ''
                            : '';

                      return (
                        <div
                          key={meta.id}
                          className={`rounded-lg border border-slate-800 bg-slate-950/70 p-2 space-y-1.5 transition ${
                            isEnabled ? '' : 'opacity-65'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <label className="inline-flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={isEnabled}
                                onChange={e =>
                                  updateSocialLink(meta.id, {
                                    enabled: e.target.checked,
                                    ...(entry?.url === undefined && isLegacy && meta.legacyDefaultUrl
                                      ? { url: meta.legacyDefaultUrl }
                                      : {}),
                                  })
                                }
                                className="h-3.5 w-3.5 accent-amber-400 cursor-pointer"
                              />
                              <SocialPlatformIcon platform={meta.id} className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                              <span className="text-[11px] font-bold text-slate-200">{meta.label}</span>
                            </label>
                            <div className="flex items-center gap-2">
                              {currentUrl && (
                                <button
                                  type="button"
                                  onClick={() => updateSocialLink(meta.id, { url: '', enabled: false })}
                                  className="text-[10px] text-rose-400 hover:underline cursor-pointer"
                                >
                                  Clear
                                </button>
                              )}
                              <span
                                className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                                  isEnabled
                                    ? 'bg-emerald-500/15 text-emerald-300'
                                    : 'bg-slate-800 text-slate-400'
                                }`}
                              >
                                {isEnabled ? 'ON' : 'OFF'}
                              </span>
                            </div>
                          </div>

                          <input
                            type="url"
                            value={currentUrl}
                            onChange={e => {
                              const nextUrl = e.target.value;
                              updateSocialLink(meta.id, {
                                url: nextUrl,
                                enabled:
                                  entry?.enabled !== undefined
                                    ? entry.enabled
                                    : Boolean(nextUrl.trim()),
                              });
                            }}
                            placeholder={meta.placeholder}
                            className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-white placeholder:text-slate-500"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5 border-t border-slate-800 pt-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Visible Dynamic Sections
                  </p>
                  {PUBLIC_SECTION_KEYS.map(key => (
                    <label key={key} className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
                      <span>{PUBLIC_SECTION_LABELS[key].title}</span>
                      <input
                        type="checkbox"
                        checked={publicSections[key]}
                        onChange={e =>
                          commitChange(prev => ({
                            ...prev,
                            publicSections: {
                              ...(prev.publicSections || {}),
                              [key]: e.target.checked,
                            },
                            ...(key === 'championship'
                              ? { showHouseChampionshipLeaderboard: e.target.checked }
                              : {}),
                          }))
                        }
                        className="h-4 w-4 accent-pink-500"
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Right/Center Elementor Interactive Live Stage */}
        <main
          className="flex-1 overflow-auto bg-[#070B14] p-4 sm:p-6 flex flex-col items-center"
          onClick={() => {
            setSelectedSectionId(null);
            setSelectedWidgetId(null);
          }}
          style={{
            backgroundImage: 'radial-gradient(rgba(148, 163, 184, 0.15) 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}
        >
          <div
            dir={dir}
            lang={canvasLocale}
            style={{
              ...cssVars,
              width: device === 'mobile' ? '375px' : device === 'tablet' ? '768px' : '100%',
              maxWidth: '1120px',
              backgroundColor: themeState.surfaceColor || '#1B090B',
              '--festival-name-font': festivalNameFontFamily(
                themeState.festivalNameFont || DEFAULT_FESTIVAL_NAME_FONT
              ),
              '--fest-heading-font': resolveGoogleFontFamily(
                themeState.headingFont || themeState.festivalNameFont,
                festivalNameFontFamily(themeState.festivalNameFont || DEFAULT_FESTIVAL_NAME_FONT)
              ),
              '--fest-body-font': resolveGoogleFontFamily(themeState.bodyFont || themeState.fontFamily, '"Sora", sans-serif'),
              fontFamily: resolveGoogleFontFamily(themeState.bodyFont || themeState.fontFamily, '"Sora", sans-serif'),
            } as React.CSSProperties}
            className="public-experience rounded-2xl border border-slate-700/80 shadow-2xl overflow-hidden text-white"
          >
            {/* Header Bar Preview */}
            <div className="border-b border-white/15 bg-black/40 px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
              {headerBrandWordmarkUrl ? (
                <img
                  src={headerBrandWordmarkUrl}
                  alt={localized.festivalName || 'Festival'}
                  style={{ height: `${brandWordmarkHeight}px` }}
                  className="w-auto max-w-[240px] object-contain object-left"
                />
              ) : (
                <span className="font-brand festival-name text-base sm:text-lg font-extrabold uppercase tracking-wider truncate">
                  {localized.festivalName || 'Festival'}
                </span>
              )}
              <div className="flex items-center gap-2 text-[11px] shrink-0">
                <span className="hidden sm:inline rounded border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] uppercase text-slate-300">
                  {device}
                </span>
                <span
                  className="rounded px-2.5 py-1 font-bold text-[#1A080B]"
                  style={{ backgroundColor: themeState.accentColor }}
                >
                  {t.navHome}
                </span>
              </div>
            </div>

            {/* ABOVE-HERO PLACEMENT (Only shown when extra above-hero sections exist) */}
            {sections.some(s => s.placement === 'above-hero') && (
              <ElementorSectionRenderer
                sections={sections}
                placement="above-hero"
                locale={canvasLocale}
                animationEpoch={animationEpoch}
                previewDevice={device}
                isEditMode
                selectedSectionId={selectedSectionId}
                selectedWidgetId={selectedWidgetId}
                onSelectSection={id => {
                  setSelectedSectionId(id);
                  setSelectedWidgetId(null);
                  setActiveTab('extra');
                  setExtraSubTab('inspect');
                }}
                onSelectWidget={(sId, wId) => {
                  setSelectedSectionId(sId);
                  setSelectedWidgetId(wId);
                  setActiveTab('extra');
                  setExtraSubTab('inspect');
                }}
                onMoveSection={handleMoveSection}
                onDuplicateSection={handleDuplicateSection}
                onDeleteSection={handleDeleteSection}
                onQuickAddWidget={(sId, wType) => handleAddWidget(wType, sId)}
              />
            )}

            {/* SECTION 1: HERO STAGE */}
            {publicSections.hero && (() => {
              const backdrop = themeState.heroBackdropStyle || (festival?.isLegacyRoot ? 'halftone' : 'gradient');
              const isHalftone = backdrop === 'halftone';
              const isCustomBg = backdrop === 'custom-image' && Boolean(themeState.heroBackgroundImageUrl);
              const showHalo = themeState.heroShowHalo ?? Boolean(festival?.isLegacyRoot);
              const previewDates = formatPublicFestivalDates(
                localized.festivalStartDate,
                localized.festivalEndDate
              );
              const previewArtworkUrl = themeState.heroArtworkUrl || (festival?.isLegacyRoot ? '/images/lamp.png' : '');
              const isMobilePreview = device === 'mobile';
              const isTabletPreview = device === 'tablet';
              const isDesktopPreview = device === 'desktop';
              const activeResp = themeState.responsive?.[device];
              const heroTitlePx = activeResp?.heroTitleSizePx || (isMobilePreview ? 30 : isTabletPreview ? 42 : 48);
              const heroBodyPx = activeResp?.heroBodySizePx || (isMobilePreview ? 14 : isTabletPreview ? 15 : 16);
              const heroAlign = activeResp?.heroTextAlign || (themeState.heroLayout === 'centered' ? 'center' : 'left');
              const showRibbonOnDevice = Boolean(themeState.heroRibbonEnabled) && !activeResp?.hideHeroRibbon;
              const padY =
                activeResp?.heroPadding === 'compact'
                  ? showRibbonOnDevice ? 'pt-7 pb-16' : 'py-7'
                  : activeResp?.heroPadding === 'spacious'
                    ? showRibbonOnDevice ? 'pt-14 pb-28' : 'py-16'
                    : showRibbonOnDevice ? 'pt-10 pb-22' : 'py-12';

              return (
              <section
                ref={heroSectionRef}
                onClick={e => {
                  e.stopPropagation();
                  setSelectedSectionId(null);
                  setSelectedWidgetId(null);
                  setActiveTab('hero');
                }}
                className={`group relative z-20 overflow-x-clip overflow-y-visible border-b border-white/10 cursor-pointer transition ${
                  isHalftone ? 'inspirath-halftone-hero' : 'client-hero-bg'
                } ${isMobilePreview ? 'px-4' : 'px-6 sm:px-8'} ${padY} ${
                  activeTab === 'hero' ? 'ring-2 ring-inset ring-amber-400/90' : 'hover:ring-2 hover:ring-inset hover:ring-white/30'
                }`}
                style={
                  isCustomBg
                    ? {
                        backgroundColor: themeState.primaryColor || '#1B090B',
                        backgroundImage: `url("${themeState.heroBackgroundImageUrl}")`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                        backgroundRepeat: 'no-repeat',
                      }
                    : undefined
                }
              >
                <span className="absolute top-2.5 left-3 z-30 rounded-md bg-slate-950/80 border border-amber-400/50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  Section 1 · Hero ({device})
                </span>
                <div
                  className={`grid gap-6 items-center relative z-10 pt-4 ${
                    isDesktopPreview && themeState.heroLayout !== 'centered' ? 'grid-cols-12' : 'grid-cols-1'
                  }`}
                >
                  <div
                    className={`min-w-0 space-y-3.5 flex flex-col ${
                      isDesktopPreview && themeState.heroLayout !== 'centered' ? 'col-span-6' : 'col-span-1'
                    } ${heroAlign === 'center' ? 'items-center text-center' : 'items-start text-left'}`}
                  >
                    {themeState.showHeroBadge !== false && (
                      <span
                        className="inline-flex items-center gap-2 max-w-full rounded border px-3 py-1 text-xs font-semibold"
                        style={{
                          backgroundColor: 'rgba(var(--fest-primary-rgb, 74, 10, 28), 0.92)',
                          borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.55)',
                        }}
                      >
                        <span
                          className="h-2 w-2 rounded-full animate-pulse shrink-0"
                          style={{ backgroundColor: themeState.accentColor }}
                        />
                        <span className="break-words [overflow-wrap:anywhere]">{localized.institutionName || 'Host Campus'}</span>
                      </span>
                    )}
                    {themeState.heroTitleImageUrl ? (
                      <img
                        src={themeState.heroTitleImageUrl}
                        alt={localized.festivalName || 'Festival Title Artwork'}
                        className="w-full h-auto max-h-40 object-contain object-left select-none"
                      />
                    ) : (
                      <h1
                        className="font-brand festival-name font-extrabold uppercase leading-tight max-w-full break-words [overflow-wrap:anywhere]"
                        style={{ fontSize: `${heroTitlePx}px` }}
                      >
                        {localized.festivalName || 'Festival Title'}
                      </h1>
                    )}
                    {localized.tagline && (
                      <p
                        className="text-sm sm:text-base font-bold max-w-full break-words [overflow-wrap:anywhere]"
                        style={{ color: themeState.accentColor }}
                      >
                        {localized.tagline}
                      </p>
                    )}
                    {localized.heroBannerText && (
                      <p
                        className="text-white/85 leading-relaxed max-w-full whitespace-pre-line break-words [overflow-wrap:anywhere]"
                        style={{ fontSize: `${heroBodyPx}px` }}
                      >
                        {localized.heroBannerText}
                      </p>
                    )}

                    {/* Dates & Location Preview Badges matching /public */}
                    <div className={`grid gap-2.5 pt-1 w-full ${isMobilePreview ? 'grid-cols-1' : 'grid-cols-2'}`}>
                      <div
                        className="flex items-center gap-2.5 rounded-xl bg-[#1A080B]/75 border px-3 py-2 text-[11px] font-bold min-w-0"
                        style={{ borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.35)' }}
                      >
                        <span className="shrink-0">📅</span>
                        <span className="truncate">{previewDates}</span>
                      </div>
                      <div
                        className="flex items-center gap-2.5 rounded-xl bg-[#1A080B]/75 border px-3 py-2 text-[11px] font-bold min-w-0"
                        style={{ borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.35)' }}
                      >
                        <span className="shrink-0">📍</span>
                        <span className="truncate">{localized.location || localized.institutionName || t.venuePending}</span>
                      </div>
                    </div>

                    <div className={`flex flex-wrap gap-2.5 pt-1 ${heroAlign === 'center' ? 'justify-center' : ''}`}>
                      <span
                        className="rounded px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-[#1A080B]"
                        style={{ backgroundColor: themeState.accentColor }}
                      >
                        {themeState.heroPrimaryCtaLabel?.trim() || t.exploreResults}
                      </span>
                      <span
                        className="rounded px-4 py-2 text-xs font-extrabold uppercase tracking-wider border-2 text-white bg-black/30"
                        style={{ borderColor: themeState.accentColor }}
                      >
                        {themeState.heroSecondaryCtaLabel?.trim() || t.teamChampionship}
                      </span>
                    </div>
                  </div>

                  {/* Hero Right Visual Stage */}
                  {!activeResp?.hideHeroArtwork && (
                  <div className={`${isDesktopPreview && themeState.heroLayout !== 'centered' ? 'col-span-6' : 'col-span-1'} relative space-y-3 py-2 min-w-0`}>
                    {showHalo && (
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <div className="h-56 w-56 sm:h-72 sm:w-72 rounded-full border border-[#FDBF0F]/35 opacity-60 animated-halo" />
                        <div className="absolute h-72 w-72 sm:h-80 sm:w-80 rounded-full border border-[#FDBF0F]/15 opacity-40" />
                      </div>
                    )}
                    <div className="relative z-10">
                      {hasHeroRight ? (
                        <ElementorSectionRenderer
                          sections={sections}
                          placement="hero-right"
                          locale={canvasLocale}
                          animationEpoch={animationEpoch}
                          previewDevice={device}
                          isEditMode
                          selectedSectionId={selectedSectionId}
                          selectedWidgetId={selectedWidgetId}
                          onSelectSection={id => {
                            setSelectedSectionId(id);
                            setSelectedWidgetId(null);
                            setActiveTab('extra');
                            setExtraSubTab('inspect');
                          }}
                          onSelectWidget={(sId, wId) => {
                            setSelectedSectionId(sId);
                            setSelectedWidgetId(wId);
                            setActiveTab('extra');
                            setExtraSubTab('inspect');
                          }}
                          onMoveSection={handleMoveSection}
                          onDuplicateSection={handleDuplicateSection}
                          onDeleteSection={handleDeleteSection}
                          onQuickAddWidget={(sId, wType) => handleAddWidget(wType, sId)}
                        />
                      ) : previewArtworkUrl ? (
                        <div className="flex flex-col items-center justify-center">
                          <img
                            key={`hero-art-preview-${animationEpoch}`}
                            src={previewArtworkUrl}
                            alt={localized.festivalName || 'Hero Artwork'}
                            className="w-full max-w-xs sm:max-w-sm h-auto max-h-72 object-contain select-none drop-shadow-2xl"
                            style={buildWidgetAnimationStyle(
                              themeState.heroArtworkAnimation || {
                                preset: festival?.isLegacyRoot ? 'swing-pendulum' : 'float-slow',
                                durationMs: 3800,
                                delayMs: 0,
                                iteration: 'infinite',
                              }
                            )}
                          />
                        </div>
                      ) : (
                        <div className="rounded-2xl border-2 border-dashed border-white/25 bg-black/30 backdrop-blur-sm p-6 text-center space-y-3">
                          <p className="text-xs font-semibold text-white/80">
                            Hero Right Visual Stage — Upload an image &amp; set animation in Section 1 · Hero
                          </p>
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              setActiveTab('hero');
                            }}
                            className="rounded-lg bg-pink-600 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                          >
                            Upload Hero Image &amp; Set Animation
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                  )}
                </div>

                {showRibbonOnDevice && (
                  <DynamicHeroRibbon
                    text={themeState.heroRibbonText || localized.festivalName || 'FESTIVAL SHOWCASE'}
                    tracks={themeState.heroRibbonTracks}
                    scalePercent={themeState.heroRibbonScalePercent}
                  />
                )}
              </section>
              );
            })()}

            {/* SECTION 2: BELOW-HERO CONTENT PREVIEW */}
            <div ref={contentSectionRef}>
            {(() => {
              const isMobilePreview = device === 'mobile';
              const isTabletPreview = device === 'tablet';
              const activeResp = themeState.responsive?.[device];
              const hasVisibleRibbon = [0, 1, 2].some(
                i => themeState.heroRibbonTracks?.[i]?.enabled !== false
              );
              const showRibbonOffset =
                Boolean(themeState.heroRibbonEnabled) && hasVisibleRibbon && !activeResp?.hideHeroRibbon;
              const sec2HeadPx = activeResp?.section2HeadingSizePx || (isMobilePreview ? 22 : isTabletPreview ? 28 : 32);
              const sec2BodyPx = activeResp?.section2BodySizePx || (isMobilePreview ? 15 : isTabletPreview ? 16 : 17);
              const sec2Align = activeResp?.section2TextAlign || themeState.themeExposition?.textAlign || 'center';
              const sec2MaxW =
                themeState.themeExposition?.containerWidth === 'narrow'
                  ? 'max-w-2xl'
                  : themeState.themeExposition?.containerWidth === 'wide'
                    ? 'max-w-6xl'
                    : 'max-w-4xl';

              return publicSections.hero && (themeState.themeExposition?.enabled || festival?.isLegacyRoot) ? (
              <section
                onClick={e => {
                  e.stopPropagation();
                  setSelectedSectionId(null);
                  setSelectedWidgetId(null);
                  setActiveTab('content');
                }}
                className={`relative overflow-x-clip border-b border-black/15 cursor-pointer transition ${
                  isMobilePreview ? 'px-4 pb-10' : 'px-6 pb-12'
                } ${showRibbonOffset ? 'pt-20' : 'pt-12'} ${
                  activeTab === 'content' ? 'ring-2 ring-inset ring-pink-600' : 'hover:ring-2 hover:ring-inset hover:ring-black/30'
                }`}
                style={{
                  backgroundColor: themeState.themeExposition?.backgroundColor || themeState.accentColor || '#FDBF0F',
                  color: themeState.themeExposition?.textColor || '#1A080B',
                }}
              >
                <div
                  className={`${sec2MaxW} mx-auto flex flex-col min-w-0 ${
                    sec2Align === 'left'
                      ? 'items-start text-left'
                      : sec2Align === 'right'
                        ? 'items-end text-right'
                        : 'items-center text-center'
                  }`}
                >
                  <span className="inline-block rounded bg-black/80 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300 mb-3">
                    Section 2 · Below-Hero Content ({device})
                  </span>
                  <div className="max-w-full">
                    <span className="inline-block rounded border border-current/25 bg-black/5 px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.18em] break-words [overflow-wrap:anywhere]">
                      {themeState.themeExposition?.eyebrow || 'The Idea Behind the Theme'}
                    </span>
                  </div>
                  <h2
                    className="mt-3 font-cinematic-editorial font-extrabold uppercase tracking-[0.08em] max-w-full break-words [overflow-wrap:anywhere]"
                    style={{
                      fontSize: `${sec2HeadPx}px`,
                      ...(themeState.themeExposition?.headingFont
                        ? {
                            fontFamily: resolveGoogleFontFamily(
                              themeState.themeExposition.headingFont,
                              'var(--fest-heading-font)'
                            ),
                          }
                        : {}),
                    }}
                  >
                    {themeState.themeExposition?.heading || localized.festivalName}
                  </h2>
                  <div className="my-3 h-1 w-12 rounded-full bg-current opacity-30" />
                  <p
                    className="max-w-3xl font-editorial font-medium opacity-90 leading-relaxed whitespace-pre-line break-words [overflow-wrap:anywhere]"
                    style={{
                      fontSize: `${sec2BodyPx}px`,
                      ...(themeState.themeExposition?.bodyFont
                        ? {
                            fontFamily: resolveGoogleFontFamily(
                              themeState.themeExposition.bodyFont,
                              'var(--fest-body-font)'
                            ),
                          }
                        : {}),
                    }}
                  >
                    {themeState.themeExposition?.body || localized.heroBannerText || 'Editorial content below Hero section'}
                  </p>

                  {Array.isArray(themeState.themeExposition?.blocks) && themeState.themeExposition.blocks.length > 0 && (
                    <div
                      className={`mt-6 w-full grid gap-3 ${
                        !isMobilePreview && themeState.themeExposition.blocks.length >= 2 ? 'grid-cols-2' : 'grid-cols-1'
                      }`}
                    >
                      {themeState.themeExposition.blocks.map(blk => (
                        <div
                          key={blk.id}
                          className={`min-w-0 rounded-xl border border-black/15 p-4 shadow-sm overflow-hidden ${
                            blk.align === 'left'
                              ? 'text-left'
                              : blk.align === 'right'
                                ? 'text-right'
                                : 'text-center'
                          }`}
                          style={{
                            backgroundColor: blk.backgroundColor || 'rgba(255,255,255,0.28)',
                            color: blk.textColor || themeState.themeExposition?.textColor || '#1A080B',
                          }}
                        >
                          {blk.heading && (
                            <h3 className="font-cinematic-editorial text-sm sm:text-base font-extrabold uppercase tracking-wide mb-1.5 break-words [overflow-wrap:anywhere]">
                              {blk.heading}
                            </h3>
                          )}
                          {blk.body && (
                            <p className="font-editorial text-xs sm:text-sm leading-relaxed opacity-90 whitespace-pre-line break-words [overflow-wrap:anywhere]">
                              {blk.body}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
              ) : (
              <div
                onClick={e => {
                  e.stopPropagation();
                  setActiveTab('content');
                }}
                className={`border-b border-white/10 bg-slate-900/70 px-6 text-center cursor-pointer hover:bg-slate-900 transition ${
                  showRibbonOffset ? 'pt-20 pb-8' : 'py-8'
                }`}
              >
                <p className="text-xs font-bold text-amber-300">
                  Section 2 · Below-Hero Content (Currently Hidden — Click to Enable &amp; Edit)
                </p>
              </div>
              );
            })()}
            </div>

            {/* OPTIONAL EXTRA SECTIONS (AFTER-HERO & BEFORE-FOOTER) */}
            {(sections.some(s => s.placement === 'after-hero') || sections.some(s => s.placement === 'before-footer')) && (
              <div className="py-4 space-y-4">
                {sections.some(s => s.placement === 'after-hero') && (
                  <ElementorSectionRenderer
                    sections={sections}
                    placement="after-hero"
                    locale={canvasLocale}
                    animationEpoch={animationEpoch}
                    previewDevice={device}
                    isEditMode
                    selectedSectionId={selectedSectionId}
                    selectedWidgetId={selectedWidgetId}
                    onSelectSection={id => {
                      setSelectedSectionId(id);
                      setSelectedWidgetId(null);
                      setActiveTab('extra');
                      setExtraSubTab('inspect');
                    }}
                    onSelectWidget={(sId, wId) => {
                      setSelectedSectionId(sId);
                      setSelectedWidgetId(wId);
                      setActiveTab('extra');
                      setExtraSubTab('inspect');
                    }}
                    onMoveSection={handleMoveSection}
                    onDuplicateSection={handleDuplicateSection}
                    onDeleteSection={handleDeleteSection}
                    onQuickAddWidget={(sId, wType) => handleAddWidget(wType, sId)}
                  />
                )}
                {sections.some(s => s.placement === 'before-footer') && (
                  <ElementorSectionRenderer
                    sections={sections}
                    placement="before-footer"
                    locale={canvasLocale}
                    animationEpoch={animationEpoch}
                    previewDevice={device}
                    isEditMode
                    selectedSectionId={selectedSectionId}
                    selectedWidgetId={selectedWidgetId}
                    onSelectSection={id => {
                      setSelectedSectionId(id);
                      setSelectedWidgetId(null);
                      setActiveTab('extra');
                      setExtraSubTab('inspect');
                    }}
                    onSelectWidget={(sId, wId) => {
                      setSelectedSectionId(sId);
                      setSelectedWidgetId(wId);
                      setActiveTab('extra');
                      setExtraSubTab('inspect');
                    }}
                    onMoveSection={handleMoveSection}
                    onDuplicateSection={handleDuplicateSection}
                    onDeleteSection={handleDeleteSection}
                    onQuickAddWidget={(sId, wType) => handleAddWidget(wType, sId)}
                  />
                )}
              </div>
            )}

            {/* Optional Add Extra Section Trigger right on Canvas */}
            <div className="px-6 py-5 bg-slate-950/60 border-t border-white/10 text-center">
              <button
                type="button"
                onClick={e => {
                  e.stopPropagation();
                  handleApplyStarterBlock('announcement');
                  setActiveTab('extra');
                  setExtraSubTab('inspect');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-sky-400/50 bg-sky-500/10 hover:bg-sky-500/20 px-4 py-2 text-xs font-bold text-sky-300 cursor-pointer transition"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Optional Extra Section</span>
              </button>
            </div>

            <footer className="px-5 py-4 bg-black/45 border-t border-white/10 text-[11px] text-white/60 flex flex-wrap items-center justify-between gap-3">
              {footerBrandWordmarkUrl ? (
                <img
                  src={footerBrandWordmarkUrl}
                  alt={localized.festivalName || 'Festival'}
                  style={{ height: `${Math.max(22, Math.round(brandWordmarkHeight * 0.85))}px` }}
                  className="w-auto max-w-[200px] object-contain object-left"
                />
              ) : (
                <span className="font-brand festival-name font-bold uppercase tracking-wider text-white/90">
                  {localized.festivalName}
                </span>
              )}
              <div className="flex flex-wrap items-center gap-2">
                {resolveActiveSocialLinks(themeState.socialLinks, Boolean(festival?.isLegacyRoot)).map(item => (
                  <span
                    key={item.id}
                    className="inline-flex items-center gap-1 rounded border border-white/10 bg-white/5 px-2 py-1 text-[10px] text-white/80"
                  >
                    <SocialPlatformIcon platform={item.id} className="w-3 h-3" />
                    <span>{item.label}</span>
                  </span>
                ))}
                <button
                  type="button"
                  onClick={() => setActiveTab('global')}
                  className="text-[10px] text-amber-300 hover:underline cursor-pointer"
                >
                  Edit Social Links
                </button>
              </div>
            </footer>
          </div>
        </main>
      </div>
    </div>
  );
}
