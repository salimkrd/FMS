'use client';

import React, { useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Boxes, Layers, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { FestioLogo } from '@/components/brand/FestioLogo';
import { EASE_ENTERPRISE } from './MotionPrimitives';
import styles from './landing.module.css';

interface TopologyPlane {
  id: 'foundation' | 'configuration' | 'isolation';
  index: string;
  label: string;
  headline: string;
  summary: string;
  attributes: [string, string, string];
  activeModule: 'spine' | 'beam' | 'isolation';
}

const TOPOLOGY_PLANES: readonly TopologyPlane[] = [
  {
    id: 'foundation',
    index: '01',
    label: 'Foundation',
    headline: 'Structured Software Spine',
    summary:
      'A unified application architecture engineered to align institutional coordination under one consistent digital model.',
    attributes: ['Modular App Router', 'Structured State', 'Cloud Connected'],
    activeModule: 'spine',
  },
  {
    id: 'configuration',
    index: '02',
    label: 'Configuration',
    headline: 'Configurable Identity & Rules',
    summary:
      'Adapt visual branding and supported operational parameters for distinct festival editions without modifying core software.',
    attributes: ['Brand Tokens', 'Flexible Settings', 'Consistent Core'],
    activeModule: 'beam',
  },
  {
    id: 'isolation',
    index: '03',
    label: 'Isolation',
    headline: 'Independent Client Environments',
    summary:
      'Dedicated deployments with clean configuration boundaries and separate underlying data infrastructure for every institution.',
    attributes: ['Dedicated Instances', 'Access Boundaries', 'Managed Environments'],
    activeModule: 'isolation',
  },
] as const;

export function HeroPlatformVisual() {
  const [activeId, setActiveId] = useState<TopologyPlane['id']>('foundation');
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);

  const activePlane =
    TOPOLOGY_PLANES.find((plane) => plane.id === activeId) ?? TOPOLOGY_PLANES[0];

  const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setPointer({
      x: Math.round(((event.clientX - rect.left) / rect.width) * 100),
      y: Math.round(((event.clientY - rect.top) / rect.height) * 100),
    });
  };

  return (
    <MotionConfig reducedMotion="user">
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setPointer(null)}
      className="relative w-full rounded-2xl border border-[#DCE5F2] bg-white shadow-[0_24px_56px_-28px_rgba(23,37,84,0.16)] overflow-hidden"
    >
      {/* Subtle interactive specular highlight on pointer hover */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: pointer ? 1 : 0,
          background: pointer
            ? `radial-gradient(420px circle at ${pointer.x}% ${pointer.y}%, rgba(37, 99, 235, 0.065), transparent 65%)`
            : undefined,
        }}
      />

      {/* Top Architectural Bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-[#E2E8F0] bg-white">
        <div className="flex items-center gap-2.5">
          <FestioLogo variant="icon" size="sm" />
          <span className="text-xs font-semibold tracking-tight text-[#14213D]">
            System Topology
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Explore FESTIO architecture planes"
          className="inline-flex items-center gap-0.5 sm:gap-1 rounded-lg bg-[#F1F5F9] p-1"
        >
          {TOPOLOGY_PLANES.map((plane) => {
            const isActive = plane.id === activePlane.id;
            return (
              <button
                key={plane.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveId(plane.id)}
                className={`relative px-2 sm:px-3 py-1.5 rounded-md text-[11px] sm:text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                  isActive ? 'text-[#14213D]' : 'text-[#64748B] hover:text-[#14213D]'
                }`}
              >
                {isActive ? (
                  <motion.span
                    layoutId="heroTopologyTab"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-md bg-white shadow-[0_1px_2px_rgba(20,33,61,0.08)]"
                  />
                ) : null}
                <span className="relative z-10 flex items-center gap-1 sm:gap-1.5">
                  <span className="text-[10px] sm:text-[11px] font-semibold text-[#2563EB] tabular-nums">
                    {plane.index}
                  </span>
                  <span>{plane.label}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Precision Geometric F-Architecture Canvas */}
      <div className={`relative z-10 ${styles.engineeringGrid} bg-[#F7F9FC] p-4 sm:p-6`}>
        <div className="relative grid grid-cols-12 gap-3 sm:gap-3.5 items-stretch">
          {/* Vector Connection Traces */}
          <svg
            aria-hidden="true"
            viewBox="0 0 480 250"
            className="pointer-events-none absolute inset-0 h-full w-full"
            preserveAspectRatio="none"
          >
            <motion.path
              d="M 140 62 L 210 62"
              fill="none"
              stroke={activePlane.activeModule === 'beam' ? '#2563EB' : '#CBD5E1'}
              strokeWidth="1.5"
              strokeDasharray="4 4"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.65, ease: EASE_ENTERPRISE }}
            />
            <motion.path
              d="M 140 156 L 210 156"
              fill="none"
              stroke={activePlane.activeModule === 'spine' ? '#14B8A6' : '#CBD5E1'}
              strokeWidth="1.5"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.75, delay: 0.1, ease: EASE_ENTERPRISE }}
            />
            <motion.path
              d="M 280 180 L 280 212"
              fill="none"
              stroke={activePlane.activeModule === 'isolation' ? '#2563EB' : '#CBD5E1'}
              strokeWidth="1.5"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.75, delay: 0.15, ease: EASE_ENTERPRISE }}
            />
          </svg>

          {/* Left Vertical Spine (F Pillar) */}
          <motion.div
            animate={{
              scale: activePlane.activeModule === 'spine' ? 1 : 0.985,
              borderColor:
                activePlane.activeModule === 'spine' ? '#2563EB' : 'rgba(23, 37, 84, 0.9)',
            }}
            transition={{ duration: 0.28, ease: EASE_ENTERPRISE }}
            className="col-span-4 rounded-xl border bg-[#172554] p-3.5 sm:p-4 text-white flex flex-col justify-between min-h-[246px] relative overflow-hidden"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#14B8A6]" aria-hidden="true" />
              <span className="text-[11px] font-medium text-blue-200 tabular-nums">01</span>
            </div>

            <div className="space-y-2.5 my-4" aria-hidden="true">
              <motion.div
                animate={{
                  scaleX: activePlane.activeModule === 'spine' ? 1 : 0.78,
                  opacity: activePlane.activeModule === 'spine' ? 1 : 0.6,
                }}
                transition={{ duration: 0.35, ease: EASE_ENTERPRISE }}
                className="h-1.5 origin-left rounded-full bg-[#2563EB]"
              />
              <motion.div
                animate={{
                  scaleX: activePlane.activeModule === 'spine' ? 0.85 : 0.6,
                }}
                transition={{ duration: 0.35, ease: EASE_ENTERPRISE }}
                className="h-1.5 origin-left rounded-full bg-white/30"
              />
              <motion.div
                animate={{
                  scaleX: activePlane.activeModule === 'spine' ? 0.65 : 0.45,
                }}
                transition={{ duration: 0.35, ease: EASE_ENTERPRISE }}
                className="h-1.5 origin-left rounded-full bg-[#14B8A6]/80"
              />
            </div>

            <div>
              <Layers className="h-4 w-4 text-blue-200 mb-2" aria-hidden="true" />
              <p className="text-xs font-semibold leading-snug text-white">Core Spine</p>
              <p className="mt-1 text-[11px] leading-snug text-blue-200/90">
                Unified structure
              </p>
            </div>
          </motion.div>

          {/* Right Modular F-Planes */}
          <div className="col-span-8 flex flex-col gap-3 sm:gap-3.5">
            {/* Upper Modular Beam + Teal Keystone */}
            <div className="grid grid-cols-12 gap-2.5 sm:gap-3">
              <motion.div
                animate={{
                  y: activePlane.activeModule === 'beam' ? -2 : 0,
                  borderColor:
                    activePlane.activeModule === 'beam' ? '#2563EB' : '#DCE5F2',
                }}
                transition={{ duration: 0.25, ease: EASE_ENTERPRISE }}
                className="col-span-8 rounded-xl border bg-white p-3.5 sm:p-4 shadow-[0_10px_24px_-18px_rgba(23,37,84,0.16)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="h-6 w-6 sm:h-7 sm:w-7 rounded-lg bg-[#2563EB]/10 text-[#2563EB] inline-flex items-center justify-center shrink-0">
                      <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span className="text-[11px] sm:text-xs font-semibold text-[#14213D] whitespace-nowrap">
                      Configuration
                    </span>
                  </div>
                  <span className="hidden sm:inline text-[11px] font-medium text-[#64748B] tabular-nums shrink-0">
                    02
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2" aria-hidden="true">
                  {[0.92, 0.72, 0.84].map((ratio, idx) => (
                    <div
                      key={idx}
                      className="rounded-md border border-[#E2E8F0] bg-[#F7F9FC] p-2"
                    >
                      <motion.div
                        animate={{
                          scaleX: activePlane.activeModule === 'beam' ? ratio : ratio * 0.72,
                        }}
                        transition={{ duration: 0.35, ease: EASE_ENTERPRISE }}
                        className={`h-1.5 origin-left rounded-full ${
                          idx === 1 ? 'bg-[#14B8A6]' : 'bg-[#2563EB]'
                        }`}
                      />
                    </div>
                  ))}
                </div>
              </motion.div>

              <motion.div
                animate={{
                  scale: activePlane.activeModule === 'beam' ? 1.02 : 1,
                }}
                transition={{ duration: 0.25, ease: EASE_ENTERPRISE }}
                className="col-span-4 rounded-xl bg-[#14B8A6] p-2.5 sm:p-3 text-white flex flex-col justify-between min-w-0"
              >
                <span className="h-2 w-2 rounded-xs bg-white/90" aria-hidden="true" />
                <p className="text-[11px] font-semibold leading-tight">
                  Adaptive
                  <br />
                  Layer
                </p>
              </motion.div>
            </div>

            {/* Mid Optical Beam */}
            <motion.div
              animate={{
                borderColor:
                  activePlane.activeModule === 'spine' ? '#93C5FD' : '#E2E8F0',
              }}
              transition={{ duration: 0.25, ease: EASE_ENTERPRISE }}
              className="rounded-xl border bg-white p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#14213D]">
                  Coordinated Architecture
                </span>
                <span className="text-[11px] font-medium text-[#2563EB]">
                  Next.js · React · Cloud
                </span>
              </div>

              <div className="mt-3.5 grid grid-cols-10 items-end gap-1.5 h-10" aria-hidden="true">
                {[42, 62, 50, 86, 68, 96, 58, 78, 64, 88].map((height, idx) => (
                  <div key={idx} className="col-span-1 h-full flex items-end">
                    <motion.div
                      animate={{
                        scaleY:
                          activePlane.activeModule === 'beam'
                            ? 0.92
                            : activePlane.activeModule === 'isolation'
                            ? 0.78
                            : 1,
                      }}
                      transition={{
                        duration: 0.35,
                        delay: idx * 0.02,
                        ease: EASE_ENTERPRISE,
                      }}
                      className={`w-full origin-bottom rounded-t-xs ${
                        idx === 5
                          ? 'bg-[#2563EB]'
                          : idx === 3 || idx === 9
                          ? 'bg-[#14B8A6]'
                          : 'bg-[#DCE5F2]'
                      }`}
                      style={{ height: `${height}%` }}
                    />
                  </div>
                ))}
              </div>
            </motion.div>

            {/* Bottom Isolation Baseline */}
            <div className="grid grid-cols-2 gap-3">
              <motion.div
                animate={{
                  y: activePlane.activeModule === 'isolation' ? -2 : 0,
                  borderColor:
                    activePlane.activeModule === 'isolation' ? '#2563EB' : '#E2E8F0',
                }}
                transition={{ duration: 0.25, ease: EASE_ENTERPRISE }}
                className="rounded-xl border bg-white p-3.5 flex items-center gap-2.5"
              >
                <span className="h-7 w-7 rounded-lg bg-[#172554]/8 text-[#172554] inline-flex items-center justify-center shrink-0">
                  <Boxes className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span className="text-[11px] font-semibold text-[#14213D] leading-tight">
                  Client Isolation
                </span>
              </motion.div>

              <motion.div
                animate={{
                  y: activePlane.activeModule === 'isolation' ? -2 : 0,
                  borderColor:
                    activePlane.activeModule === 'isolation' ? '#14B8A6' : '#E2E8F0',
                }}
                transition={{ duration: 0.25, ease: EASE_ENTERPRISE }}
                className="rounded-xl border bg-white p-3.5 flex items-center gap-2.5"
              >
                <span className="h-7 w-7 rounded-lg bg-[#14B8A6]/12 text-[#0D9488] inline-flex items-center justify-center shrink-0">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span className="text-[11px] font-semibold text-[#14213D] leading-tight">
                  Access Control
                </span>
              </motion.div>
            </div>
          </div>
        </div>
      </div>

      {/* Synchronized Specification Footer */}
      <div className="relative z-10 border-t border-[#E2E8F0] bg-white px-5 py-4 min-h-[112px]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activePlane.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: EASE_ENTERPRISE }}
          >
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-sm font-bold tracking-tight text-[#14213D]">
                {activePlane.headline}
              </h3>
              <span className="text-[11px] font-semibold text-[#2563EB] tabular-nums">
                Layer {activePlane.index} / 03
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
              {activePlane.summary}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium text-[#14213D]">
              <span>{activePlane.attributes[0]}</span>
              <span className="text-[#94A3B8]" aria-hidden="true">
                ·
              </span>
              <span>{activePlane.attributes[1]}</span>
              <span className="text-[#94A3B8]" aria-hidden="true">
                ·
              </span>
              <span>{activePlane.attributes[2]}</span>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
    </MotionConfig>
  );
}
