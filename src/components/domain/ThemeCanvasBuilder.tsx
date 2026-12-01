'use client';

import React, { useState } from 'react';
import { useFest } from '@/context/FestContext';
import {
  PUBLIC_SECTION_KEYS,
  SUPPORTED_FESTIVAL_LOCALES,
  isValidHexColor,
} from '@/domain/platformConfig';
import {
  CANVA_THEME_TEMPLATES,
  CURATED_COLOR_PRESETS,
  FESTIVAL_LOCALE_META,
  PUBLIC_I18N,
  PUBLIC_SECTION_LABELS,
  buildThemeCssVariables,
  getLocaleDirection,
  normalizePublicSections,
  resolveEffectiveEnabledLocales,
  resolveLocalizedTheme,
} from '@/domain/publicI18n';
import { DEFAULT_FESTIVAL_NAME_FONT, festivalNameFontFamily } from '@/domain/festivalFonts';
import { FestivalFontPicker } from '@/components/domain/FestivalFontPicker';
import type {
  FestivalLocale,
  LocalizedThemeContent,
  PublicSectionKey,
  PublicThemeSettings,
} from '@/types/fest';
import {
  Box,
  Check,
  Eye,
  Languages,
  LayoutGrid,
  LayoutTemplate,
  Monitor,
  Palette,
  RotateCcw,
  Smartphone,
  Sparkles,
  Tablet,
  Type,
  Undo2,
  X,
} from 'lucide-react';

export interface ThemeCanvasBuilderProps {
  mode?: 'page' | 'modal';
  onClose?: () => void;
}

type ToolRailId = 'templates' | 'container' | 'colors' | 'text' | 'sections' | 'languages';
type PreviewDevice = 'desktop' | 'tablet' | 'mobile';

interface CanvasDraft {
  festivalName: string;
  institutionName: string;
  festivalNameFont: string;
  tagline: string;
  heroBannerText: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  surfaceColor: string;
  backgroundStyle: PublicThemeSettings['backgroundStyle'];
  cardStyle: PublicThemeSettings['cardStyle'];
  containerMode: NonNullable<PublicThemeSettings['containerMode']>;
  heroLayout: NonNullable<PublicThemeSettings['heroLayout']>;
  containerRadius: NonNullable<PublicThemeSettings['containerRadius']>;
  containerBorderStyle: NonNullable<PublicThemeSettings['containerBorderStyle']>;
  showHeroBadge: boolean;
  showHeroStats: boolean;
  publicSections: Record<PublicSectionKey, boolean>;
  defaultLocale: FestivalLocale;
  enabledLocales: FestivalLocale[];
  localizedContent: Partial<Record<FestivalLocale, LocalizedThemeContent>>;
}

function draftFromTheme(theme: PublicThemeSettings): CanvasDraft {
  const enabledLocales = resolveEffectiveEnabledLocales(theme);
  const defaultLocale =
    theme.defaultLocale && enabledLocales.includes(theme.defaultLocale)
      ? theme.defaultLocale
      : enabledLocales[0] || 'en';

  return {
    festivalName: theme.festivalName || '',
    institutionName: theme.institutionName || '',
    festivalNameFont: theme.festivalNameFont || DEFAULT_FESTIVAL_NAME_FONT,
    tagline: theme.tagline || '',
    heroBannerText: theme.heroBannerText || '',
    primaryColor: isValidHexColor(theme.primaryColor) ? theme.primaryColor : '#86152C',
    secondaryColor: isValidHexColor(theme.secondaryColor) ? theme.secondaryColor : '#BA1912',
    accentColor: isValidHexColor(theme.accentColor) ? theme.accentColor : '#FDBF0F',
    surfaceColor: isValidHexColor(theme.surfaceColor) ? theme.surfaceColor : '#1B090B',
    backgroundStyle: theme.backgroundStyle || 'clean-white',
    cardStyle: theme.cardStyle || 'elevated',
    containerMode: theme.containerMode || 'full-bleed',
    heroLayout: theme.heroLayout || 'split',
    containerRadius: theme.containerRadius || 'rounded',
    containerBorderStyle: theme.containerBorderStyle || 'accent',
    showHeroBadge: theme.showHeroBadge !== false,
    showHeroStats: theme.showHeroStats !== false,
    publicSections: normalizePublicSections(theme),
    defaultLocale,
    enabledLocales,
    localizedContent: { ...(theme.localizedContent || {}) },
  };
}

export function ThemeCanvasBuilder({ mode = 'page', onClose }: ThemeCanvasBuilderProps) {
  const {
    theme,
    updateTheme,
    setThemePreviewOverride,
    teams,
    results,
    competitions,
    activeLocale,
  } = useFest();

  const [activeTool, setActiveTool] = useState<ToolRailId>('container');
  const [selectedCanvasBlock, setSelectedCanvasBlock] = useState<string>('hero');
  const [previewDevice, setPreviewDevice] = useState<PreviewDevice>('desktop');
  const [canvasLocale, setCanvasLocale] = useState<FestivalLocale>(activeLocale);
  const [draft, setDraft] = useState<CanvasDraft>(() => draftFromTheme(theme));
  const [history, setHistory] = useState<CanvasDraft[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  const pushDraft = (updater: (prev: CanvasDraft) => CanvasDraft) => {
    setError('');
    setSavedNotice('');
    setDraft(prev => {
      const next = updater(prev);
      setHistory(h => [...h.slice(-14), prev]);
      setThemePreviewOverride({
        ...next,
        showHouseChampionshipLeaderboard: next.publicSections.championship,
      });
      return next;
    });
  };

  const handleUndo = () => {
    setHistory(prevHistory => {
      if (prevHistory.length === 0) return prevHistory;
      const previous = prevHistory[prevHistory.length - 1];
      setDraft(previous);
      setThemePreviewOverride({
        ...previous,
        showHouseChampionshipLeaderboard: previous.publicSections.championship,
      });
      return prevHistory.slice(0, -1);
    });
  };

  const handleReset = () => {
    const fresh = draftFromTheme(theme);
    setDraft(fresh);
    setHistory([]);
    setThemePreviewOverride(null);
    setError('');
    setSavedNotice('Draft reset to currently published theme.');
  };

  const handleCloseStudio = () => {
    if (saving) return;
    setThemePreviewOverride(null);
    onClose?.();
  };

  const handlePublish = async () => {
    if (saving) return;
    if (
      !isValidHexColor(draft.primaryColor) ||
      !isValidHexColor(draft.secondaryColor) ||
      !isValidHexColor(draft.accentColor) ||
      (draft.surfaceColor && !isValidHexColor(draft.surfaceColor))
    ) {
      setError('All colors must be valid 6-digit hex values (e.g. #86152C).');
      return;
    }

    setSaving(true);
    setError('');
    setSavedNotice('');
    try {
      await updateTheme({
        festivalName: draft.festivalName.trim() || theme.festivalName,
        institutionName: draft.institutionName.trim() || theme.institutionName,
        festivalNameFont: draft.festivalNameFont,
        tagline: draft.tagline.trim(),
        heroBannerText: draft.heroBannerText.trim(),
        primaryColor: draft.primaryColor.trim(),
        secondaryColor: draft.secondaryColor.trim(),
        accentColor: draft.accentColor.trim(),
        surfaceColor: draft.surfaceColor.trim(),
        backgroundStyle: draft.backgroundStyle,
        cardStyle: draft.cardStyle,
        containerMode: draft.containerMode,
        heroLayout: draft.heroLayout,
        containerRadius: draft.containerRadius,
        containerBorderStyle: draft.containerBorderStyle,
        showHeroBadge: draft.showHeroBadge,
        showHeroStats: draft.showHeroStats,
        publicSections: draft.publicSections,
        showHouseChampionshipLeaderboard: draft.publicSections.championship,
        defaultLocale: draft.defaultLocale,
        enabledLocales: draft.enabledLocales,
        localizedContent: draft.localizedContent,
      });
      setSavedNotice('Theme design published live across public portals.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not publish theme changes.');
    } finally {
      setSaving(false);
    }
  };

  const previewThemeObj: PublicThemeSettings = {
    ...theme,
    ...draft,
    showHouseChampionshipLeaderboard: draft.publicSections.championship,
  };
  const localizedPreview = resolveLocalizedTheme(previewThemeObj, canvasLocale);
  const canvasVars = buildThemeCssVariables(previewThemeObj);
  const canvasDir = getLocaleDirection(canvasLocale);
  const t = PUBLIC_I18N[canvasLocale];
  const publishedCount = results.filter(r => r.resultStatus === 'PUBLISHED').length;

  const railTools: Array<{ id: ToolRailId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'templates', label: 'Templates', icon: LayoutTemplate },
    { id: 'container', label: 'Container', icon: Box },
    { id: 'colors', label: 'Colors', icon: Palette },
    { id: 'text', label: 'Text', icon: Type },
    { id: 'sections', label: 'Sections', icon: LayoutGrid },
    { id: 'languages', label: 'Languages', icon: Languages },
  ];

  const updateLocalizedField = (
    loc: FestivalLocale,
    field: keyof LocalizedThemeContent,
    value: string
  ) => {
    pushDraft(prev => ({
      ...prev,
      localizedContent: {
        ...prev.localizedContent,
        [loc]: {
          ...(prev.localizedContent[loc] || {}),
          [field]: value,
        },
      },
    }));
  };

  const toggleLocaleEnabled = (loc: FestivalLocale) => {
    pushDraft(prev => {
      const exists = prev.enabledLocales.includes(loc);
      if (exists && prev.enabledLocales.length === 1) return prev;
      const next = exists ? prev.enabledLocales.filter(l => l !== loc) : [...prev.enabledLocales, loc];
      const nextDefault = next.includes(prev.defaultLocale) ? prev.defaultLocale : next[0];
      return { ...prev, enabledLocales: next, defaultLocale: nextDefault };
    });
  };

  const radiusStyle = canvasVars['--fest-radius'] || '0.875rem';
  const borderColor = canvasVars['--fest-container-border'] || 'rgba(255,255,255,0.14)';

  return (
    <div
      dir="ltr"
      className={`${
        mode === 'modal'
          ? 'fixed inset-0 z-50 flex flex-col bg-slate-950 text-slate-100'
          : 'flex flex-col rounded-2xl border border-slate-800 bg-slate-950 text-slate-100 overflow-hidden shadow-xl min-h-[760px]'
      }`}
    >
      {/* Top Canva-style Studio Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900 px-4 py-2.5">
        <div className="flex items-center gap-3 min-w-0">
          {mode === 'modal' && (
            <button
              type="button"
              onClick={handleCloseStudio}
              aria-label="Close Theme Studio"
              className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-indigo-500 to-fuchsia-600 flex items-center justify-center text-white shrink-0">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-white truncate">Visual Theme Studio</h2>
            <p className="text-[11px] text-slate-400 truncate">
              Canva-style Theme Container & Layout Editor · {draft.festivalName || 'Festival'}
            </p>
          </div>
        </div>

        {/* Center Viewport + Locale Bar */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-slate-700 bg-slate-950 p-0.5">
            {(
              [
                ['desktop', Monitor, 'Desktop'],
                ['tablet', Tablet, 'Tablet'],
                ['mobile', Smartphone, 'Mobile'],
              ] as const
            ).map(([dev, Icon, label]) => (
              <button
                key={dev}
                type="button"
                onClick={() => setPreviewDevice(dev)}
                title={label}
                aria-label={`${label} preview`}
                className={`rounded-md p-1.5 transition cursor-pointer ${
                  previewDevice === dev ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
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
                className={`rounded-md px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
                  canvasLocale === loc ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                {FESTIVAL_LOCALE_META[loc].nativeLabel}
              </button>
            ))}
          </div>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0 || saving}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Undo</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            disabled={saving}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>
          <button
            type="button"
            onClick={handlePublish}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50 cursor-pointer"
          >
            <Check className="h-3.5 w-3.5" />
            <span>{saving ? 'Publishing…' : 'Publish Theme'}</span>
          </button>
        </div>
      </header>

      {/* Alerts Bar */}
      {(error || savedNotice) && (
        <div
          className={`px-4 py-2 text-xs font-semibold border-b ${
            error
              ? 'border-red-500/40 bg-red-500/15 text-red-200'
              : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
          }`}
        >
          {error || savedNotice}
        </div>
      )}

      {/* Main Studio Body: Left Tool Rail + Inspector + Live Visual Canvas */}
      <div className="flex flex-1 min-h-0 flex-col lg:flex-row">
        {/* Left Vertical Tool Rail */}
        <aside className="flex lg:flex-col border-b lg:border-b-0 lg:border-r border-slate-800 bg-slate-900/95 p-1.5 gap-1 overflow-x-auto lg:w-20 shrink-0">
          {railTools.map(tool => {
            const Icon = tool.icon;
            const active = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => setActiveTool(tool.id)}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl px-2.5 py-2.5 text-[10px] font-semibold transition cursor-pointer shrink-0 ${
                  active
                    ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/40'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200 border border-transparent'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tool.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Inspector Drawer */}
        <aside className="w-full lg:w-80 border-b lg:border-b-0 lg:border-r border-slate-800 bg-slate-900/60 p-4 overflow-y-auto space-y-4 shrink-0">
          {activeTool === 'templates' && (
            <div className="space-y-3">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">Theme Templates</h3>
                <p className="text-[11px] text-slate-400 mt-0.5">One-click visual layouts & container presets.</p>
              </div>
              <div className="space-y-2.5">
                {CANVA_THEME_TEMPLATES.map(tpl => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() =>
                      pushDraft(prev => ({
                        ...prev,
                        ...tpl.patch,
                        surfaceColor: tpl.patch.surfaceColor || prev.surfaceColor,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-800 bg-slate-900 p-3 text-left hover:border-indigo-500/60 transition cursor-pointer space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">{tpl.name}</span>
                      <div className="flex gap-1">
                        <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: tpl.patch.primaryColor }} />
                        <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: tpl.patch.secondaryColor }} />
                        <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: tpl.patch.accentColor }} />
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-400">{tpl.description}</p>
                    <div className="flex flex-wrap gap-1.5 text-[10px] text-slate-300">
                      <span className="rounded bg-slate-800 px-1.5 py-0.5">{tpl.patch.containerMode}</span>
                      <span className="rounded bg-slate-800 px-1.5 py-0.5">{tpl.patch.heroLayout}</span>
                      <span className="rounded bg-slate-800 px-1.5 py-0.5">{tpl.patch.containerRadius}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTool === 'container' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">Theme Container Settings</h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Configure container framing, hero canvas alignment, borders & corner radius.
                </p>
              </div>

              <div>
                <p className="text-[11px] font-semibold text-slate-300 mb-1.5">Container Layout Mode</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['full-bleed', 'Full Width'],
                      ['boxed', 'Boxed'],
                      ['floating', 'Floating'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => pushDraft(prev => ({ ...prev, containerMode: val }))}
                      className={`rounded-lg border px-2 py-2 text-[11px] font-semibold cursor-pointer ${
                        draft.containerMode === val
                          ? 'border-indigo-400 bg-indigo-500/20 text-white'
                          : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-[11px] font-semibold text-slate-300 mb-1.5">Hero Container Alignment</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['split', 'Split'],
                      ['centered', 'Centered'],
                      ['compact', 'Compact'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => pushDraft(prev => ({ ...prev, heroLayout: val }))}
                      className={`rounded-lg border px-2 py-2 text-[11px] font-semibold cursor-pointer ${
                        draft.heroLayout === val
                          ? 'border-indigo-400 bg-indigo-500/20 text-white'
                          : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-300">Corner Radius</span>
                  <select
                    value={draft.containerRadius}
                    onChange={e =>
                      pushDraft(prev => ({
                        ...prev,
                        containerRadius: e.target.value as CanvasDraft['containerRadius'],
                      }))
                    }
                    className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs text-slate-200"
                  >
                    <option value="sharp">Sharp (4px)</option>
                    <option value="rounded">Rounded (14px)</option>
                    <option value="pill">Soft Pill (24px)</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-300">Container Border</span>
                  <select
                    value={draft.containerBorderStyle}
                    onChange={e =>
                      pushDraft(prev => ({
                        ...prev,
                        containerBorderStyle: e.target.value as CanvasDraft['containerBorderStyle'],
                      }))
                    }
                    className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs text-slate-200"
                  >
                    <option value="accent">Accent Glow</option>
                    <option value="subtle">Subtle Line</option>
                    <option value="none">Borderless</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-300">Background Style</span>
                  <select
                    value={draft.backgroundStyle}
                    onChange={e =>
                      pushDraft(prev => ({
                        ...prev,
                        backgroundStyle: e.target.value as CanvasDraft['backgroundStyle'],
                      }))
                    }
                    className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs text-slate-200"
                  >
                    <option value="clean-white">Classic Crisp</option>
                    <option value="subtle-pattern">Subtle Halftone</option>
                    <option value="festive-aurora">Festive Aurora</option>
                    <option value="gradient-mesh">Gradient Mesh</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-300">Card Style</span>
                  <select
                    value={draft.cardStyle}
                    onChange={e =>
                      pushDraft(prev => ({
                        ...prev,
                        cardStyle: e.target.value as CanvasDraft['cardStyle'],
                      }))
                    }
                    className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs text-slate-200"
                  >
                    <option value="elevated">Elevated</option>
                    <option value="glassmorphism">Glassmorphism</option>
                    <option value="bordered">Sharp Bordered</option>
                    <option value="minimal">Minimal</option>
                  </select>
                </label>
              </div>

              <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                <label className="flex items-center justify-between gap-2 text-xs text-slate-200 cursor-pointer">
                  <span>Show Host Badge in Hero</span>
                  <input
                    type="checkbox"
                    checked={draft.showHeroBadge}
                    onChange={e => pushDraft(prev => ({ ...prev, showHeroBadge: e.target.checked }))}
                    className="h-4 w-4 accent-indigo-500"
                  />
                </label>
                <label className="flex items-center justify-between gap-2 text-xs text-slate-200 cursor-pointer">
                  <span>Show Visual Summary Card</span>
                  <input
                    type="checkbox"
                    checked={draft.showHeroStats}
                    onChange={e => pushDraft(prev => ({ ...prev, showHeroStats: e.target.checked }))}
                    className="h-4 w-4 accent-indigo-500"
                  />
                </label>
              </div>
            </div>
          )}

          {activeTool === 'colors' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">Global Palette</h3>
                <p className="text-[11px] text-slate-400 mt-0.5">Customize Primary, Secondary, Accent & Surface canvas colors.</p>
              </div>

              <div className="space-y-2">
                {CURATED_COLOR_PRESETS.map(preset => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      pushDraft(prev => ({
                        ...prev,
                        primaryColor: preset.primaryColor,
                        secondaryColor: preset.secondaryColor,
                        accentColor: preset.accentColor,
                      }))
                    }
                    className="w-full flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-200 hover:border-slate-600 cursor-pointer"
                  >
                    <span>{preset.name}</span>
                    <span className="flex items-center gap-1.5">
                      <span className="h-4 w-4 rounded-full" style={{ backgroundColor: preset.primaryColor }} />
                      <span className="h-4 w-4 rounded-full" style={{ backgroundColor: preset.secondaryColor }} />
                      <span className="h-4 w-4 rounded-full" style={{ backgroundColor: preset.accentColor }} />
                    </span>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                {(
                  [
                    ['primaryColor', 'Primary'],
                    ['secondaryColor', 'Secondary'],
                    ['accentColor', 'Accent'],
                    ['surfaceColor', 'Container Surface'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="block space-y-1">
                    <span className="text-[11px] font-semibold text-slate-300">{label}</span>
                    <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2 py-1.5">
                      <input
                        type="color"
                        value={isValidHexColor(draft[key]) ? draft[key] : '#86152C'}
                        onChange={e => pushDraft(prev => ({ ...prev, [key]: e.target.value }))}
                        className="h-6 w-7 cursor-pointer bg-transparent border-0 p-0"
                      />
                      <input
                        type="text"
                        value={draft[key]}
                        onChange={e => pushDraft(prev => ({ ...prev, [key]: e.target.value }))}
                        className="w-full bg-transparent text-[11px] font-mono text-slate-200 focus:outline-none"
                      />
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          {activeTool === 'text' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">Brand Typography & Copy</h3>
              </div>
              <div className="rounded-xl border border-slate-800 bg-white p-3 text-slate-900">
                <FestivalFontPicker
                  value={draft.festivalNameFont}
                  previewName={draft.festivalName || 'Festival Name'}
                  onChange={font => pushDraft(prev => ({ ...prev, festivalNameFont: font }))}
                />
              </div>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-300">Festival Display Name</span>
                <input
                  type="text"
                  maxLength={100}
                  value={draft.festivalName}
                  onChange={e => pushDraft(prev => ({ ...prev, festivalName: e.target.value }))}
                  className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-300">Institution / Campus</span>
                <input
                  type="text"
                  maxLength={150}
                  value={draft.institutionName}
                  onChange={e => pushDraft(prev => ({ ...prev, institutionName: e.target.value }))}
                  className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-300">Tagline</span>
                <input
                  type="text"
                  maxLength={200}
                  value={draft.tagline}
                  onChange={e => pushDraft(prev => ({ ...prev, tagline: e.target.value }))}
                  className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-300">Hero Narrative</span>
                <textarea
                  rows={3}
                  maxLength={300}
                  value={draft.heroBannerText}
                  onChange={e => pushDraft(prev => ({ ...prev, heroBannerText: e.target.value }))}
                  className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white"
                />
              </label>
            </div>
          )}

          {activeTool === 'sections' && (
            <div className="space-y-3">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">Section Blocks</h3>
                <p className="text-[11px] text-slate-400 mt-0.5">Toggle public sections on the live canvas.</p>
              </div>
              {PUBLIC_SECTION_KEYS.map(key => {
                const info = PUBLIC_SECTION_LABELS[key];
                return (
                  <label
                    key={key}
                    className="flex items-start justify-between gap-2.5 rounded-xl border border-slate-800 bg-slate-900/75 p-3 cursor-pointer hover:border-slate-700"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white">{info.title}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">{info.description}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={draft.publicSections[key]}
                      onChange={e =>
                        pushDraft(prev => ({
                          ...prev,
                          publicSections: {
                            ...prev.publicSections,
                            [key]: e.target.checked,
                          },
                        }))
                      }
                      className="mt-0.5 h-4 w-4 accent-indigo-500 shrink-0"
                    />
                  </label>
                );
              })}
            </div>
          )}

          {activeTool === 'languages' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">Public Languages</h3>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {SUPPORTED_FESTIVAL_LOCALES.map(loc => {
                  const active = draft.enabledLocales.includes(loc);
                  return (
                    <label
                      key={loc}
                      className={`flex items-center justify-center rounded-lg border py-2 text-xs font-semibold cursor-pointer ${
                        active
                          ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                          : 'border-slate-800 bg-slate-900 text-slate-400'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={() => toggleLocaleEnabled(loc)}
                        className="sr-only"
                      />
                      <span>{FESTIVAL_LOCALE_META[loc].nativeLabel}</span>
                    </label>
                  );
                })}
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-300">Default Public Language</span>
                <select
                  value={draft.defaultLocale}
                  onChange={e =>
                    pushDraft(prev => ({ ...prev, defaultLocale: e.target.value as FestivalLocale }))
                  }
                  className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs text-slate-200"
                >
                  {draft.enabledLocales.map(loc => (
                    <option key={loc} value={loc}>
                      {FESTIVAL_LOCALE_META[loc].label}
                    </option>
                  ))}
                </select>
              </label>

              <div
                dir={FESTIVAL_LOCALE_META[canvasLocale].dir}
                className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900 p-3"
              >
                <p className="text-[11px] font-bold text-amber-300">
                  Editing: {FESTIVAL_LOCALE_META[canvasLocale].nativeLabel}
                </p>
                <input
                  type="text"
                  maxLength={100}
                  value={draft.localizedContent[canvasLocale]?.festivalName || ''}
                  onChange={e => updateLocalizedField(canvasLocale, 'festivalName', e.target.value)}
                  placeholder={draft.festivalName || 'Festival Name'}
                  className="w-full rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                />
                <input
                  type="text"
                  maxLength={150}
                  value={draft.localizedContent[canvasLocale]?.institutionName || ''}
                  onChange={e => updateLocalizedField(canvasLocale, 'institutionName', e.target.value)}
                  placeholder={draft.institutionName || 'Institution'}
                  className="w-full rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                />
                <input
                  type="text"
                  maxLength={200}
                  value={draft.localizedContent[canvasLocale]?.tagline || ''}
                  onChange={e => updateLocalizedField(canvasLocale, 'tagline', e.target.value)}
                  placeholder={draft.tagline || 'Tagline'}
                  className="w-full rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                />
                <textarea
                  rows={2}
                  maxLength={300}
                  value={draft.localizedContent[canvasLocale]?.heroBannerText || ''}
                  onChange={e => updateLocalizedField(canvasLocale, 'heroBannerText', e.target.value)}
                  placeholder={draft.heroBannerText || 'Hero Description'}
                  className="w-full rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                />
              </div>
            </div>
          )}
        </aside>

        {/* Center/Right Interactive Visual Canvas Mat */}
        <main
          className="flex-1 overflow-auto bg-[#070B14] p-4 sm:p-6 flex flex-col items-center"
          style={{
            backgroundImage: 'radial-gradient(rgba(148, 163, 184, 0.16) 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}
        >
          <div className="mb-3 flex items-center gap-2 text-[11px] text-slate-400">
            <Eye className="h-3.5 w-3.5 text-indigo-400" />
            <span>
              Interactive Canvas ({previewDevice.toUpperCase()}) · Click any container block to inspect &amp; customize
            </span>
          </div>

          <div
            dir={canvasDir}
            style={{
              ...canvasVars,
              width:
                previewDevice === 'mobile'
                  ? '375px'
                  : previewDevice === 'tablet'
                    ? '768px'
                    : '100%',
              maxWidth: '1040px',
              backgroundColor: draft.surfaceColor || '#1B090B',
            }}
            className={`rounded-2xl border border-slate-700/80 shadow-2xl overflow-hidden transition-all ${
              draft.containerMode === 'boxed'
                ? 'p-4 sm:p-6 space-y-5'
                : draft.containerMode === 'floating'
                  ? 'p-3 sm:p-5 space-y-6'
                  : 'space-y-0'
            }`}
          >
            {/* Interactive Header Preview Block */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => {
                setSelectedCanvasBlock('header');
                setActiveTool('colors');
              }}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  setSelectedCanvasBlock('header');
                  setActiveTool('colors');
                }
              }}
              className={`cursor-pointer border-b px-5 py-3.5 flex items-center justify-between gap-4 transition ${
                selectedCanvasBlock === 'header' ? 'ring-2 ring-indigo-400 ring-inset' : 'hover:ring-1 hover:ring-white/30'
              }`}
              style={{
                backgroundColor: draft.surfaceColor || '#1B090B',
                borderColor,
                borderRadius: draft.containerMode !== 'full-bleed' ? radiusStyle : undefined,
              }}
            >
              <span
                className="text-base font-extrabold uppercase tracking-wider text-white truncate"
                style={{ fontFamily: festivalNameFontFamily(draft.festivalNameFont) }}
              >
                {localizedPreview.festivalName || 'Festival Name'}
              </span>
              <div className="flex items-center gap-2">
                <span
                  className="rounded px-2.5 py-1 text-[10px] font-bold uppercase text-[#1A080B]"
                  style={{ backgroundColor: draft.accentColor }}
                >
                  {t.navHome}
                </span>
                {draft.publicSections.championship && (
                  <span className="hidden sm:inline text-[10px] font-semibold text-white/75">{t.navChampionship}</span>
                )}
              </div>
            </div>

            {/* Interactive Hero Theme Container */}
            {draft.publicSections.hero && (
              <div
                role="button"
                tabIndex={0}
                onClick={() => {
                  setSelectedCanvasBlock('hero');
                  setActiveTool('container');
                }}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    setSelectedCanvasBlock('hero');
                    setActiveTool('container');
                  }
                }}
                className={`relative cursor-pointer transition border ${
                  draft.heroLayout === 'compact' ? 'p-5 sm:p-6' : 'p-6 sm:p-9'
                } ${
                  selectedCanvasBlock === 'hero' ? 'ring-2 ring-amber-400' : 'hover:ring-1 hover:ring-white/30'
                }`}
                style={{
                  borderRadius: draft.containerMode === 'full-bleed' ? '0px' : radiusStyle,
                  borderColor,
                  background: `linear-gradient(135deg, ${draft.surfaceColor || '#13080B'} 0%, ${draft.primaryColor} 58%, ${draft.secondaryColor} 100%)`,
                }}
              >
                {selectedCanvasBlock === 'hero' && (
                  <span className="absolute top-2.5 right-3 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-slate-950">
                    Theme Container ({draft.containerMode} · {draft.heroLayout})
                  </span>
                )}

                <div
                  className={`grid gap-6 items-center ${
                    draft.heroLayout === 'centered'
                      ? 'grid-cols-1 text-center'
                      : draft.heroLayout === 'compact'
                        ? 'grid-cols-1 sm:grid-cols-12'
                        : 'grid-cols-1 sm:grid-cols-12'
                  }`}
                >
                  <div
                    className={
                      draft.heroLayout === 'centered'
                        ? 'flex flex-col items-center space-y-3'
                        : 'sm:col-span-7 space-y-3'
                    }
                  >
                    {draft.showHeroBadge && (
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold text-white"
                        style={{
                          backgroundColor: `rgba(${canvasVars['--fest-primary-rgb']}, 0.85)`,
                          borderColor: draft.accentColor,
                        }}
                      >
                        {localizedPreview.institutionName || t.venuePending}
                      </span>
                    )}
                    <h1
                      className={`${
                        draft.heroLayout === 'compact' ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl'
                      } font-extrabold text-white uppercase tracking-tight`}
                      style={{ fontFamily: festivalNameFontFamily(draft.festivalNameFont) }}
                    >
                      {localizedPreview.festivalName || 'Festival Title'}
                    </h1>
                    {localizedPreview.tagline && (
                      <p className="text-sm font-bold" style={{ color: draft.accentColor }}>
                        {localizedPreview.tagline}
                      </p>
                    )}
                    {localizedPreview.heroBannerText && draft.heroLayout !== 'compact' && (
                      <p className="text-xs text-white/85 max-w-xl leading-relaxed">
                        {localizedPreview.heroBannerText}
                      </p>
                    )}
                    <div className={`flex flex-wrap gap-2 pt-2 ${draft.heroLayout === 'centered' ? 'justify-center' : ''}`}>
                      {draft.publicSections.results && (
                        <span
                          className="rounded-lg px-4 py-2 text-xs font-bold text-[#1A080B]"
                          style={{ backgroundColor: draft.accentColor }}
                        >
                          {t.exploreResults}
                        </span>
                      )}
                      {draft.publicSections.championship && (
                        <span
                          className="rounded-lg border px-4 py-2 text-xs font-bold text-white"
                          style={{ borderColor: draft.accentColor }}
                        >
                          {t.teamChampionship}
                        </span>
                      )}
                    </div>
                  </div>

                  {draft.showHeroStats && draft.heroLayout !== 'compact' && (
                    <div
                      className={
                        draft.heroLayout === 'centered'
                          ? 'w-full max-w-md mx-auto'
                          : 'sm:col-span-5'
                      }
                    >
                      <div
                        className="border p-4 bg-black/35 text-center space-y-2"
                        style={{ borderRadius: radiusStyle, borderColor }}
                      >
                        <p className="text-xs font-bold uppercase tracking-wider" style={{ color: draft.accentColor }}>
                          Live Canvas Stats
                        </p>
                        <div className="grid grid-cols-3 gap-2 pt-1">
                          <div>
                            <p className="text-base font-extrabold text-white">{competitions.length}</p>
                            <p className="text-[10px] text-white/60">Events</p>
                          </div>
                          <div>
                            <p className="text-base font-extrabold" style={{ color: draft.accentColor }}>
                              {publishedCount}
                            </p>
                            <p className="text-[10px] text-white/60">{t.publishedBadge}</p>
                          </div>
                          <div>
                            <p className="text-base font-extrabold text-white">{teams.length}</p>
                            <p className="text-[10px] text-white/60">Teams</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Interactive Sections Grid Preview */}
            {(draft.publicSections.championship || draft.publicSections.results) && (
              <div
                role="button"
                tabIndex={0}
                onClick={() => {
                  setSelectedCanvasBlock('sections');
                  setActiveTool('sections');
                }}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    setSelectedCanvasBlock('sections');
                    setActiveTool('sections');
                  }
                }}
                className={`cursor-pointer p-5 border transition grid gap-4 ${
                  draft.publicSections.championship && draft.publicSections.results
                    ? 'grid-cols-1 md:grid-cols-2'
                    : 'grid-cols-1'
                } ${selectedCanvasBlock === 'sections' ? 'ring-2 ring-indigo-400' : 'hover:ring-1 hover:ring-white/30'}`}
                style={{
                  borderRadius: draft.containerMode === 'full-bleed' ? '0px' : radiusStyle,
                  borderColor,
                  background: `linear-gradient(145deg, ${draft.surfaceColor} 0%, ${draft.primaryColor} 100%)`,
                }}
              >
                {draft.publicSections.championship && (
                  <div className="border bg-black/30 p-4 space-y-2" style={{ borderRadius: radiusStyle, borderColor }}>
                    <p className="text-xs font-bold uppercase" style={{ color: draft.accentColor }}>
                      {t.houseStandings}
                    </p>
                    <p className="text-[11px] text-white/75">
                      {teams.length > 0 ? `${teams.length} teams active in standings` : 'Live leaderboard preview container'}
                    </p>
                  </div>
                )}
                {draft.publicSections.results && (
                  <div className="border bg-black/30 p-4 space-y-2" style={{ borderRadius: radiusStyle, borderColor }}>
                    <p className="text-xs font-bold uppercase" style={{ color: draft.accentColor }}>
                      {t.quickResultFinder}
                    </p>
                    <p className="text-[11px] text-white/75">
                      {publishedCount > 0 ? `${publishedCount} published results searchable` : 'Instant competition lookup container'}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Interactive Active Secondary Sections Summary */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => {
                setSelectedCanvasBlock('footer');
                setActiveTool('sections');
              }}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  setSelectedCanvasBlock('footer');
                  setActiveTool('sections');
                }
              }}
              className="cursor-pointer border-t px-5 py-4 flex flex-wrap items-center justify-between gap-2 bg-black/35 text-xs text-white/70 hover:ring-1 hover:ring-white/30"
              style={{
                borderColor,
                borderRadius: draft.containerMode !== 'full-bleed' ? radiusStyle : undefined,
              }}
            >
              <span>Active Sections:</span>
              <div className="flex flex-wrap gap-1.5">
                {PUBLIC_SECTION_KEYS.filter(k => draft.publicSections[k]).map(k => (
                  <span
                    key={k}
                    className="rounded px-2 py-0.5 text-[10px] font-semibold text-white bg-white/10"
                  >
                    {PUBLIC_SECTION_LABELS[k].title}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
