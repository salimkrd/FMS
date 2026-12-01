'use client';

import React, { useEffect, useState } from 'react';
import { useFest } from '@/context/FestContext';
import {
  PUBLIC_SECTION_KEYS,
  SUPPORTED_FESTIVAL_LOCALES,
  isValidHexColor,
} from '@/domain/platformConfig';
import {
  CURATED_COLOR_PRESETS,
  FESTIVAL_LOCALE_META,
  PUBLIC_SECTION_LABELS,
  normalizePublicSections,
  resolveEffectiveEnabledLocales,
} from '@/domain/publicI18n';
import { DEFAULT_FESTIVAL_NAME_FONT } from '@/domain/festivalFonts';
import { FestivalFontPicker } from '@/components/domain/FestivalFontPicker';
import type {
  FestivalLocale,
  LocalizedThemeContent,
  PublicSectionKey,
  PublicThemeSettings,
} from '@/types/fest';
import { Check, Languages, LayoutGrid, Palette, RotateCcw, Sparkles, X } from 'lucide-react';

interface PublicThemeBuilderDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

type BuilderTab = 'style' | 'sections' | 'languages';

interface DraftState {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  festivalNameFont: string;
  backgroundStyle: PublicThemeSettings['backgroundStyle'];
  cardStyle: PublicThemeSettings['cardStyle'];
  tagline: string;
  heroBannerText: string;
  publicSections: Record<PublicSectionKey, boolean>;
  defaultLocale: FestivalLocale;
  enabledLocales: FestivalLocale[];
  localizedContent: Partial<Record<FestivalLocale, LocalizedThemeContent>>;
}

function createDraftFromTheme(theme: PublicThemeSettings): DraftState {
  const enabledLocales = resolveEffectiveEnabledLocales(theme);
  const defaultLocale =
    theme.defaultLocale && enabledLocales.includes(theme.defaultLocale)
      ? theme.defaultLocale
      : enabledLocales[0] || 'en';

  return {
    primaryColor: isValidHexColor(theme.primaryColor) ? theme.primaryColor : '#86152C',
    secondaryColor: isValidHexColor(theme.secondaryColor) ? theme.secondaryColor : '#BA1912',
    accentColor: isValidHexColor(theme.accentColor) ? theme.accentColor : '#FDBF0F',
    festivalNameFont: theme.festivalNameFont || DEFAULT_FESTIVAL_NAME_FONT,
    backgroundStyle: theme.backgroundStyle || 'clean-white',
    cardStyle: theme.cardStyle || 'elevated',
    tagline: theme.tagline || '',
    heroBannerText: theme.heroBannerText || '',
    publicSections: normalizePublicSections(theme),
    defaultLocale,
    enabledLocales,
    localizedContent: {
      ...(theme.localizedContent || {}),
    },
  };
}

export function PublicThemeBuilderDrawer({ isOpen, onClose }: PublicThemeBuilderDrawerProps) {
  const { theme, updateTheme, setThemePreviewOverride, activeLocale, setActiveLocale } = useFest();
  const [activeTab, setActiveTab] = useState<BuilderTab>('style');
  const [editingLocale, setEditingLocale] = useState<FestivalLocale>(activeLocale);
  const [draft, setDraft] = useState<DraftState>(() => createDraftFromTheme(theme));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setDraft(createDraftFromTheme(theme));
    setEditingLocale(activeLocale);
    setError('');
    setSaved(false);
    // Sync initial open snapshot only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const applyDraftChange = (updater: (prev: DraftState) => DraftState) => {
    setSaved(false);
    setError('');
    setDraft((prev) => {
      const next = updater(prev);
      setThemePreviewOverride({
        primaryColor: next.primaryColor,
        secondaryColor: next.secondaryColor,
        accentColor: next.accentColor,
        festivalNameFont: next.festivalNameFont,
        backgroundStyle: next.backgroundStyle,
        cardStyle: next.cardStyle,
        tagline: next.tagline,
        heroBannerText: next.heroBannerText,
        publicSections: next.publicSections,
        showHouseChampionshipLeaderboard: next.publicSections.championship,
        defaultLocale: next.defaultLocale,
        enabledLocales: next.enabledLocales,
        localizedContent: next.localizedContent,
      });
      return next;
    });
  };

  const handleClose = () => {
    if (saving) return;
    setThemePreviewOverride(null);
    onClose();
  };

  const handlePublish = async () => {
    if (saving) return;
    if (!isValidHexColor(draft.primaryColor) || !isValidHexColor(draft.secondaryColor) || !isValidHexColor(draft.accentColor)) {
      setError('All three theme colors must be valid 6-digit hex values (e.g. #86152C).');
      return;
    }
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      await updateTheme({
        primaryColor: draft.primaryColor.trim(),
        secondaryColor: draft.secondaryColor.trim(),
        accentColor: draft.accentColor.trim(),
        festivalNameFont: draft.festivalNameFont,
        backgroundStyle: draft.backgroundStyle,
        cardStyle: draft.cardStyle,
        tagline: draft.tagline.trim(),
        heroBannerText: draft.heroBannerText.trim(),
        publicSections: draft.publicSections,
        showHouseChampionshipLeaderboard: draft.publicSections.championship,
        defaultLocale: draft.defaultLocale,
        enabledLocales: draft.enabledLocales,
        localizedContent: draft.localizedContent,
      });
      setSaved(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to publish theme settings.');
    } finally {
      setSaving(false);
    }
  };

  const updateLocalizedField = (
    locale: FestivalLocale,
    field: keyof LocalizedThemeContent,
    value: string
  ) => {
    applyDraftChange((prev) => ({
      ...prev,
      localizedContent: {
        ...prev.localizedContent,
        [locale]: {
          ...(prev.localizedContent[locale] || {}),
          [field]: value,
        },
      },
    }));
  };

  const toggleLocaleEnabled = (locale: FestivalLocale) => {
    applyDraftChange((prev) => {
      const exists = prev.enabledLocales.includes(locale);
      if (exists && prev.enabledLocales.length === 1) {
        return prev;
      }
      const nextEnabled = exists
        ? prev.enabledLocales.filter((l) => l !== locale)
        : [...prev.enabledLocales, locale];
      const nextDefault = nextEnabled.includes(prev.defaultLocale)
        ? prev.defaultLocale
        : nextEnabled[0];
      return {
        ...prev,
        enabledLocales: nextEnabled,
        defaultLocale: nextDefault,
      };
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Theme Builder"
      dir="ltr"
    >
      <div className="h-full w-full max-w-md bg-slate-950 text-slate-100 border-l border-slate-800 shadow-2xl flex flex-col">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-white truncate">Public Theme Builder</h2>
              <p className="text-[11px] text-slate-400 truncate">Live preview · Publish when ready</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close Theme Builder"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 border-b border-slate-800 bg-slate-900/70 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab('style')}
            className={`flex items-center justify-center gap-1.5 py-2.5 border-b-2 transition ${
              activeTab === 'style'
                ? 'border-amber-400 text-amber-300 bg-slate-900'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Palette className="h-3.5 w-3.5" />
            <span>Colors & Style</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sections')}
            className={`flex items-center justify-center gap-1.5 py-2.5 border-b-2 transition ${
              activeTab === 'sections'
                ? 'border-amber-400 text-amber-300 bg-slate-900'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>Sections</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('languages')}
            className={`flex items-center justify-center gap-1.5 py-2.5 border-b-2 transition ${
              activeTab === 'languages'
                ? 'border-amber-400 text-amber-300 bg-slate-900'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Languages className="h-3.5 w-3.5" />
            <span>Languages</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {error && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200">
              {error}
            </div>
          )}
          {saved && (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-200 flex items-center gap-2">
              <Check className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>Theme published live for all visitors!</span>
            </div>
          )}

          {activeTab === 'style' && (
            <div className="space-y-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Curated Palettes
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {CURATED_COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        applyDraftChange((prev) => ({
                          ...prev,
                          primaryColor: preset.primaryColor,
                          secondaryColor: preset.secondaryColor,
                          accentColor: preset.accentColor,
                        }))
                      }
                      className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-left hover:border-slate-600 transition"
                    >
                      <span className="text-xs font-medium text-slate-200">{preset.name}</span>
                      <span className="flex items-center gap-1.5">
                        <span className="h-4 w-4 rounded-full border border-white/20" style={{ backgroundColor: preset.primaryColor }} />
                        <span className="h-4 w-4 rounded-full border border-white/20" style={{ backgroundColor: preset.secondaryColor }} />
                        <span className="h-4 w-4 rounded-full border border-white/20" style={{ backgroundColor: preset.accentColor }} />
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {(
                  [
                    ['primaryColor', 'Primary'],
                    ['secondaryColor', 'Secondary'],
                    ['accentColor', 'Accent'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="block space-y-1.5">
                    <span className="block text-[11px] font-semibold text-slate-300">{label}</span>
                    <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2 py-1.5">
                      <input
                        type="color"
                        value={isValidHexColor(draft[key]) ? draft[key] : '#86152C'}
                        onChange={(e) =>
                          applyDraftChange((prev) => ({ ...prev, [key]: e.target.value }))
                        }
                        className="h-6 w-7 cursor-pointer bg-transparent border-0 p-0"
                      />
                      <input
                        type="text"
                        value={draft[key]}
                        onChange={(e) =>
                          applyDraftChange((prev) => ({ ...prev, [key]: e.target.value }))
                        }
                        className="w-full bg-transparent text-[11px] font-mono text-slate-200 focus:outline-none"
                      />
                    </div>
                  </label>
                ))}
              </div>

              <div className="rounded-xl border border-slate-800 bg-white p-3 text-slate-900">
                <FestivalFontPicker
                  value={draft.festivalNameFont}
                  previewName={theme.festivalName || 'Festival Name'}
                  onChange={(font) =>
                    applyDraftChange((prev) => ({ ...prev, festivalNameFont: font }))
                  }
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-300">Background Style</span>
                  <select
                    value={draft.backgroundStyle}
                    onChange={(e) =>
                      applyDraftChange((prev) => ({
                        ...prev,
                        backgroundStyle: e.target.value as PublicThemeSettings['backgroundStyle'],
                      }))
                    }
                    className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs text-slate-200"
                  >
                    <option value="clean-white">Classic Crisp</option>
                    <option value="subtle-pattern">Subtle Halftone</option>
                    <option value="festive-aurora">Festive Aurora</option>
                    <option value="gradient-mesh">Rich Gradient Mesh</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-300">Card Style</span>
                  <select
                    value={draft.cardStyle}
                    onChange={(e) =>
                      applyDraftChange((prev) => ({
                        ...prev,
                        cardStyle: e.target.value as PublicThemeSettings['cardStyle'],
                      }))
                    }
                    className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs text-slate-200"
                  >
                    <option value="elevated">Elevated</option>
                    <option value="glassmorphism">Glassmorphism</option>
                    <option value="bordered">Sharp Bordered</option>
                    <option value="minimal">Minimal Flat</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-300">Hero Tagline</span>
                <input
                  type="text"
                  maxLength={200}
                  value={draft.tagline}
                  onChange={(e) =>
                    applyDraftChange((prev) => ({ ...prev, tagline: e.target.value }))
                  }
                  placeholder="Annual Arts & Literary Festival"
                  className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-300">Hero Narrative / Description</span>
                <textarea
                  rows={3}
                  maxLength={300}
                  value={draft.heroBannerText}
                  onChange={(e) =>
                    applyDraftChange((prev) => ({ ...prev, heroBannerText: e.target.value }))
                  }
                  placeholder="Celebrating creativity, literature, and live competition highlights."
                  className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
                />
              </label>
            </div>
          )}

          {activeTab === 'sections' && (
            <div className="space-y-2.5">
              <p className="text-xs text-slate-400">
                Choose which sections appear on your festival&apos;s public pages. Changes preview live.
              </p>
              {PUBLIC_SECTION_KEYS.map((key) => {
                const info = PUBLIC_SECTION_LABELS[key];
                const checked = draft.publicSections[key];
                return (
                  <label
                    key={key}
                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3 cursor-pointer hover:border-slate-700"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white">{info.title}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">{info.description}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        applyDraftChange((prev) => ({
                          ...prev,
                          publicSections: {
                            ...prev.publicSections,
                            [key]: e.target.checked,
                          },
                        }))
                      }
                      className="mt-0.5 h-4 w-4 accent-amber-400 shrink-0"
                    />
                  </label>
                );
              })}
            </div>
          )}

          {activeTab === 'languages' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5 space-y-3">
                <p className="text-xs font-semibold text-white">Enabled Public Languages</p>
                <div className="grid grid-cols-3 gap-2">
                  {SUPPORTED_FESTIVAL_LOCALES.map((loc) => {
                    const meta = FESTIVAL_LOCALE_META[loc];
                    const enabled = draft.enabledLocales.includes(loc);
                    return (
                      <label
                        key={loc}
                        className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs cursor-pointer transition ${
                          enabled
                            ? 'border-amber-400/60 bg-amber-500/15 text-amber-200 font-semibold'
                            : 'border-slate-800 bg-slate-950 text-slate-400'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={enabled}
                          onChange={() => toggleLocaleEnabled(loc)}
                          className="sr-only"
                        />
                        <span>{meta.nativeLabel}</span>
                      </label>
                    );
                  })}
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-300">Default Language</span>
                  <select
                    value={draft.defaultLocale}
                    onChange={(e) => {
                      const nextDefault = e.target.value as FestivalLocale;
                      applyDraftChange((prev) => ({ ...prev, defaultLocale: nextDefault }));
                    }}
                    className="w-full rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-2 text-xs text-slate-200"
                  >
                    {draft.enabledLocales.map((loc) => (
                      <option key={loc} value={loc}>
                        {FESTIVAL_LOCALE_META[loc].label} ({FESTIVAL_LOCALE_META[loc].nativeLabel})
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">Edit Translated Content</span>
                  <div className="flex items-center gap-1">
                    {SUPPORTED_FESTIVAL_LOCALES.map((loc) => (
                      <button
                        key={loc}
                        type="button"
                        onClick={() => {
                          setEditingLocale(loc);
                          if (draft.enabledLocales.includes(loc)) {
                            setActiveLocale(loc);
                          }
                        }}
                        className={`rounded px-2 py-1 text-[11px] font-semibold transition ${
                          editingLocale === loc
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {FESTIVAL_LOCALE_META[loc].nativeLabel}
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  dir={FESTIVAL_LOCALE_META[editingLocale].dir}
                  className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5 space-y-3"
                >
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-slate-300">
                      Festival Name ({FESTIVAL_LOCALE_META[editingLocale].label})
                    </span>
                    <input
                      type="text"
                      maxLength={100}
                      value={draft.localizedContent[editingLocale]?.festivalName || ''}
                      onChange={(e) => updateLocalizedField(editingLocale, 'festivalName', e.target.value)}
                      placeholder={theme.festivalName}
                      className="w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-100"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-slate-300">
                      Institution / Host ({FESTIVAL_LOCALE_META[editingLocale].label})
                    </span>
                    <input
                      type="text"
                      maxLength={150}
                      value={draft.localizedContent[editingLocale]?.institutionName || ''}
                      onChange={(e) => updateLocalizedField(editingLocale, 'institutionName', e.target.value)}
                      placeholder={theme.institutionName}
                      className="w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-100"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-slate-300">
                      Tagline ({FESTIVAL_LOCALE_META[editingLocale].label})
                    </span>
                    <input
                      type="text"
                      maxLength={200}
                      value={draft.localizedContent[editingLocale]?.tagline || ''}
                      onChange={(e) => updateLocalizedField(editingLocale, 'tagline', e.target.value)}
                      placeholder={draft.tagline || theme.tagline}
                      className="w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-100"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-slate-300">
                      Hero Description ({FESTIVAL_LOCALE_META[editingLocale].label})
                    </span>
                    <textarea
                      rows={3}
                      maxLength={300}
                      value={draft.localizedContent[editingLocale]?.heroBannerText || ''}
                      onChange={(e) => updateLocalizedField(editingLocale, 'heroBannerText', e.target.value)}
                      placeholder={draft.heroBannerText || theme.heroBannerText}
                      className="w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-100"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-slate-800 bg-slate-900/90 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleClose}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Cancel</span>
          </button>
          <button
            type="button"
            onClick={handlePublish}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50 cursor-pointer"
          >
            <Check className="h-3.5 w-3.5" />
            <span>{saving ? 'Publishing…' : 'Publish Theme'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
