'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  buildResponsiveBoxStyle,
  buildWidgetAnimationStyle,
  getDeviceHideAttrs,
  isHiddenOnDevice,
  resolveResponsivePosition,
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
  onUpdateWidgetPosition?: (
    sectionId: string,
    widgetId: string,
    patch: { offsetX?: number; offsetY?: number; posX?: number; posY?: number }
  ) => void;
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

const SECTION_PAD_CLASS_MOBILE: Record<NonNullable<ThemeBuilderSection['padding']>, string> = {
  sm: 'p-3',
  md: 'p-5',
  lg: 'p-7',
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
  ...dataAttrs
}: {
  id?: string;
  animateOnScroll?: boolean;
  isEditMode: boolean;
  className: string;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  children: React.ReactNode;
  'data-desk-hide'?: 'true';
  'data-tab-hide'?: 'true';
  'data-mob-hide'?: 'true';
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
      {...dataAttrs}
      className={`${className} ${
        animateOnScroll && !isEditMode && shouldHideBeforeReveal
          ? 'transition-all duration-700 ease-out opacity-0 translate-y-6'
          : animateOnScroll && !isEditMode
            ? 'transition-opacity duration-700 ease-out opacity-100'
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
  onUpdateWidgetPosition,
}: ElementorSectionRendererProps) {
  const dragSuppressClickRef = useRef(false);
  const filtered = (sections || []).filter(
    sec => sec.placement === placement && (isEditMode || sec.visible !== false)
  );

  if (filtered.length === 0) return null;

  const isHeroSlot = placement === 'hero-right';

  return (
    <div className={isHeroSlot ? 'w-full space-y-4' : 'w-full space-y-5'}>
      {filtered.map((section) => {
        const activeBaseWidgets = section.widgets.filter(w => isEditMode || w.visible !== false);
        const visibleOnPreview = previewDevice
          ? activeBaseWidgets.filter(w => !isHiddenOnDevice(w, previewDevice))
          : activeBaseWidgets;
        if (isEditMode && previewDevice && isHiddenOnDevice(section, previewDevice)) {
          return null;
        }
        const deskAllWidgetsHidden =
          activeBaseWidgets.length > 0 && activeBaseWidgets.every(w => Boolean(w.hideOnDesktop));
        const tabAllWidgetsHidden =
          activeBaseWidgets.length > 0 && activeBaseWidgets.every(w => Boolean(w.hideOnTablet));
        const mobAllWidgetsHidden =
          activeBaseWidgets.length > 0 && activeBaseWidgets.every(w => Boolean(w.hideOnMobile));
        const effectiveHideAttrs = getDeviceHideAttrs({
          hideOnDesktop: Boolean(section.hideOnDesktop) || deskAllWidgetsHidden,
          hideOnTablet: Boolean(section.hideOnTablet) || tabAllWidgetsHidden,
          hideOnMobile: Boolean(section.hideOnMobile) || mobAllWidgetsHidden,
        });
        if (isEditMode && previewDevice && activeBaseWidgets.length > 0 && visibleOnPreview.length === 0) {
          return null;
        }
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
            {...(!isEditMode ? effectiveHideAttrs : {})}
            className={`relative group ${
              isHeroSlot
                ? 'w-full'
                : `${SECTION_MAX_WIDTH_CLASS[section.maxWidth || 'wide']} mx-auto ${
                    previewDevice === 'mobile' ? 'px-4' : 'px-4 sm:px-6 lg:px-8'
                  }`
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

            {(() => {
              const visibleWidgets = section.widgets.filter(w => isEditMode || w.visible !== false);
              const deviceVisibleWidgets = previewDevice
                ? visibleWidgets.filter(w => !isHiddenOnDevice(w, previewDevice))
                : visibleWidgets;
              const hasFreeWidgets = deviceVisibleWidgets.some(
                w => resolveResponsivePosition(w, previewDevice).positionMode === 'free'
              );
              const allFreeWidgets =
                deviceVisibleWidgets.length > 0 &&
                deviceVisibleWidgets.every(
                  w => resolveResponsivePosition(w, previewDevice).positionMode === 'free'
                );
              const secRes = resolveResponsivePosition(section, previewDevice);
              const hasAnyCustomPad =
                section.padTopPx !== undefined ||
                section.padBottomPx !== undefined ||
                section.padLeftPx !== undefined ||
                section.padRightPx !== undefined ||
                section.responsiveOverrides?.tablet?.padTopPx !== undefined ||
                section.responsiveOverrides?.tablet?.padBottomPx !== undefined ||
                section.responsiveOverrides?.tablet?.padLeftPx !== undefined ||
                section.responsiveOverrides?.tablet?.padRightPx !== undefined ||
                section.responsiveOverrides?.mobile?.padTopPx !== undefined ||
                section.responsiveOverrides?.mobile?.padBottomPx !== undefined ||
                section.responsiveOverrides?.mobile?.padLeftPx !== undefined ||
                section.responsiveOverrides?.mobile?.padRightPx !== undefined;

              const previewPadStyle: React.CSSProperties =
                previewDevice &&
                (secRes.padTopPx !== undefined ||
                  secRes.padBottomPx !== undefined ||
                  secRes.padLeftPx !== undefined ||
                  secRes.padRightPx !== undefined)
                  ? {
                      ...(secRes.padTopPx !== undefined
                        ? secRes.padTopPx < 0
                          ? { paddingTop: '0px', marginTop: `${secRes.padTopPx}px` }
                          : { paddingTop: `${secRes.padTopPx}px` }
                        : {}),
                      ...(secRes.padBottomPx !== undefined
                        ? secRes.padBottomPx < 0
                          ? { paddingBottom: '0px', marginBottom: `${secRes.padBottomPx}px` }
                          : { paddingBottom: `${secRes.padBottomPx}px` }
                        : {}),
                      ...(secRes.padLeftPx !== undefined
                        ? secRes.padLeftPx < 0
                          ? { paddingLeft: '0px', marginLeft: `${secRes.padLeftPx}px` }
                          : { paddingLeft: `${secRes.padLeftPx}px` }
                        : {}),
                      ...(secRes.padRightPx !== undefined
                        ? secRes.padRightPx < 0
                          ? { paddingRight: '0px', marginRight: `${secRes.padRightPx}px` }
                          : { paddingRight: `${secRes.padRightPx}px` }
                        : {}),
                    }
                  : {};

              const publicPadVars: React.CSSProperties =
                !previewDevice && hasAnyCustomPad
                  ? (() => {
                      const vars: Record<string, string> = {};
                      const emitPadVars = (
                        prefix: '--sp' | '--sp-tab' | '--sp-mob',
                        src: {
                          padTopPx?: number;
                          padBottomPx?: number;
                          padLeftPx?: number;
                          padRightPx?: number;
                        }
                      ) => {
                        const sides = [
                          ['padTopPx', 'pt', 'mt'],
                          ['padBottomPx', 'pb', 'mb'],
                          ['padLeftPx', 'pl', 'ml'],
                          ['padRightPx', 'pr', 'mr'],
                        ] as const;
                        for (const [key, pKey, mKey] of sides) {
                          const v = src[key];
                          if (v !== undefined) {
                            vars[`${prefix}-${pKey}`] = v < 0 ? '0px' : `${v}px`;
                            vars[`${prefix}-${mKey}`] = v < 0 ? `${v}px` : '0px';
                          }
                        }
                      };
                      emitPadVars('--sp', section);
                      if (section.responsiveOverrides?.tablet) {
                        emitPadVars('--sp-tab', section.responsiveOverrides.tablet);
                      }
                      if (section.responsiveOverrides?.mobile) {
                        emitPadVars('--sp-mob', section.responsiveOverrides.mobile);
                      }
                      return vars as React.CSSProperties;
                    })()
                  : {};

              return (
            <div
              data-resp-pad={!previewDevice && hasAnyCustomPad ? 'true' : undefined}
              className={`relative grid ${colClass} ${
                isHeroSlot && allFreeWidgets && !hasAnyCustomPad
                  ? 'p-0'
                  : previewDevice === 'mobile'
                    ? SECTION_PAD_CLASS_MOBILE[section.padding || 'md']
                    : SECTION_PAD_CLASS[section.padding || 'md']
              } ${SECTION_RADIUS_CLASS[section.borderRadius || 'xl']} ${
                SECTION_GAP_CLASS[section.gap || 'md']
              } ${section.borderColor ? 'border' : ''} ${
                isHeroSlot
                  ? 'min-h-0'
                  : allFreeWidgets
                    ? 'min-h-[260px]'
                    : hasFreeWidgets
                      ? 'min-h-[160px]'
                      : ''
              } ${
                isEditMode
                  ? isSectionSelected
                    ? 'ring-2 ring-sky-400 cursor-pointer'
                    : 'border border-dashed border-white/25 hover:border-sky-400/70 cursor-pointer'
                  : ''
              }`}
              style={{
                ...previewPadStyle,
                ...publicPadVars,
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
                visibleWidgets.map((widget) => {
                    if (isEditMode && previewDevice && isHiddenOnDevice(widget, previewDevice)) {
                      return null;
                    }
                    const isWidgetSelected = isEditMode && selectedWidgetId === widget.id;
                    const animStyle = buildWidgetAnimationStyle(widget.animation);
                    const resolvedPos = resolveResponsivePosition(widget, previewDevice);
                    const alignCls = ALIGN_CLASS[resolvedPos.align || widget.align || 'center'];
                    const padCls = WIDGET_PAD_CLASS[widget.padding || 'sm'];
                    const contentText = resolveWidgetLocalizedText(widget, locale);

                    const isFreeMode = resolvedPos.positionMode === 'free';
                    const posX = Math.min(120, Math.max(-20, Math.round(Number(resolvedPos.posX ?? 50))));
                    const posY = Math.min(120, Math.max(-20, Math.round(Number(resolvedPos.posY ?? 50))));
                    const offsetX = Math.min(1200, Math.max(-1200, Math.round(Number(resolvedPos.offsetX) || 0)));
                    const offsetY = Math.min(1200, Math.max(-1200, Math.round(Number(resolvedPos.offsetY) || 0)));
                    const widgetZ = Number.isFinite(Number(resolvedPos.zIndex))
                      ? Math.min(100, Math.max(-20, Math.round(Number(resolvedPos.zIndex))))
                      : 10;
                    const widgetOpacity = resolvedPos.opacity !== undefined && Number.isFinite(Number(resolvedPos.opacity))
                      ? Math.min(1, Math.max(0.1, Number(resolvedPos.opacity) / 100))
                      : undefined;
                    const hasOffset = offsetX !== 0 || offsetY !== 0;
                    const hasTextBoxBorder =
                      (widget.type === 'heading' || widget.type === 'text') &&
                      !widget.textGradient &&
                      Boolean(widget.borderColor);

                    const wrapperTransform = isFreeMode
                      ? `translate(-50%, -50%)${hasOffset ? ` translate(${offsetX}px, ${offsetY}px)` : ''}`
                      : hasOffset
                        ? `translate(${offsetX}px, ${offsetY}px)`
                        : undefined;

                    const publicRespBoxStyle = !previewDevice
                      ? buildResponsiveBoxStyle(
                          {
                            positionMode: widget.positionMode,
                            posX: widget.posX,
                            posY: widget.posY,
                            offsetX: widget.offsetX,
                            offsetY: widget.offsetY,
                            zIndex: widget.zIndex,
                            opacity: widget.opacity,
                          },
                          widget.responsiveOverrides
                        )
                      : undefined;

                    const previewBoxStyle: React.CSSProperties = {
                      position: isFreeMode ? 'absolute' : 'relative',
                      ...(isFreeMode ? { left: `${posX}%`, top: `${posY}%` } : {}),
                      zIndex: widgetZ,
                      ...(widgetOpacity !== undefined ? { opacity: widgetOpacity } : {}),
                      ...(wrapperTransform ? { transform: wrapperTransform } : {}),
                    };

                    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
                      if (!isEditMode || !onUpdateWidgetPosition || e.button !== 0) return;
                      e.stopPropagation();
                      const el = e.currentTarget;
                      const parentRect = el.parentElement?.getBoundingClientRect();
                      const startClientX = e.clientX;
                      const startClientY = e.clientY;
                      const origOffsetX = offsetX;
                      const origOffsetY = offsetY;
                      const origPosX = posX;
                      const origPosY = posY;
                      let moved = false;

                      const handleMove = (moveEvent: PointerEvent) => {
                        const dx = moveEvent.clientX - startClientX;
                        const dy = moveEvent.clientY - startClientY;
                        if (!moved && Math.hypot(dx, dy) < 4) return;
                        moved = true;
                        dragSuppressClickRef.current = true;
                        if (isFreeMode && parentRect && parentRect.width > 0 && parentRect.height > 0) {
                          const nextPosX = Math.min(120, Math.max(-20, Math.round(origPosX + (dx / parentRect.width) * 100)));
                          const nextPosY = Math.min(120, Math.max(-20, Math.round(origPosY + (dy / parentRect.height) * 100)));
                          onUpdateWidgetPosition(section.id, widget.id, { posX: nextPosX, posY: nextPosY });
                        } else {
                          const nextX = Math.min(1200, Math.max(-1200, Math.round(origOffsetX + dx)));
                          const nextY = Math.min(1200, Math.max(-1200, Math.round(origOffsetY + dy)));
                          onUpdateWidgetPosition(section.id, widget.id, { offsetX: nextX, offsetY: nextY });
                        }
                      };

                      const handleUp = () => {
                        window.removeEventListener('pointermove', handleMove);
                        window.removeEventListener('pointerup', handleUp);
                        if (moved) {
                          onSelectWidget?.(section.id, widget.id);
                          window.setTimeout(() => {
                            dragSuppressClickRef.current = false;
                          }, 50);
                        }
                      };

                      window.addEventListener('pointermove', handleMove);
                      window.addEventListener('pointerup', handleUp);
                    };

                    return (
                      <div
                        key={`${widget.id}-${animationEpoch}`}
                        data-builder-widget="true"
                        {...(!previewDevice ? { ...getDeviceHideAttrs(widget), 'data-resp-box': 'true' } : {})}
                        onPointerDown={handlePointerDown}
                        onClick={(e) => {
                          if (!isEditMode) return;
                          e.stopPropagation();
                          if (dragSuppressClickRef.current) return;
                          onSelectWidget?.(section.id, widget.id);
                        }}
                        style={previewDevice ? previewBoxStyle : publicRespBoxStyle}
                        className={`${isFreeMode ? 'max-w-[92%]' : 'min-w-0 max-w-full'} flex flex-col ${alignCls} ${
                          RADIUS_CLASS[widget.borderRadius || 'md']
                        } ${widget.visible === false && isEditMode ? 'opacity-40' : ''} ${
                          isEditMode
                            ? isWidgetSelected
                              ? 'ring-2 ring-pink-400 bg-pink-500/5 cursor-grab active:cursor-grabbing'
                              : 'hover:ring-1 hover:ring-pink-400/70 cursor-grab active:cursor-grabbing'
                            : ''
                        }`}
                      >
                        {isEditMode && isWidgetSelected && (
                          <span className="absolute -top-2.5 left-2 z-20 rounded bg-pink-500 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white shadow pointer-events-none">
                            {widget.type} · {previewDevice ? `${previewDevice.toUpperCase()} ` : ''}{widgetZ < 10 ? `Behind (${widgetZ})` : widgetZ > 10 ? `Front (${widgetZ})` : `Z:${widgetZ}`}
                          </span>
                        )}
                        <div
                          data-builder-anim="true"
                          style={{
                            ...animStyle,
                            backgroundColor:
                              widget.type === 'heading' || widget.type === 'text'
                                ? widget.backgroundColor || undefined
                                : undefined,
                            borderColor: hasTextBoxBorder ? widget.borderColor : undefined,
                          }}
                          className={`w-full min-w-0 max-w-full flex flex-col ${alignCls} ${padCls} ${
                            RADIUS_CLASS[widget.borderRadius || 'md']
                          } ${hasTextBoxBorder ? 'border' : ''}`}
                        >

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
                              draggable={false}
                              data-resp-media={!previewDevice ? 'true' : undefined}
                              style={
                                previewDevice
                                  ? {
                                      width: `${resolvedPos.widthPct ?? widget.imageWidthPct ?? 100}%`,
                                      maxHeight: `${resolvedPos.maxHeightPx ?? widget.imageMaxHeightPx ?? 360}px`,
                                      objectFit: widget.objectFit || 'contain',
                                    }
                                  : ({
                                      '--rm-w': `${widget.imageWidthPct ?? 100}%`,
                                      '--rm-mh': `${widget.imageMaxHeightPx ?? 360}px`,
                                      ...(widget.responsiveOverrides?.tablet?.widthPct !== undefined
                                        ? { '--rm-tab-w': `${widget.responsiveOverrides.tablet.widthPct}%` }
                                        : {}),
                                      ...(widget.responsiveOverrides?.tablet?.maxHeightPx !== undefined
                                        ? { '--rm-tab-mh': `${widget.responsiveOverrides.tablet.maxHeightPx}px` }
                                        : {}),
                                      ...(widget.responsiveOverrides?.mobile?.widthPct !== undefined
                                        ? { '--rm-mob-w': `${widget.responsiveOverrides.mobile.widthPct}%` }
                                        : {}),
                                      ...(widget.responsiveOverrides?.mobile?.maxHeightPx !== undefined
                                        ? { '--rm-mob-mh': `${widget.responsiveOverrides.mobile.maxHeightPx}px` }
                                        : {}),
                                      objectFit: widget.objectFit || 'contain',
                                    } as React.CSSProperties)
                              }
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
                          const isHorizontal = widget.cardLayout === 'horizontal' && previewDevice !== 'mobile';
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
                      </div>
                    );
                  })
              )}
            </div>
              );
            })()}
          </RevealSectionWrapper>
        );
      })}
    </div>
  );
}
