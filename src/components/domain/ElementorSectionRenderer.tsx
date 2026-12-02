'use client';

import React from 'react';
import Link from 'next/link';
import {
  buildWidgetAnimationStyle,
  resolveWidgetLocalizedText,
} from '@/domain/publicI18n';
import { resolveGoogleFontFamily } from '@/domain/festivalFonts';
import type {
  FestivalLocale,
  ThemeBuilderSection,
  ThemeBuilderSectionPlacement,
  ThemeBuilderWidget,
} from '@/types/fest';
import { ArrowDown, ArrowUp, Copy, ImagePlus, Plus, Trash2 } from 'lucide-react';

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
          <div
            key={`${section.id}-${animationEpoch}`}
            className={`relative group ${
              isHeroSlot ? 'w-full' : 'max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8'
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
              } ${SECTION_GAP_CLASS[section.gap || 'md']} ${
                isEditMode
                  ? isSectionSelected
                    ? 'ring-2 ring-sky-400 cursor-pointer'
                    : 'border border-dashed border-white/25 hover:border-sky-400/70 cursor-pointer'
                  : ''
              }`}
              style={{
                backgroundColor: section.backgroundColor || 'transparent',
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
                          backgroundColor: widget.backgroundColor || undefined,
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
                          return (
                            <Tag
                              className={`${FONT_SIZE_CLASS[widget.fontSize || '2xl']} ${
                                FONT_WEIGHT_CLASS[widget.fontWeight || '800']
                              } max-w-full break-words [overflow-wrap:anywhere] leading-tight tracking-tight`}
                              style={{
                                color: widget.textColor || '#FFFFFF',
                                ...(widgetFont ? { fontFamily: widgetFont } : {}),
                              }}
                            >
                              {contentText || 'Custom Heading'}
                            </Tag>
                          );
                        })()}

                        {widget.type === 'text' && (
                          <p
                            className={`${FONT_SIZE_CLASS[widget.fontSize || 'base']} ${
                              FONT_WEIGHT_CLASS[widget.fontWeight || '400']
                            } max-w-full break-words [overflow-wrap:anywhere] leading-relaxed whitespace-pre-line`}
                            style={{
                              color: widget.textColor || '#F2F3E6',
                              ...(widget.fontFamily
                                ? { fontFamily: resolveGoogleFontFamily(widget.fontFamily, '') || undefined }
                                : {}),
                            }}
                          >
                            {contentText || 'Extra festival text block'}
                          </p>
                        )}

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
                                  borderColor: widget.backgroundColor || 'var(--fest-accent, #FDBF0F)',
                                  color: widget.textColor || '#FFFFFF',
                                  ...(widgetFont ? { fontFamily: widgetFont } : {}),
                                }
                              : {
                                  backgroundColor: widget.backgroundColor || 'var(--fest-accent, #FDBF0F)',
                                  color: widget.textColor || '#1A080B',
                                  boxShadow:
                                    variant === 'glow'
                                      ? '0 0 24px rgba(var(--fest-accent-rgb, 253, 191, 15), 0.5)'
                                      : undefined,
                                  ...(widgetFont ? { fontFamily: widgetFont } : {}),
                                };
                          const label = contentText || 'Explore Now';
                          const targetHref = widget.href || '#results-directory';
                          if (isEditMode) {
                            return (
                              <span
                                style={btnStyle}
                                className={`inline-flex items-center justify-center border-2 px-5 py-2.5 text-xs sm:text-sm font-bold uppercase tracking-wider ${
                                  RADIUS_CLASS[widget.borderRadius || 'md']
                                }`}
                              >
                                {label}
                              </span>
                            );
                          }
                          return (
                            <Link
                              href={targetHref}
                              style={btnStyle}
                              className={`inline-flex items-center justify-center border-2 px-5 py-2.5 text-xs sm:text-sm font-bold uppercase tracking-wider transition-transform hover:scale-[1.02] ${
                                RADIUS_CLASS[widget.borderRadius || 'md']
                              }`}
                            >
                              {label}
                            </Link>
                          );
                        })()}

                        {widget.type === 'spacer' && (
                          <div style={{ height: `${widget.spacerHeightPx ?? 32}px`, width: '100%' }} />
                        )}
                      </div>
                    );
                  })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
