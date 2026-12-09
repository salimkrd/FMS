'use client';

import React from 'react';

interface TornEdgeCardProps {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  strokeColor?: string;
  strokeOpacity?: number;
}

/**
 * Editorial card frame with a subtle SVG torn-edge hairline outline
 * inspired by the Kerala Sahityotsav 2026 card aesthetic.
 */
export function TornEdgeCard({
  children,
  className = '',
  style,
  strokeColor = 'rgba(244, 239, 230, 0.35)',
  strokeOpacity = 0.85,
}: TornEdgeCardProps) {
  return (
    <div className={`relative overflow-hidden ${className}`} style={style}>
      <svg
        aria-hidden="true"
        viewBox="0 0 158.53 97.59"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full z-20"
      >
        <path
          d="M1.2 4.6 L14.4 2.1 L31.7 3.8 L52.3 1.4 L78.8 3.2 L106.1 1.6 L133.4 3.4 L156.9 2.2 L157.3 23.8 L155.8 48.5 L157.4 73.1 L156.1 95.3 L131.5 94.1 L104.2 96.2 L76.9 94.4 L49.1 96.1 L23.5 94.2 L2.1 95.8 L1.4 72.4 L2.9 47.2 L1.1 22.7 Z"
          fill="none"
          stroke={strokeColor}
          strokeOpacity={strokeOpacity}
          strokeWidth="0.9"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="relative z-10">{children}</div>
    </div>
  );
}
