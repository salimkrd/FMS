'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  buildWidgetAnimationStyle,
  resolveWidgetLocalizedText,
} from '@/domain/publicI18n';
import { resolveGoogleFontFamily } from '@/domain/festivalFonts';
import { parseSafeVideoEmbedUrl } from '@/domain/platformConfig';
import type {
  FestivalLocale,
  ThemeBuilderSection,
  ThemeBuilderSectionPlacement,
  ThemeBuilderWidget,
} from '@/types/fest';
import { ArrowDown, ArrowRight, ArrowUp, Copy, ImagePlus, Play, Plus, Trash2 } from 'lucide-react';

interface ElementorSectionRendererProps {
  sections?: ThemeBuilderSection[];
  placement: ThemeBuilderSectionPlacement;
  locale: FestivalLocale;
  animationEpoch?: number;
  previewDevice?: 'desktop' | 'tablet' | 'mobile';
  isEditMode?: boolean;
  selectedSectionId?: string | null;
  selectedWidgetId?: string | null;
  onSelectSection?: (sectionId: string) => void;
  onSelectWidget?: (sectionId: string, widgetId: string) => void;
  onMoveSection?: (sectionId: string, dir: 'up' | 'down') => void;
  onDuplicateSection?: (sectionId: string) => void;
  onDeleteSection?: (sectionId: string) => void;
  onQuickAddWidget?: (sectionId: string, type: ThemeBuilderWidget['type']) => void;
}

const FONT_SIZE_CLASS: Record<NonNullable<ThemeBuilderWidget['fontSize']>, string> = {
  xs: 'text-xs',
  sm: 'text-sm',
  base: 'text-base',
  lg: 'text-lg',
  xl: 'text-xl',
  '2xl': 'text-2xl',
  '3xl': 'text-3xl',
  '4xl': 'text-4xl sm:text-5xl',
};

const FONT_WEIGHT_CLASS: Record<NonNullable<ThemeBuilderWidget['fontWeight']>, string> = {
  '400': 'font-normal',
  '600': 'font-semibold',
  '700': 'font-bold',
  '800': 'font-extrabold',
};

const ALIGN_CLASS: Record<NonNullable<ThemeBuilderWidget['align']>, string> = {
  left: 'text-left items-start justify-start',
  center: 'text-center items-center justify-center',
  right: 'text-right items-end justify-end',
};

const WIDGET_PAD_CLASS: Record<NonNullable<ThemeBuilderWidget['padding']>, string> = {
  none: 'p-0',
  sm: 'p-2',
  md: 'p-4',
  lg: 'p-6',
};

const RADIUS_CLASS: Record<NonNullable<ThemeBuilderWidget['borderRadius']>, string> = {
  none: 'rounded-none',
  md: 'rounded-lg',
  xl: 'rounded-2xl',
  full: 'rounded-full',
};

const SECTION_PAD_CLASS: Record<NonNullable<ThemeBuilderSection['padding']>, string> = {
  sm: 'p-3 sm:p-4',
  md: 'p-5 sm:p-7',
  lg: 'p-7 sm:p-10',
};

const SECTION_RADIUS_CLASS: Record<NonNullable<ThemeBuilderSection['borderRadius']>, string> = {
  none: 'rounded-none',
  md: 'rounded-lg',
  xl: 'rounded-2xl',
  '2xl': 'rounded-3xl',
};

const SECTION_GAP_CLASS: Record<NonNullable<ThemeBuilderSection['gap']>, string> = {
  sm: 'gap-3',
  md: 'gap-5',
  lg: 'gap-8',
};

const SECTION_MAX_WIDTH_CLASS: Record<NonNullable<ThemeBuilderSection['maxWidth']>, string> = {
  narrow: 'max-w-3xl',
  medium: 'max-w-5xl',
  wide: 'max-w-[1440px]',
  full: 'max-w-none',
};

function CountdownWidget({
  targetDate,
  label,
  textColor,
  borderColor,
  backgroundColor,
  fontFamily,
  borderRadiusClass,
}: {
  targetDate?: string;
  label?: string;
  textColor?: string;
  borderColor?: string;
  backgroundColor?: string;
  fontFamily?: string;
  borderRadiusClass: string;
}) {
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    if (!targetDate) return;
    const initial = window.setTimeout(() => setNowMs(Date.now()), 0);
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, [targetDate]);

  const targetMs = targetDate
    ? Date.parse(targetDate.includes('T') ? targetDate : `${targetDate}T09:00:00`)
    : NaN;
  const diff = nowMs !== null && Number.isFinite(targetMs) ? Math.max(0, targetMs - nowMs) : 0;
  const boxes = [
    ['Days', Math.floor(diff / 86400000)],
    ['Hours', Math.floor((diff % 86400000) / 3600000)],
    ['Mins', Math.floor((diff % 3600000) / 60000)],
    ['Secs', Math.floor((diff % 60000) / 1000)],
  ];

  return (
    <div
      className={`w-full max-w-md border p-4 text-center ${borderRadiusClass}`}
      style={{
        backgroundColor: backgroundColor || 'rgba(0,0,0,0.28)',
        borderColor: borderColor || 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.35)',
        color: textColor || 'var(--fest-text, #FFF8EE)',
        ...(fontFamily ? { fontFamily } : {}),
      }}
    >
      {label && (
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] opacity-80 mb-3">
          {label}
        </p>
      )}
      <div className="grid grid-cols-4 gap-2 tabular-nums">
        {boxes.map(([unit, val]) => (
          <div key={String(unit)} className="rounded-lg border border-current/15 bg-black/25 py-2.5 px-1">
            <span className="block text-xl sm:text-2xl font-extrabold leading-none" style={{ color: 'var(--fest-accent, #FDBF0F)' }}>
              {String(val).padStart(2, '0')}
            </span>
            <span className="mt-1 block text-[10px] uppercase tracking-wider opacity-70">{unit}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function RevealSectionWrapper({
  id,
  animateOnScroll,
  isEditMode,
  className,
  onClick,
  children,
}: {
  id?: string;
  animateOnScroll?: boolean;
  isEditMode: boolean;
  className: string;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    if (!animateOnScroll || isEditMode || revealed) return;
    if (
      typeof window === 'undefined' ||
      typeof IntersectionObserver === 'undefined' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      const id = globalThis.setTimeout(() => setRevealed(true), 0);
      return () => globalThis.clearTimeout(id);
    }
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [animateOnScroll, isEditMode, revealed]);

  const shouldHideBeforeReveal = Boolean(animateOnScroll && !isEditMode && !revealed);

  return (
    <div
      id={id}
      ref={ref}
      onClick={onClick}
      className={`${className} ${
        animateOnScroll && !isEditMode
          ? `transition-all duration-700 ease-out ${
              shouldHideBeforeReveal ? 'opacity-0 translate-y-6' : 'opacity-100 translate-y-0'
            }`
          : ''
      }`}
    >
      {children}
    </div>
  );
}

export function ElementorSectionRenderer({
  sections,
  placement,
  locale,
  animationEpoch = 0,
  previewDevice,
  isEditMode = false,
  selectedSectionId,
  selectedWidgetId,
  onSelectSection,
  onSelectWidget,
  onMoveSection,
  onDuplicateSection,
  onDeleteSection,
  onQuickAddWidget,
}: ElementorSectionRendererProps) {
  const filtered = (sections || []).filter(
    sec => sec.placement === placement && (isEditMode || sec.visible !== false)
  );

  if (filtered.length === 0) return null;

  const isHeroSlot = placement === 'hero-right';

  return (
    <div className={isHeroSlot ? 'w-full space-y-4' : 'w-full space-y-5'}>
      {filtered.map((section) => {
        const isSectionSelected = isEditMode && selectedSectionId === section.id && !selectedWidgetId;
        const colClass =
          previewDevice === 'mobile'
            ? 'grid-cols-1'
            : section.columns === 3
              ? 'grid-cols-1 md:grid-cols-3'
              : section.columns === 2
                ? 'grid-cols-1 md:grid-cols-2'
                : 'grid-cols-1';

        return (
          <RevealSectionWrapper
            key={`${section.id}-${animationEpoch}`}
            id={`builder-sec-${section.id}`}
            animateOnScroll={section.animateOnScroll}
            isEditMode={isEditMode}
            className={`relative group ${
              isHeroSlot
                ? 'w-full'
                : `${SECTION_MAX_WIDTH_CLASS[section.maxWidth || 'wide']} mx-auto px-4 sm:px-6 lg:px-8`
            } ${section.visible === false && isEditMode ? 'opacity-45' : ''}`}
            onClick={(e) => {
              if (!isEditMode) return;
              e.stopPropagation();
              onSelectSection?.(section.id);
            }}
          >
            {isEditMode && (
              <div
                className={`mb-1.5 flex items-center justify-between gap-2 rounded-t-lg px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition ${
                  isSectionSelected
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-slate-800/90 text-slate-200 border border-slate-700'
                }`}
              >
                <span className="truncate">Container: {section.title}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    title="Move Up"
                    onClick={(e) => {
                      e.stopPropagation();
                      onMoveSection?.(section.id, 'up');
                    }}
                    className="rounded p-0.5 hover:bg-black/20 cursor-pointer"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    title="Move Down"
                    onClick={(e) => {
                      e.stopPropagation();
                      onMoveSection?.(section.id, 'down');
                    }}
                    className="rounded p-0.5 hover:bg-black/20 cursor-pointer"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    title="Duplicate Section"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDuplicateSection?.(section.id);
                    }}
                    className="rounded p-0.5 hover:bg-black/20 cursor-pointer"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    title="Delete Section"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteSection?.(section.id);
                    }}
                    className="rounded p-0.5 hover:bg-red-500/80 hover:text-white cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            )}

            <div
              className={`grid ${colClass} ${SECTION_PAD_CLASS[section.padding || 'md']} ${
                SECTION_RADIUS_CLASS[section.borderRadius || 'xl']
              } ${SECTION_GAP_CLASS[section.gap || 'md']} ${section.borderColor ? 'border' : ''} ${
                isEditMode
                  ? isSectionSelected
                    ? 'ring-2 ring-sky-400 cursor-pointer'
                    : 'border border-dashed border-white/25 hover:border-sky-400/70 cursor-pointer'
                  : ''
              }`}
              style={{
                color: section.textColor || undefined,
                borderColor: section.borderColor || undefined,
                ...(section.backgroundColor && section.gradientEndColor
                  ? {
                      backgroundImage: `linear-gradient(155deg, ${section.backgroundColor} 0%, ${section.gradientEndColor} 100%)`,
                    }
                  : section.backgroundImageUrl
                    ? {
                        backgroundColor: section.backgroundColor || 'transparent',
                        backgroundImage: `url("${section.backgroundImageUrl}")`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                      }
                    : {
                        backgroundColor: section.backgroundColor || 'transparent',
                      }),
              }}
            >
              {section.widgets.length === 0 && isEditMode ? (
                <div className="col-span-full flex flex-wrap items-center justify-center gap-2 rounded-xl border border-dashed border-white/25 bg-black/25 p-6 text-xs text-white/70">
                  <span>Empty Container — Add an Element:</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onQuickAddWidget?.(section.id, 'image');
                    }}
                    className="inline-flex items-center gap-1 rounded-md bg-sky-500 px-2.5 py-1 font-bold text-slate-950 cursor-pointer"
                  >
                    <ImagePlus className="h-3.5 w-3.5" /> Image
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onQuickAddWidget?.(section.id, 'text');
                    }}
                    className="inline-flex items-center gap-1 rounded-md bg-amber-400 px-2.5 py-1 font-bold text-slate-950 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Extra Text
                  </button>
                </div>
              ) : (
                section.widgets
                  .filter(w => isEditMode || w.visible !== false)
                  .map((widget) => {
                    const isWidgetSelected = isEditMode && selectedWidgetId === widget.id;
                    const animStyle = buildWidgetAnimationStyle(widget.animation);
                    const alignCls = ALIGN_CLASS[widget.align || 'center'];
                    const padCls = WIDGET_PAD_CLASS[widget.padding || 'sm'];
                    const contentText = resolveWidgetLocalizedText(widget, locale);

                    return (
                      <div
                        key={`${widget.id}-${animationEpoch}`}
                        data-builder-widget="true"
                        onClick={(e) => {
                          if (!isEditMode) return;
                          e.stopPropagation();
                          onSelectWidget?.(section.id, widget.id);
                        }}
                        style={{
                          ...animStyle,
                          backgroundColor:
                            widget.type === 'heading' || widget.type === 'text'
                              ? widget.backgroundColor || undefined
                              : undefined,
                        }}
                        className={`relative min-w-0 max-w-full flex flex-col ${alignCls} ${padCls} ${
                          RADIUS_CLASS[widget.borderRadius || 'md']
                        } ${widget.visible === false && isEditMode ? 'opacity-40' : ''} ${
                          isEditMode
                            ? isWidgetSelected
                              ? 'ring-2 ring-pink-400 bg-pink-500/5 cursor-pointer'
                              : 'hover:ring-1 hover:ring-pink-400/70 cursor-pointer'
                            : ''
                        }`}
                      >
                        {isEditMode && isWidgetSelected && (
                          <span className="absolute -top-2.5 left-2 rounded bg-pink-500 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white shadow">
                            {widget.type}
                          </span>
                        )}

                        {widget.type === 'heading' && (() => {
                          const Tag = widget.headingTag || 'h2';
                          const widgetFont = widget.fontFamily
                            ? resolveGoogleFontFamily(widget.fontFamily, '')
                            : '';
                          const baseColor = widget.textColor || section.textColor || 'var(--fest-section-heading, #FFFFFF)';
                          const gradientStyle: React.CSSProperties = widget.textGradient
                            ? {
                                backgroundImage: `linear-gradient(90deg, ${baseColor}, ${widget.borderColor || 'var(--fest-accent, #FDBF0F)'})`,
                                WebkitBackgroundClip: 'text',
                                WebkitTextFillColor: 'transparent',
                                color: 'transparent',
                              }
                            : { color: baseColor };
                          return (
                            <Tag
                              data-builder-text="true"
                              className={`${FONT_SIZE_CLASS[widget.fontSize || '2xl']} ${
                                FONT_WEIGHT_CLASS[widget.fontWeight || '800']
                              } max-w-full break-words [overflow-wrap:anywhere] leading-tight tracking-tight`}
                              style={{
                                ...gradientStyle,
                                ...(widgetFont ? { fontFamily: widgetFont } : {}),
                              }}
                            >
                              {contentText || 'Custom Heading'}
                            </Tag>
                          );
                        })()}

                        {widget.type === 'text' && (() => {
                          const baseColor = widget.textColor || section.textColor || 'var(--fest-section-body, #F2F3E6)';
                          const gradientStyle: React.CSSProperties = widget.textGradient
                            ? {
                                backgroundImage: `linear-gradient(90deg, ${baseColor}, ${widget.borderColor || 'var(--fest-accent, #FDBF0F)'})`,
                                WebkitBackgroundClip: 'text',
                                WebkitTextFillColor: 'transparent',
                                color: 'transparent',
                              }
                            : { color: baseColor };
                          return (
                            <p
                              data-builder-text="true"
                              className={`${FONT_SIZE_CLASS[widget.fontSize || 'base']} ${
                                FONT_WEIGHT_CLASS[widget.fontWeight || '400']
                              } max-w-full break-words [overflow-wrap:anywhere] leading-relaxed whitespace-pre-line`}
                              style={{
                                ...gradientStyle,
                                ...(widget.fontFamily
                                  ? { fontFamily: resolveGoogleFontFamily(widget.fontFamily, '') || undefined }
                                  : {}),
                              }}
                            >
                              {contentText || 'Extra festival text block'}
                            </p>
                          );
                        })()}

                        {widget.type === 'image' && (
                          widget.imageUrl ? (
                            <img
                              src={widget.imageUrl}
                              alt={widget.imageAlt || 'Festival artwork'}
                              style={{
                                width: `${widget.imageWidthPct ?? 100}%`,
                                maxHeight: `${widget.imageMaxHeightPx ?? 360}px`,
                                objectFit: widget.objectFit || 'contain',
                              }}
                              className={`${RADIUS_CLASS[widget.borderRadius || 'xl']} ${
                                widget.dropShadow ? 'drop-shadow-[0_14px_30px_rgba(0,0,0,0.45)]' : ''
                              } select-none`}
                            />
                          ) : (
                            <div className="flex h-36 w-full items-center justify-center rounded-xl border border-dashed border-white/30 bg-black/25 text-xs text-white/60">
                              Upload or select an image in the Inspector
                            </div>
                          )
                        )}

                        {widget.type === 'button' && (() => {
                          const variant = widget.buttonVariant || 'solid';
                          const widgetFont = widget.fontFamily
                            ? resolveGoogleFontFamily(widget.fontFamily, '')
                            : '';
                          const btnStyle: React.CSSProperties =
                            variant === 'outline'
                              ? {
                                  borderColor: widget.borderColor || widget.backgroundColor || 'var(--fest-accent, #FDBF0F)',
                                  color: widget.textColor || section.textColor || '#FFFFFF',
                                  ...(widgetFont ? { fontFamily: widgetFont } : {}),
                                }
                              : {
                                  backgroundColor: widget.backgroundColor || 'var(--fest-accent, #FDBF0F)',
                                  borderColor: widget.borderColor || widget.backgroundColor || 'var(--fest-accent, #FDBF0F)',
                                  color: widget.textColor || '#1A080B',
                                  boxShadow:
                                    variant === 'glow'
                                      ? '0 0 24px rgba(var(--fest-accent-rgb, 253, 191, 15), 0.5)'
                                      : undefined,
                                  ...(widgetFont ? { fontFamily: widgetFont } : {}),
                                };
                          const label = contentText || 'Explore Now';
                          const targetHref = widget.href || '#results-directory';
                          const btnCls = `inline-flex items-center justify-center border-2 px-5 py-2.5 ${
                            FONT_SIZE_CLASS[widget.fontSize === 'base' ? 'sm' : widget.fontSize || 'sm']
                          } ${FONT_WEIGHT_CLASS[widget.fontWeight || '700']} uppercase tracking-wider ${
                            RADIUS_CLASS[widget.borderRadius || 'md']
                          }`;
                          if (isEditMode) {
                            return (
                              <span style={btnStyle} className={btnCls}>
                                {label}
                              </span>
                            );
                          }
                          return (
                            <Link
                              href={targetHref}
                              style={btnStyle}
                              className={`${btnCls} transition-transform hover:scale-[1.02]`}
                            >
                              {label}
                            </Link>
                          );
                        })()}

                        {widget.type === 'spacer' && (
                          <div style={{ height: `${widget.spacerHeightPx ?? 32}px`, width: '100%' }} />
                        )}

                        {widget.type === 'divider' && (
                          <div className="w-full py-2 flex items-center justify-center">
                            <div
                              className="h-px w-full opacity-45"
                              style={{
                                background: widget.textColor
                                  ? `linear-gradient(90deg, transparent, ${widget.textColor}, transparent)`
                                  : 'linear-gradient(90deg, transparent, var(--fest-accent, #FDBF0F), transparent)',
                              }}
                            />
                          </div>
                        )}

                        {widget.type === 'badge' && (
                          <span
                            className={`inline-flex items-center gap-2 border px-3.5 py-1.5 text-[11px] uppercase tracking-[0.18em] ${
                              FONT_WEIGHT_CLASS[widget.fontWeight || '700']
                            } ${RADIUS_CLASS[widget.borderRadius || 'full']}`}
                            style={{
                              backgroundColor: widget.backgroundColor || 'rgba(0,0,0,0.28)',
                              borderColor: widget.borderColor || 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.5)',
                              color: widget.textColor || 'var(--fest-accent, #FDBF0F)',
                              ...(widget.fontFamily
                                ? { fontFamily: resolveGoogleFontFamily(widget.fontFamily, '') || undefined }
                                : {}),
                            }}
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: widget.textColor || 'var(--fest-accent, #FDBF0F)' }}
                            />
                            <span>{contentText || widget.eyebrow || 'Featured Highlight'}</span>
                          </span>
                        )}

                        {widget.type === 'video' && (() => {
                          const parsedVideo = widget.videoUrl ? parseSafeVideoEmbedUrl(widget.videoUrl) : null;
                          return (
                            <div
                              className={`w-full overflow-hidden border ${RADIUS_CLASS[widget.borderRadius || 'xl']}`}
                              style={{
                                backgroundColor: widget.backgroundColor || 'rgba(0,0,0,0.32)',
                                borderColor: widget.borderColor || 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.35)',
                                color: widget.textColor || section.textColor || '#FFF8EE',
                              }}
                            >
                              {parsedVideo ? (
                                <div className="relative aspect-video w-full bg-black">
                                  <iframe
                                    src={parsedVideo.embedUrl}
                                    title={widget.videoTitle || contentText || 'Festival Video'}
                                    loading="lazy"
                                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                    allowFullScreen
                                    className="h-full w-full border-0"
                                  />
                                </div>
                              ) : (
                                <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 bg-black/40 p-4 text-center text-xs opacity-70">
                                  <Play className="h-7 w-7 opacity-80" />
                                  <span>Paste a YouTube or Vimeo link in the Inspector</span>
                                </div>
                              )}
                              {(widget.videoTitle || widget.videoBadge || widget.isLiveBadge || contentText) && (
                                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-white/10">
                                  <div className="flex items-center gap-2 min-w-0">
                                    {widget.isLiveBadge && (
                                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/50 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
                                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                        LIVE
                                      </span>
                                    )}
                                    <span className="truncate text-sm font-bold">
                                      {widget.videoTitle || contentText || 'Stage Stream'}
                                    </span>
                                  </div>
                                  {widget.videoBadge && (
                                    <span className="text-[11px] font-semibold uppercase tracking-wider opacity-75">
                                      {widget.videoBadge}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        {widget.type === 'feature-card' && (() => {
                          const isHorizontal = widget.cardLayout === 'horizontal';
                          const cardFont = widget.fontFamily ? resolveGoogleFontFamily(widget.fontFamily, '') : '';
                          const titleColor = widget.textColor || section.textColor || 'var(--fest-card-text, #FFF8EE)';
                          return (
                            <article
                              className={`w-full overflow-hidden border transition-colors ${
                                RADIUS_CLASS[widget.borderRadius || 'xl']
                              } ${isHorizontal ? 'grid grid-cols-1 sm:grid-cols-[200px_1fr]' : 'flex flex-col'} ${
                                widget.dropShadow ? 'shadow-xl' : ''
                              }`}
                              style={{
                                backgroundColor: widget.backgroundColor || 'var(--fest-card, rgba(255,255,255,0.04))',
                                borderColor: widget.borderColor || 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.35)',
                                color: titleColor,
                                ...(cardFont ? { fontFamily: cardFont } : {}),
                              }}
                            >
                              {widget.imageUrl && (
                                <div className={isHorizontal ? 'h-44 sm:h-full w-full overflow-hidden bg-black/30' : 'aspect-video w-full overflow-hidden bg-black/30'}>
                                  <img
                                    src={widget.imageUrl}
                                    alt={widget.imageAlt || contentText || 'Feature media'}
                                    className="h-full w-full object-cover"
                                  />
                                </div>
                              )}
                              <div className="flex flex-col justify-between gap-3 p-4 sm:p-5 text-left">
                                <div className="space-y-1.5">
                                  {widget.eyebrow && (
                                    <span
                                      className="inline-block text-[11px] font-extrabold uppercase tracking-[0.18em]"
                                      style={{ color: 'var(--fest-accent, #FDBF0F)' }}
                                    >
                                      {widget.eyebrow}
                                    </span>
                                  )}
                                  <h3 data-builder-text="true" className="text-base sm:text-lg font-extrabold leading-snug">
                                    {widget.subtitle || widget.videoTitle || 'Featured Stage / Bulletin Title'}
                                  </h3>
                                  {contentText && (
                                    <p className="text-xs sm:text-sm opacity-80 leading-relaxed whitespace-pre-line">
                                      {contentText}
                                    </p>
                                  )}
                                </div>
                                {widget.href && (
                                  <div className="pt-1">
                                    {isEditMode ? (
                                      <span
                                        className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider"
                                        style={{ color: 'var(--fest-accent, #FDBF0F)' }}
                                      >
                                        <span>{widget.ctaLabel || 'Read More'}</span>
                                        <ArrowRight className="h-3.5 w-3.5" />
                                      </span>
                                    ) : (
                                      <Link
                                        href={widget.href}
                                        className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider hover:underline"
                                        style={{ color: 'var(--fest-accent, #FDBF0F)' }}
                                      >
                                        <span>{widget.ctaLabel || 'Read More'}</span>
                                        <ArrowRight className="h-3.5 w-3.5" />
                                      </Link>
                                    )}
                                  </div>
                                )}
                              </div>
                            </article>
                          );
                        })()}

                        {widget.type === 'countdown' && (
                          <CountdownWidget
                            targetDate={widget.targetDate}
                            label={widget.countdownLabel || contentText}
                            textColor={widget.textColor || section.textColor}
                            borderColor={widget.borderColor}
                            backgroundColor={widget.backgroundColor}
                            fontFamily={widget.fontFamily ? resolveGoogleFontFamily(widget.fontFamily, '') : undefined}
                            borderRadiusClass={RADIUS_CLASS[widget.borderRadius || 'xl']}
                          />
                        )}
                      </div>
                    );
                  })
              )}
            </div>
          </RevealSectionWrapper>
        );
      })}
    </div>
  );
}
