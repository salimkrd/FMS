'use client';

import React, { useEffect, useState } from 'react';
import { useFest } from '@/context/FestContext';
import { auth } from '@/lib/firebase/client';
import { normalizeFestivalSettings } from '@/domain/festivalSettings';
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
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { FestivalFontPicker } from '@/components/domain/FestivalFontPicker';
import { ScoringProfileLibrary } from '@/components/domain/ScoringProfileLibrary';
import { DEFAULT_FESTIVAL_NAME_FONT } from '@/domain/festivalFonts';
import type {
  FestivalLocale,
  LocalizedThemeContent,
  PublicSectionKey,
  PublicThemeSettings,
} from '@/types/fest';

export type FestivalSettingsTab = 'identity' | 'appearance' | 'sections' | 'languages' | 'scoring';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: FestivalSettingsTab;
}

export function FestivalSettingsModal({ isOpen, onClose, initialTab }: Props) {
  const { theme, themeSyncState, updateTheme, scopedHeaders } = useFest();
  const [activeTab, setActiveTab] = useState<FestivalSettingsTab>(initialTab || 'identity');

  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  const [form, setForm] = useState({
    festivalName: theme.festivalName,
    festivalNameFont: theme.festivalNameFont || DEFAULT_FESTIVAL_NAME_FONT,
    institutionName: theme.institutionName,
    location: theme.location || '',
    logoUrl: theme.logoUrl || '',
    festivalStartDate: theme.festivalStartDate || '',
    festivalEndDate: theme.festivalEndDate || '',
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
  });

  const [publicSections, setPublicSections] = useState<Record<PublicSectionKey, boolean>>(() =>
    normalizePublicSections(theme)
  );
  const [enabledLocales, setEnabledLocales] = useState<FestivalLocale[]>(() =>
    resolveEffectiveEnabledLocales(theme)
  );
  const [defaultLocale, setDefaultLocale] = useState<FestivalLocale>(
    theme.defaultLocale && resolveEffectiveEnabledLocales(theme).includes(theme.defaultLocale)
      ? theme.defaultLocale
      : 'en'
  );
  const [localizedContent, setLocalizedContent] = useState<
    Partial<Record<FestivalLocale, LocalizedThemeContent>>
  >(() => ({ ...(theme.localizedContent || {}) }));
  const [editingLocale, setEditingLocale] = useState<FestivalLocale>('ml');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [logoPreviewFailed, setLogoPreviewFailed] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState('');
  const [switchToTextWordmark, setSwitchToTextWordmark] = useState(false);

  useEffect(() => {
    if (!logoFile) {
      setLocalPreviewUrl('');
      return;
    }
    const objectUrl = URL.createObjectURL(logoFile);
    setLocalPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [logoFile]);

  useEffect(() => {
    setLogoPreviewFailed(false);
  }, [form.logoUrl]);

  useEffect(() => {
    if (!isOpen || themeSyncState === 'loading') return;
    const locales = resolveEffectiveEnabledLocales(theme);
    setForm({
      festivalName: theme.festivalName,
      festivalNameFont: theme.festivalNameFont || DEFAULT_FESTIVAL_NAME_FONT,
      institutionName: theme.institutionName,
      location: theme.location || '',
      logoUrl: theme.logoUrl || '',
      festivalStartDate: theme.festivalStartDate || '',
      festivalEndDate: theme.festivalEndDate || '',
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
    });
    setPublicSections(normalizePublicSections(theme));
    setEnabledLocales(locales);
    setDefaultLocale(
      theme.defaultLocale && locales.includes(theme.defaultLocale) ? theme.defaultLocale : locales[0] || 'en'
    );
    setLocalizedContent({ ...(theme.localizedContent || {}) });
    setLogoFile(null);
    setSwitchToTextWordmark(false);
    setError(themeSyncState === 'error' ? 'Live festival settings could not be loaded. Refresh before editing.' : '');
    setSaved(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, themeSyncState]);

  const change = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm(old => ({ ...old, [key]: value }));
    setError('');
    setSaved(false);
  };

  const toggleSection = (key: PublicSectionKey, checked: boolean) => {
    setPublicSections(prev => ({ ...prev, [key]: checked }));
    setSaved(false);
  };

  const toggleLocaleEnabled = (locale: FestivalLocale) => {
    setEnabledLocales(prev => {
      const exists = prev.includes(locale);
      if (exists && prev.length === 1) return prev;
      const next = exists ? prev.filter(l => l !== locale) : [...prev, locale];
      if (!next.includes(defaultLocale)) {
        setDefaultLocale(next[0]);
      }
      return next;
    });
    setSaved(false);
  };

  const updateLocalizedField = (
    locale: FestivalLocale,
    field: keyof LocalizedThemeContent,
    value: string
  ) => {
    setLocalizedContent(prev => ({
      ...prev,
      [locale]: {
        ...(prev[locale] || {}),
        [field]: value,
      },
    }));
    setSaved(false);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    try {
      const identityChanges = normalizeFestivalSettings(
        logoFile ? { ...form, logoUrl: '' } : form
      );
      if (
        !isValidHexColor(form.primaryColor) ||
        !isValidHexColor(form.secondaryColor) ||
        !isValidHexColor(form.accentColor) ||
        (form.surfaceColor && !isValidHexColor(form.surfaceColor))
      ) {
        throw new Error('Primary, Secondary, Accent, and Surface colors must be valid hex colors (e.g. #2563EB).');
      }

      const changes: Partial<PublicThemeSettings> = {
        ...identityChanges,
        tagline: form.tagline.trim(),
        heroBannerText: form.heroBannerText.trim(),
        primaryColor: form.primaryColor.trim(),
        secondaryColor: form.secondaryColor.trim(),
        accentColor: form.accentColor.trim(),
        surfaceColor: form.surfaceColor.trim(),
        backgroundStyle: form.backgroundStyle,
        cardStyle: form.cardStyle,
        containerMode: form.containerMode,
        heroLayout: form.heroLayout,
        containerRadius: form.containerRadius,
        containerBorderStyle: form.containerBorderStyle,
        showHeroBadge: form.showHeroBadge,
        showHeroStats: form.showHeroStats,
        publicSections,
        showHouseChampionshipLeaderboard: publicSections.championship,
        defaultLocale,
        enabledLocales,
        localizedContent,
        ...(switchToTextWordmark
          ? { brandWordmarkUrl: '', footerBrandWordmarkUrl: '' }
          : {}),
      };

      setSaving(true);
      setError('');
      setSaved(false);

      if (logoFile) {
        if (!auth?.currentUser) throw new Error('Sign in as Festival Admin to upload the logo.');
        const extensionByType: Record<string, string> = {
          'image/png': 'png',
          'image/jpeg': 'jpg',
          'image/webp': 'webp',
        };
        const extension = extensionByType[logoFile.type];
        if (!extension || logoFile.size === 0 || logoFile.size >= 5 * 1024 * 1024) {
          throw new Error('Upload a nonempty PNG, JPG or WebP image smaller than 5 MB.');
        }
        const signature = new Uint8Array(await logoFile.slice(0, 12).arrayBuffer());
        const isPng = signature.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => signature[i] === v);
        const isJpeg = signature.length >= 3 && signature[0] === 0xff && signature[1] === 0xd8 && signature[2] === 0xff;
        const isWebp =
          signature.length >= 12 &&
          String.fromCharCode(...signature.slice(0, 4)) === 'RIFF' &&
          String.fromCharCode(...signature.slice(8, 12)) === 'WEBP';
        if (
          !(
            (logoFile.type === 'image/png' && isPng) ||
            (logoFile.type === 'image/jpeg' && isJpeg) ||
            (logoFile.type === 'image/webp' && isWebp)
          )
        ) {
          throw new Error('Selected file content does not match its image type.');
        }
        const token = await auth.currentUser.getIdToken();
        const formData = new FormData();
        formData.append('file', logoFile);
        formData.append('kind', 'logo');
        formData.append('prefix', 'festival-logo');
        const uploadRes = await fetch('/api/admin/storage/upload', {
          method: 'POST',
          headers: scopedHeaders({ Authorization: `Bearer ${token}` }),
          body: formData,
        });
        const uploadData = await uploadRes.json().catch(() => ({}));
        if (!uploadRes.ok || !uploadData.url) {
          throw new Error(uploadData.error || 'Could not upload festival logo.');
        }
        changes.logoUrl = String(uploadData.url);
      }

      if (changes.logoUrl && !logoFile) {
        await new Promise<void>((resolve, reject) => {
          const probe = new Image();
          const timeout = window.setTimeout(
            () => reject(new Error('Logo URL took too long to load. Use a direct public PNG/JPG/WebP image URL.')),
            8000
          );
          probe.onload = () => {
            window.clearTimeout(timeout);
            resolve();
          };
          probe.onerror = () => {
            window.clearTimeout(timeout);
            reject(new Error('Logo URL does not load as an image. Use a direct public image URL.'));
          };
          probe.src = changes.logoUrl!;
        });
      }

      await updateTheme(changes);
      setForm(current => ({ ...current, logoUrl: changes.logoUrl || '' }));
      setLogoFile(null);
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save festival settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        if (!saving) onClose();
      }}
      title="Festival & Public Site Settings"
      description="Festival Admin · Identity, Location, Theme Container, Mark & Point Systems & Multi-Language Controls"
      maxWidth={activeTab === 'scoring' ? '4xl' : 'xl'}
      footer={
        <div className="w-full flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onClose} disabled={saving}>
            Close
          </Button>
          {activeTab !== 'scoring' && (
            <Button
              variant="primary"
              size="sm"
              type="submit"
              form="festival-settings-form"
              isLoading={saving}
              disabled={saving || themeSyncState !== 'ready'}
            >
              Save Settings
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-3">
          {(
            [
              ['identity', 'Identity & Dates'],
              ['appearance', 'Theme Container & Style'],
              ['sections', 'Public Sections'],
              ['languages', 'Languages (en/ml/ar)'],
              ['scoring', 'Mark & Point Systems'],
            ] as const
          ).map(([tabId, tabLabel]) => (
            <button
              key={tabId}
              type="button"
              onClick={() => setActiveTab(tabId)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                activeTab === tabId
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tabLabel}
            </button>
          ))}
        </div>

        {activeTab === 'scoring' ? (
          <ScoringProfileLibrary />
        ) : (
        <form id="festival-settings-form" onSubmit={submit} className="space-y-5">
        {themeSyncState === 'loading' && (
          <p role="status" className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-xs text-blue-800">
            Loading the latest published festival settings…
          </p>
        )}
        {themeSyncState === 'error' && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
            Could not load the latest festival settings. Refresh the page before making changes.
          </p>
        )}

        {error && (
          <p role="alert" className="rounded-lg bg-red-50 text-red-700 p-3 text-xs font-semibold">
            {error}
          </p>
        )}
        {saved && (
          <p role="status" className="rounded-lg bg-emerald-50 text-emerald-700 p-3 text-xs font-semibold">
            Festival settings saved and published across portals.
          </p>
        )}

        {activeTab === 'identity' && (
          <div className="space-y-4">
            <Input
              label="Festival Name"
              value={form.festivalName}
              required
              maxLength={100}
              onChange={e => change('festivalName', e.target.value)}
              placeholder="Annual Arts & Cultural Fest"
            />
            <FestivalFontPicker
              value={form.festivalNameFont}
              previewName={form.festivalName}
              onChange={value => change('festivalNameFont', value)}
            />
            {theme.brandWordmarkUrl?.trim() && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-2">
                <p className="font-semibold">
                  Public Header &amp; Footer are currently using the uploaded Festival Name PNG from Theme Builder.
                </p>
                <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
                  <input
                    type="checkbox"
                    checked={switchToTextWordmark}
                    onChange={e => {
                      setSwitchToTextWordmark(e.target.checked);
                      setSaved(false);
                    }}
                    className="accent-amber-600"
                  />
                  <span>Clear PNG and display this Festival Name &amp; Font in Header and Footer on Save</span>
                </label>
              </div>
            )}
            <Input
              label="Institution / Host Name"
              value={form.institutionName}
              required
              maxLength={150}
              onChange={e => change('institutionName', e.target.value)}
              placeholder="College / Organization Name"
            />
            <Input
              label="Location / Venue"
              value={form.location}
              maxLength={150}
              onChange={e => change('location', e.target.value)}
              placeholder="e.g. Vavoor, Malappuram, Kerala"
            />
            <Input
              label="Hero Tagline"
              value={form.tagline}
              maxLength={200}
              onChange={e => change('tagline', e.target.value)}
              placeholder="Official Arts & Literary Festival"
            />
            <div>
              <label htmlFor="hero-banner-text" className="block text-xs font-semibold uppercase tracking-wider mb-1.5 text-slate-700">
                Hero Description
              </label>
              <textarea
                id="hero-banner-text"
                rows={2}
                maxLength={300}
                value={form.heroBannerText}
                onChange={e => change('heroBannerText', e.target.value)}
                className="w-full rounded-lg border border-[#E1E7EF] px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                placeholder="Celebrating creativity, culture, and live standings."
              />
            </div>

            <div>
              <div className="mb-3">
                <label htmlFor="festival-logo-file" className="block text-xs font-semibold uppercase tracking-wider mb-1.5">
                  Upload Festival Logo (Recommended)
                </label>
                <input
                  id="festival-logo-file"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="block w-full text-sm border border-[#E1E7EF] rounded-lg p-2 bg-white"
                  onChange={event => {
                    const file = event.target.files?.[0] || null;
                    if (file && (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size >= 5 * 1024 * 1024)) {
                      setError('Upload a PNG, JPG or WebP image smaller than 5 MB.');
                      setLogoFile(null);
                      return;
                    }
                    setLogoFile(file);
                    setLogoPreviewFailed(false);
                    setError('');
                    setSaved(false);
                  }}
                />
              </div>
              <Input
                label="Festival Logo URL (Optional)"
                type="url"
                value={form.logoUrl}
                placeholder="https://example.com/festival-logo.png"
                onChange={e => change('logoUrl', e.target.value)}
              />
              <div className="mt-3 rounded-lg border border-[#E1E7EF] bg-[#F8FAFC] p-3">
                <div className="flex items-center gap-3">
                  {localPreviewUrl ? (
                    <img src={localPreviewUrl} alt="Selected festival logo" className="w-14 h-14 bg-white rounded-lg object-contain border border-[#E1E7EF]" />
                  ) : form.logoUrl.trim() && !logoPreviewFailed ? (
                    <img
                      key={form.logoUrl.trim()}
                      src={form.logoUrl.trim()}
                      alt="New festival logo preview"
                      onError={() => setLogoPreviewFailed(true)}
                      className="w-14 h-14 bg-white rounded-lg object-contain border border-[#E1E7EF]"
                    />
                  ) : (
                    <div
                      role="img"
                      aria-label="Festival logo initial fallback"
                      className="w-14 h-14 rounded-lg bg-[#2563EB] text-white flex items-center justify-center font-bold text-2xl"
                    >
                      {form.festivalName.trim().charAt(0).toUpperCase() || 'F'}
                    </div>
                  )}
                  <span className="text-xs text-[#526070]">
                    {logoFile ? 'Selected upload · Save Settings to publish' : form.logoUrl.trim() ? 'Preview of Logo URL' : 'No logo uploaded'}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <p className="text-xs font-bold text-[#111111] mb-2">Festival Date Range</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="From (Start Date)"
                  type="date"
                  required
                  value={form.festivalStartDate}
                  onChange={e => change('festivalStartDate', e.target.value)}
                />
                <Input
                  label="To (End Date)"
                  type="date"
                  required
                  min={form.festivalStartDate || undefined}
                  value={form.festivalEndDate}
                  onChange={e => change('festivalEndDate', e.target.value)}
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'appearance' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <p className="text-xs font-bold text-slate-900">Theme Container Configuration</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Container Layout Mode</span>
                  <select
                    value={form.containerMode}
                    onChange={e => change('containerMode', e.target.value as NonNullable<PublicThemeSettings['containerMode']>)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                  >
                    <option value="full-bleed">Full Width Edge-to-Edge</option>
                    <option value="boxed">Boxed Framed Container</option>
                    <option value="floating">Floating Section Containers</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Hero Container Alignment</span>
                  <select
                    value={form.heroLayout}
                    onChange={e => change('heroLayout', e.target.value as NonNullable<PublicThemeSettings['heroLayout']>)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                  >
                    <option value="split">Split Showcase (Identity + Card)</option>
                    <option value="centered">Centered Spotlight</option>
                    <option value="compact">Compact Header Banner</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Container Corner Radius</span>
                  <select
                    value={form.containerRadius}
                    onChange={e => change('containerRadius', e.target.value as NonNullable<PublicThemeSettings['containerRadius']>)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                  >
                    <option value="sharp">Sharp Corners</option>
                    <option value="rounded">Rounded Corners</option>
                    <option value="pill">Soft Pill Corners</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Container Border Style</span>
                  <select
                    value={form.containerBorderStyle}
                    onChange={e => change('containerBorderStyle', e.target.value as NonNullable<PublicThemeSettings['containerBorderStyle']>)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                  >
                    <option value="accent">Accent Highlight Border</option>
                    <option value="subtle">Subtle Neutral Border</option>
                    <option value="none">Borderless</option>
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap gap-5 pt-1">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.showHeroBadge}
                    onChange={e => change('showHeroBadge', e.target.checked)}
                    className="h-4 w-4 accent-indigo-600"
                  />
                  <span>Show Host Badge in Hero Container</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.showHeroStats}
                    onChange={e => change('showHeroStats', e.target.checked)}
                    className="h-4 w-4 accent-indigo-600"
                  />
                  <span>Show Live Summary Card in Hero</span>
                </label>
              </div>
            </div>

            <div>
              <p className="text-xs font-bold text-slate-800 mb-2">Global Color Presets</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {CURATED_COLOR_PRESETS.map(preset => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setForm(old => ({
                        ...old,
                        primaryColor: preset.primaryColor,
                        secondaryColor: preset.secondaryColor,
                        accentColor: preset.accentColor,
                      }));
                      setSaved(false);
                    }}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:border-slate-400 cursor-pointer"
                  >
                    <span>{preset.name}</span>
                    <span className="flex items-center gap-1">
                      <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: preset.primaryColor }} />
                      <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: preset.secondaryColor }} />
                      <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: preset.accentColor }} />
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(
                [
                  ['primaryColor', 'Primary Color'],
                  ['secondaryColor', 'Secondary Color'],
                  ['accentColor', 'Accent Color'],
                ] as const
              ).map(([field, label]) => (
                <div key={field} className="rounded-xl border border-slate-200 p-3">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">{label}</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={isValidHexColor(form[field]) ? form[field] : '#86152C'}
                      onChange={e => change(field, e.target.value)}
                      className="h-8 w-10 cursor-pointer rounded border border-slate-200"
                    />
                    <input
                      type="text"
                      value={form[field]}
                      onChange={e => change(field, e.target.value)}
                      className="w-full rounded border border-slate-200 px-2 py-1 text-xs font-mono"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">Background Style</span>
                <select
                  value={form.backgroundStyle}
                  onChange={e => change('backgroundStyle', e.target.value as PublicThemeSettings['backgroundStyle'])}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                >
                  <option value="clean-white">Classic Crisp</option>
                  <option value="subtle-pattern">Subtle Halftone</option>
                  <option value="festive-aurora">Festive Aurora</option>
                  <option value="gradient-mesh">Rich Gradient Mesh</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">Card Style</span>
                <select
                  value={form.cardStyle}
                  onChange={e => change('cardStyle', e.target.value as PublicThemeSettings['cardStyle'])}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                >
                  <option value="elevated">Elevated</option>
                  <option value="glassmorphism">Glassmorphism</option>
                  <option value="bordered">Sharp Bordered</option>
                  <option value="minimal">Minimal Flat</option>
                </select>
              </label>
            </div>
          </div>
        )}

        {activeTab === 'sections' && (
          <div className="space-y-2.5">
            <p className="text-xs text-slate-600">
              Show or hide individual sections on your public festival pages. Admin & points calculation are unaffected.
            </p>
            {PUBLIC_SECTION_KEYS.map(key => {
              const info = PUBLIC_SECTION_LABELS[key];
              return (
                <label
                  key={key}
                  className="flex items-start justify-between gap-4 rounded-xl border border-[#E1E7EF] bg-[#F8FAFC] p-3.5 cursor-pointer"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#111827]">{info.title}</p>
                    <p className="text-xs text-[#526070] mt-0.5">{info.description}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={publicSections[key]}
                    onChange={e => toggleSection(key, e.target.checked)}
                    className="h-5 w-5 accent-[#86152C] mt-0.5 shrink-0"
                  />
                </label>
              );
            })}
          </div>
        )}

        {activeTab === 'languages' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <p className="text-xs font-bold text-slate-800">Enabled Public Languages</p>
              <div className="flex flex-wrap gap-2">
                {SUPPORTED_FESTIVAL_LOCALES.map(loc => {
                  const meta = FESTIVAL_LOCALE_META[loc];
                  const active = enabledLocales.includes(loc);
                  return (
                    <label
                      key={loc}
                      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                        active ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={() => toggleLocaleEnabled(loc)}
                        className="sr-only"
                      />
                      <span>{meta.label} ({meta.nativeLabel})</span>
                    </label>
                  );
                })}
              </div>

              <label className="block space-y-1 max-w-xs">
                <span className="text-xs font-semibold text-slate-700">Default Public Language</span>
                <select
                  value={defaultLocale}
                  onChange={e => {
                    setDefaultLocale(e.target.value as FestivalLocale);
                    setSaved(false);
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                >
                  {enabledLocales.map(loc => (
                    <option key={loc} value={loc}>
                      {FESTIVAL_LOCALE_META[loc].label} ({FESTIVAL_LOCALE_META[loc].nativeLabel})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800">Localized Text Overrides</span>
                <div className="flex gap-1">
                  {SUPPORTED_FESTIVAL_LOCALES.map(loc => (
                    <button
                      key={loc}
                      type="button"
                      onClick={() => setEditingLocale(loc)}
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                        editingLocale === loc
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {FESTIVAL_LOCALE_META[loc].nativeLabel}
                    </button>
                  ))}
                </div>
              </div>

              <div
                dir={FESTIVAL_LOCALE_META[editingLocale].dir}
                className="rounded-xl border border-slate-200 p-4 space-y-3 bg-white"
              >
                <Input
                  label={`Festival Name (${FESTIVAL_LOCALE_META[editingLocale].label})`}
                  value={localizedContent[editingLocale]?.festivalName || ''}
                  maxLength={100}
                  onChange={e => updateLocalizedField(editingLocale, 'festivalName', e.target.value)}
                  placeholder={form.festivalName}
                />
                <Input
                  label={`Institution (${FESTIVAL_LOCALE_META[editingLocale].label})`}
                  value={localizedContent[editingLocale]?.institutionName || ''}
                  maxLength={150}
                  onChange={e => updateLocalizedField(editingLocale, 'institutionName', e.target.value)}
                  placeholder={form.institutionName}
                />
                <Input
                  label={`Location (${FESTIVAL_LOCALE_META[editingLocale].label})`}
                  value={localizedContent[editingLocale]?.location || ''}
                  maxLength={150}
                  onChange={e => updateLocalizedField(editingLocale, 'location', e.target.value)}
                  placeholder={form.location || form.institutionName}
                />
                <Input
                  label={`Tagline (${FESTIVAL_LOCALE_META[editingLocale].label})`}
                  value={localizedContent[editingLocale]?.tagline || ''}
                  maxLength={200}
                  onChange={e => updateLocalizedField(editingLocale, 'tagline', e.target.value)}
                  placeholder={form.tagline}
                />
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider mb-1 text-slate-700">
                    Hero Description ({FESTIVAL_LOCALE_META[editingLocale].label})
                  </label>
                  <textarea
                    rows={2}
                    maxLength={300}
                    value={localizedContent[editingLocale]?.heroBannerText || ''}
                    onChange={e => updateLocalizedField(editingLocale, 'heroBannerText', e.target.value)}
                    placeholder={form.heroBannerText}
                    className="w-full rounded-lg border border-[#E1E7EF] px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
        </form>
        )}
      </div>
    </Modal>
  );
}
