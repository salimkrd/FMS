'use client';

import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  Image as ImageIcon,
  Languages,
  LayoutTemplate,
  Palette,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  Type,
} from 'lucide-react';
import { RevealSection } from './RevealSection';
import styles from './landing.module.css';

type ThemePresetKey = 'royal' | 'emerald' | 'indigo';

const PUBLIC_THEME_PRESETS: Record<
  ThemePresetKey,
  {
    name: string;
    festTitle: string;
    subtitle: string;
    dotColor: string;
    bannerClass: string;
    pillClass: string;
    accentText: string;
  }
> = {
  royal: {
    name: 'Maroon & Gold',
    festTitle: 'School Kalolsavam & Arts Fest',
    subtitle: 'Campus Arts & Literary Festival',
    dotColor: 'bg-[#BE123C]',
    bannerClass: 'from-[#FFE4E6] via-[#FFF1F2] to-[#FEF3C7] border-[#FECDD3]',
    pillClass: 'bg-[#BE123C] text-white',
    accentText: 'text-[#9F1239]',
  },
  emerald: {
    name: 'Emerald Youth',
    festTitle: 'Kalolsavam Fest',
    subtitle: 'Inter-College Cultural Showcase',
    dotColor: 'bg-[#0D9488]',
    bannerClass: 'from-[#CCFBF1] via-[#ECFDF5] to-[#E0F2FE] border-[#99F6E4]',
    pillClass: 'bg-[#0D9488] text-white',
    accentText: 'text-[#0F766E]',
  },
  indigo: {
    name: 'Royal Indigo',
    festTitle: 'Radiance Arts Meet',
    subtitle: 'Annual Stage & Literary Edition',
    dotColor: 'bg-[#4F46E5]',
    bannerClass: 'from-[#E0E7FF] via-[#EEF2FF] to-[#F3E8FF] border-[#C7D2FE]',
    pillClass: 'bg-[#4F46E5] text-white',
    accentText: 'text-[#3730A3]',
  },
};

const BUILDER_SECTIONS = [
  { id: 'standings', label: 'Team Standings', icon: Trophy },
  { id: 'results', label: 'Live Results', icon: Award },
  { id: 'posters', label: 'Winner Posters', icon: Sparkles },
  { id: 'gallery', label: 'Photo Gallery', icon: ImageIcon },
] as const;

export function PublicPageBuilderShowcase() {
  const [preset, setPreset] = useState<ThemePresetKey>('royal');
  const [enabledSections, setEnabledSections] = useState<Record<string, boolean>>({
    standings: true,
    results: true,
    posters: true,
    gallery: true,
  });

  const activeTheme = PUBLIC_THEME_PRESETS[preset];

  const toggleSection = (id: string) => {
    setEnabledSections((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      if (!Object.values(next).some(Boolean)) return prev;
      return next;
    });
  };

  return (
    <section
      id="public-site"
      className={`scroll-mt-20 ${styles.tintedSectionMint} border-b border-[#BAE6FD] py-20 lg:py-28`}
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <RevealSection>
          <div className="rounded-3xl border border-[#BAE6FD] bg-gradient-to-br from-[#F8FAFF] via-[#F0F9FF] to-[#ECFDF8] p-7 sm:p-10 lg:p-12 shadow-[0_24px_60px_-26px_rgba(37,99,235,0.2)]">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-6">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DBEAFE] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
                  <LayoutTemplate className="h-3.5 w-3.5" aria-hidden="true" />
                  Custom Public Festival Website
                </span>
                <h2 className="mt-4 text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] leading-[1.13] text-balance">
                  Customizable Public Festival Pages Without Custom Code.
                </h2>
                <p className="mt-4 text-base leading-relaxed text-[#475569]">
                  Each festival edition includes a configurable public website tailored to your
                  institution. Customize brand colors, hero banners, typography, and English,
                  Malayalam, or Arabic public labels, and control which sections appear.
                </p>

                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { icon: Palette, text: 'Custom colors, logos & hero banners' },
                    { icon: SlidersHorizontal, text: 'Configurable page section visibility' },
                    { icon: Type, text: 'Curated festival & poster typography' },
                    { icon: Languages, text: 'English, Malayalam & Arabic public portals' },
                  ].map((feat) => {
                    const Icon = feat.icon;
                    return (
                      <div
                        key={feat.text}
                        className="flex items-center gap-2.5 rounded-xl border border-[#DCE4F7] bg-[#FFFFFF]/90 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-[#0F172A]"
                      >
                        <Icon className="h-4 w-4 text-[#4F46E5] shrink-0" aria-hidden="true" />
                        <span>{feat.text}</span>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-7 pt-6 border-t border-[#DCE4F7] space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                    Try Customizing the Live Preview:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(Object.keys(PUBLIC_THEME_PRESETS) as ThemePresetKey[]).map((key) => {
                      const item = PUBLIC_THEME_PRESETS[key];
                      const isActive = preset === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setPreset(key)}
                          className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold border transition-all cursor-pointer ${
                            isActive
                              ? 'bg-[#FFFFFF] border-[#4F46E5] text-[#0F172A] ring-2 ring-[#4F46E5]/20 shadow-xs'
                              : 'bg-[#F1F5FF] border-[#DCE4F7] text-[#475569] hover:bg-[#FFFFFF]'
                          }`}
                        >
                          <span className={`h-2.5 w-2.5 rounded-full ${item.dotColor}`} aria-hidden="true" />
                          {item.name}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {BUILDER_SECTIONS.map((sec) => {
                      const active = enabledSections[sec.id];
                      return (
                        <button
                          key={sec.id}
                          type="button"
                          onClick={() => toggleSection(sec.id)}
                          aria-pressed={active}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border transition-all cursor-pointer ${
                            active
                              ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                              : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#94A3B8] line-through'
                          }`}
                        >
                          <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                          {sec.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="rounded-3xl border border-[#C7D2FE] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_24px_56px_-22px_rgba(79,70,229,0.26)]">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
                    <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#FDA4AF]" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#FCD34D]" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#6EE7B7]" />
                    </div>
                    <span className="min-w-0 max-w-full truncate rounded-full bg-[#F1F5FF] border border-[#DCE4F7] px-3 py-1 text-[11px] font-semibold text-[#475569]">
                      www.festio.site / your-fest
                    </span>
                    <span className="shrink-0 whitespace-nowrap text-[10px] font-bold text-[#0D9488] bg-[#CCFBF1] px-2 py-0.5 rounded-full">
                      Theme Builder
                    </span>
                  </div>

                  <div
                    className={`mt-4 rounded-2xl border bg-gradient-to-br ${activeTheme.bannerClass} p-5 transition-all duration-300`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${activeTheme.pillClass}`}>
                        Official Public Portal
                      </span>
                      <span className={`text-[11px] font-semibold ${activeTheme.accentText}`}>
                        Live Edition
                      </span>
                    </div>
                    <h3 className="mt-3 text-xl font-bold text-[#0F172A]">{activeTheme.festTitle}</h3>
                    <p className={`text-xs font-medium mt-0.5 ${activeTheme.accentText}`}>
                      {activeTheme.subtitle}
                    </p>
                  </div>

                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {BUILDER_SECTIONS.filter((sec) => enabledSections[sec.id]).map((sec) => {
                      const Icon = sec.icon;
                      return (
                        <div
                          key={sec.id}
                          className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFF] p-3.5 flex items-center gap-3 transition-all duration-200"
                        >
                          <span
                            className={`h-9 w-9 rounded-xl inline-flex items-center justify-center shrink-0 ${activeTheme.pillClass}`}
                          >
                            <Icon className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <div>
                            <p className="text-xs font-bold text-[#0F172A]">{sec.label}</p>
                            <p className="text-[11px] text-[#475569]">Visible on public page</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </RevealSection>
      </div>
    </section>
  );
}
