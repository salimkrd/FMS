'use client';

import React from 'react';
import type { HeroRibbonTrackSetting } from '@/types/fest';

interface DynamicHeroRibbonProps {
  text: string;
  tracks?: HeroRibbonTrackSetting[];
  scalePercent?: number;
  offsetX?: number;
  offsetY?: number;
  className?: string;
}

/**
 * Parameterized 3-track crisscrossed marquee ribbon matching the /public hero signature
 * for any festival customized through Theme Builder. Supports both looping PNG images and text per strip.
 */
export function DynamicHeroRibbon({
  text,
  tracks: customTracks,
  scalePercent = 100,
  offsetX = 0,
  offsetY = 0,
  className = '',
}: DynamicHeroRibbonProps) {
  const cleanText = (text || 'OFFICIAL FESTIVAL PORTAL').trim().toUpperCase();
  const segments = Array.from({ length: 8 }, () => cleanText);
  const globalScale = Math.min(2.2, Math.max(0.5, (Number(scalePercent) || 100) / 100));
  const globalOffsetX = Math.min(200, Math.max(-200, Math.round(Number(offsetX) || 0)));
  const globalOffsetY = Math.min(200, Math.max(-200, Math.round(Number(offsetY) || 0)));

  const defaultTracks = [
    {
      id: 'dyn-ribbon-bottom',
      baseBottomRem: 0.1,
      defaultAngleDeg: 1.5,
      zIndexClass: 'z-10',
      shadowClass: 'shadow-[0_8px_24px_rgba(0,0,0,0.35)]',
      animationClass: 'animate-ribbon-left',
      duration: '40s',
      bgStyle: 'var(--fest-secondary, #BA1912)',
      textColor: '#FFF8EE',
      borderColor: 'rgba(255,255,255,0.14)',
    },
    {
      id: 'dyn-ribbon-middle',
      baseBottomRem: 1.85,
      defaultAngleDeg: 0.4,
      zIndexClass: 'z-20',
      shadowClass: 'shadow-[0_10px_30px_rgba(0,0,0,0.35)]',
      animationClass: 'animate-ribbon-right',
      duration: '52s',
      bgStyle: '#2A0C0C',
      textColor: 'var(--fest-accent, #FDBF0F)',
      borderColor: 'rgba(var(--fest-accent-rgb, 253, 191, 15), 0.3)',
    },
    {
      id: 'dyn-ribbon-top',
      baseBottomRem: 3.55,
      defaultAngleDeg: -1.9,
      zIndexClass: 'z-30',
      shadowClass: 'shadow-[0_14px_40px_rgba(0,0,0,0.45)]',
      animationClass: 'animate-ribbon-left',
      duration: '64s',
      bgStyle: 'var(--fest-accent, #FDBF0F)',
      textColor: '#1B090B',
      borderColor: 'rgba(27,9,11,0.18)',
    },
  ];

  const visibleTracks = defaultTracks
    .map((track, trackIdx) => ({ track, trackIdx, override: customTracks?.[trackIdx] }))
    .filter(({ override }) => override?.enabled !== false);

  if (visibleTracks.length === 0) return null;

  const containerHeightRem = 8.5 * Math.max(0.75, globalScale);

  return (
    <div
      aria-label={`${cleanText} Showcase Ribbon`}
      role="region"
      style={{
        height: `${containerHeightRem.toFixed(2)}rem`,
        ...(globalOffsetX || globalOffsetY
          ? { transform: `translate(${globalOffsetX}px, ${globalOffsetY}px)` }
          : {}),
      }}
      className={`absolute inset-x-0 bottom-[-56px] z-40 w-full overflow-x-clip overflow-y-visible select-none pointer-events-none bg-transparent ${className}`}
    >
      <div className="relative w-full h-full">
        {visibleTracks.map(({ track, override }) => {
          const bgStyle = override?.backgroundColor?.trim() || track.bgStyle;
          const textColor = override?.textColor?.trim() || track.textColor;
          const imageUrl = override?.imageUrl?.trim() || '';
          const trackScale = Math.min(2.2, Math.max(0.5, (Number(override?.scalePercent) || 100) / 100));
          const effectiveScale = Math.min(3, Math.max(0.4, globalScale * trackScale));
          const imageHeightPx = Math.round(30 * effectiveScale);
          const textSizeRem = +(0.9 * effectiveScale).toFixed(3);
          const paddingBlockPx = Math.max(4, Math.round((imageUrl ? 8 : 9) * Math.max(0.65, effectiveScale)));
          const bottomRem = +(track.baseBottomRem * Math.max(0.75, globalScale)).toFixed(2);
          const angleDeg =
            override?.rotationDeg !== undefined && Number.isFinite(override.rotationDeg)
              ? Math.min(15, Math.max(-15, override.rotationDeg))
              : track.defaultAngleDeg;
          const trackOffsetX =
            override?.offsetX !== undefined && Number.isFinite(override.offsetX)
              ? Math.min(200, Math.max(-200, Math.round(override.offsetX)))
              : 0;
          const trackOffsetY =
            override?.offsetY !== undefined && Number.isFinite(override.offsetY)
              ? Math.min(200, Math.max(-200, Math.round(override.offsetY)))
              : 0;

          return (
            <div
              key={track.id}
              data-ribbon-strip={track.id}
              className={`absolute -left-[10%] w-[120%] sm:-left-[8%] sm:w-[116%] overflow-hidden border-y ${track.zIndexClass} ${track.shadowClass}`}
              style={{
                bottom: `${bottomRem}rem`,
                backgroundColor: bgStyle,
                color: textColor,
                borderColor: track.borderColor,
                transform: `${trackOffsetX || trackOffsetY ? `translate(${trackOffsetX}px, ${trackOffsetY}px) ` : ''}rotate(${angleDeg}deg)`,
                transformOrigin: 'center center',
              }}
            >
              <div
                className={`flex w-max will-change-transform ${track.animationClass}`}
                style={{ animationDuration: track.duration }}
              >
                {[0, 1].map(dupIdx => (
                  <div
                    key={dupIdx}
                    aria-hidden={dupIdx === 1}
                    className={`flex shrink-0 items-center ${imageUrl ? 'gap-3 pr-3' : 'gap-6 pr-6'}`}
                    style={{
                      paddingTop: `${paddingBlockPx}px`,
                      paddingBottom: `${paddingBlockPx}px`,
                    }}
                  >
                    {imageUrl
                      ? Array.from({ length: 6 }).map((_, idx) => (
                          <img
                            key={`${dupIdx}-img-${idx}`}
                            src={imageUrl}
                            alt={dupIdx === 0 && idx === 0 ? `${cleanText} Ribbon` : ''}
                            aria-hidden={dupIdx !== 0 || idx !== 0}
                            style={{ height: `${imageHeightPx}px` }}
                            className="w-auto shrink-0 select-none object-contain"
                            draggable={false}
                          />
                        ))
                      : segments.map((item, idx) => (
                          <span
                            key={`${dupIdx}-${idx}`}
                            style={{ fontSize: `${textSizeRem}rem` }}
                            className="inline-flex items-center gap-6 font-brand font-extrabold tracking-[0.2em] whitespace-nowrap leading-none"
                          >
                            <span>{item}</span>
                            <span className="opacity-75 text-[10px]">◆</span>
                          </span>
                        ))}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
