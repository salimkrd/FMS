'use client';

import React, { useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  Boxes,
  Cloud,
  Code2,
  Cpu,
  Database,
  Globe,
  Palette,
  Settings2,
} from 'lucide-react';
import { EASE_ENTERPRISE } from './MotionPrimitives';
import styles from './landing.module.css';

interface AdaptabilityMode {
  id: 'brand' | 'operations' | 'installation';
  index: string;
  title: string;
  description: string;
  caption: string;
  details: [string, string, string];
}

const ADAPTABILITY_MODES: readonly AdaptabilityMode[] = [
  {
    id: 'brand',
    index: '01',
    title: 'Brand Adaptability',
    description:
      'Present a coherent institutional identity with configurable visual settings tailored to each festival edition.',
    caption: 'Configurable visual identity and institutional presentation tokens',
    details: ['Visual Identity Layer', 'Edition Branding', 'Typography Alignment'],
  },
  {
    id: 'operations',
    index: '02',
    title: 'Operational Configuration',
    description:
      'Align approved platform settings with the organizational structure, scale, and administrative cadence of each institution.',
    caption: 'Adaptable parameters built onto one consistent software core',
    details: ['Institutional Parameters', 'Structured Cadence', 'Consistent Core Code'],
  },
  {
    id: 'installation',
    index: '03',
    title: 'Independent Client Installation',
    description:
      'Operate dedicated installations with isolated configuration parameters and separate data environments.',
    caption: 'Clear separation across client deployments and data infrastructure',
    details: ['Isolated Deployment', 'Separate Data Layer', 'Controlled Updates'],
  },
] as const;

export function AdaptabilityShowcase() {
  const [selectedId, setSelectedId] = useState<AdaptabilityMode['id']>('brand');
  const active =
    ADAPTABILITY_MODES.find((item) => item.id === selectedId) ?? ADAPTABILITY_MODES[0];

  const getIcon = (id: AdaptabilityMode['id']) => {
    if (id === 'brand') return Palette;
    if (id === 'operations') return Settings2;
    return Boxes;
  };

  return (
    <MotionConfig reducedMotion="user">
    <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
      {/* Left Interactive Selector */}
      <div
        role="tablist"
        aria-label="Adaptability principles"
        className="lg:col-span-6 border-y border-[#E2E8F0] divide-y divide-[#E2E8F0]"
      >
        {ADAPTABILITY_MODES.map((mode) => {
          const isSelected = mode.id === active.id;
          const Icon = getIcon(mode.id);
          return (
            <button
              key={mode.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setSelectedId(mode.id)}
              className="relative w-full text-left py-6 px-4 sm:px-5 transition-colors hover:bg-[#F7F9FC]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              {isSelected ? (
                <motion.span
                  layoutId="adaptabilityActiveBar"
                  transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                  aria-hidden="true"
                  className="absolute left-0 top-3 bottom-3 w-[2px] rounded-full bg-[#2563EB]"
                />
              ) : null}

              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-4">
                  <span
                    className={`mt-0.5 text-xs font-semibold tabular-nums transition-colors ${
                      isSelected ? 'text-[#2563EB]' : 'text-[#94A3B8]'
                    }`}
                  >
                    {mode.index}
                  </span>
                  <div>
                    <h3 className="text-lg font-bold tracking-tight text-[#14213D]">
                      {mode.title}
                    </h3>
                    <p className="mt-2 text-sm sm:text-[15px] leading-relaxed text-[#64748B]">
                      {mode.description}
                    </p>
                  </div>
                </div>
                <Icon
                  className={`h-5 w-5 shrink-0 mt-0.5 transition-colors ${
                    isSelected ? 'text-[#2563EB]' : 'text-[#94A3B8]'
                  }`}
                  aria-hidden="true"
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* Right Interactive Abstract Environment Schematic */}
      <div className="lg:col-span-6">
        <div className="rounded-2xl border border-[#E2E8F0] bg-[#F7F9FC] overflow-hidden">
          <div className="px-6 py-4 bg-white border-b border-[#E2E8F0] flex items-center justify-between gap-4">
            <span className="text-xs font-semibold text-[#14213D]">
              Architectural Perspective
            </span>
            <span className="text-xs font-medium text-[#64748B] tabular-nums">
              {active.index} · {active.title}
            </span>
          </div>

          <div className={`${styles.engineeringGrid} p-6 sm:p-8 min-h-[296px] flex flex-col justify-between`}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={active.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.24, ease: EASE_ENTERPRISE }}
                className="space-y-6"
              >
                {active.id === 'brand' ? (
                  <div className="grid grid-cols-12 gap-4 items-stretch">
                    <div className="col-span-7 rounded-xl border border-[#DCE5F2] bg-white p-5">
                      <p className="text-xs font-semibold text-[#14213D]">Identity Plane</p>
                      <div className="mt-4 space-y-2.5">
                        <div className="h-3 w-3/4 rounded-sm bg-[#172554]" />
                        <div className="h-2 w-1/2 rounded-sm bg-[#CBD5E1]" />
                      </div>
                      <div className="mt-5 grid grid-cols-4 gap-2">
                        <div className="h-8 rounded-md bg-[#172554]" />
                        <div className="h-8 rounded-md bg-[#2563EB]" />
                        <div className="h-8 rounded-md bg-[#14B8A6]" />
                        <div className="h-8 rounded-md border border-[#E2E8F0] bg-[#F7F9FC]" />
                      </div>
                    </div>
                    <div className="col-span-5 rounded-xl bg-[#172554] p-5 text-white flex flex-col justify-between">
                      <span className="h-2.5 w-2.5 rounded-xs bg-[#14B8A6]" />
                      <div>
                        <p className="text-xs font-semibold tracking-[0.01em]">Edition Tokens</p>
                        <p className="mt-1 text-[11px] text-blue-200/90">
                          Coherent brand surface
                        </p>
                      </div>
                    </div>
                  </div>
                ) : active.id === 'operations' ? (
                  <div className="rounded-xl border border-[#DCE5F2] bg-white p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-[#14213D]">
                        Platform Parameter Matrix
                      </p>
                      <span className="text-[11px] font-medium text-[#2563EB]">
                        Approved Settings
                      </span>
                    </div>
                    <div className="space-y-3">
                      {[
                        { name: 'Institutional Profile', width: 'w-4/5', accent: 'bg-[#2563EB]' },
                        { name: 'Structural Configuration', width: 'w-3/5', accent: 'bg-[#14B8A6]' },
                        { name: 'Deployment Policy', width: 'w-2/3', accent: 'bg-[#172554]' },
                      ].map((row) => (
                        <div
                          key={row.name}
                          className="rounded-lg border border-[#E2E8F0] bg-[#F7F9FC] px-3.5 py-2.5 flex items-center justify-between gap-4"
                        >
                          <span className="text-xs font-medium text-[#14213D]">{row.name}</span>
                          <div className="w-28 h-1.5 rounded-full bg-[#E2E8F0] overflow-hidden">
                            <div className={`h-full rounded-full ${row.width} ${row.accent}`} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {[
                      { name: 'Client Environment A', accent: 'bg-[#2563EB]' },
                      { name: 'Client Environment B', accent: 'bg-[#14B8A6]' },
                    ].map((env) => (
                      <div
                        key={env.name}
                        className="rounded-xl border border-[#DCE5F2] bg-white p-5 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className={`h-2 w-2 rounded-xs ${env.accent}`} />
                          <span className="text-[11px] font-medium text-[#64748B]">
                            Isolated
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-[#14213D]">{env.name}</p>
                        <div className="space-y-1.5 pt-1 border-t border-[#E2E8F0]">
                          <div className="h-1.5 w-5/6 rounded-full bg-[#E2E8F0]" />
                          <div className="h-1.5 w-2/3 rounded-full bg-[#EEF2F7]" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-4 border-t border-[#DCE5F2] flex flex-col gap-1.5">
                  <p className="text-xs font-medium text-[#14213D]">{active.caption}</p>
                  <p className="text-[11px] text-[#64748B]">
                    {active.details.join(' · ')}
                  </p>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
    </MotionConfig>
  );
}

const ARCHITECTURE_LAYERS = [
  {
    id: 'nextjs',
    index: '01',
    name: 'Next.js',
    role: 'Application Framework',
    summary: 'Structured App Router delivery and server-rendered web architecture.',
    icon: Globe,
  },
  {
    id: 'react',
    index: '02',
    name: 'React',
    role: 'Interface Layer',
    summary: 'Modular, component-driven browser experiences across devices.',
    icon: Cpu,
  },
  {
    id: 'typescript',
    index: '03',
    name: 'TypeScript',
    role: 'Type-Safe Engineering',
    summary: 'Structured static typing across frontend and server modules.',
    icon: Code2,
  },
  {
    id: 'firebase',
    index: '04',
    name: 'Firebase',
    role: 'Cloud Infrastructure',
    summary: 'Cloud-connected data services and application infrastructure.',
    icon: Database,
  },
  {
    id: 'cloud',
    index: '05',
    name: 'Cloud Deployment Architecture',
    role: 'Managed Environments',
    summary: 'Consistent deployment patterns supporting independent client installations.',
    icon: Cloud,
  },
] as const;

export function TechnologyArchitectureShowcase() {
  const [activeLayerId, setActiveLayerId] = useState<string>(ARCHITECTURE_LAYERS[0].id);

  return (
    <MotionConfig reducedMotion="user">
    <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
      {/* Left Interactive Layered Stack Visualization */}
      <div className="lg:col-span-5 lg:sticky lg:top-24">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
          <div className="flex items-center justify-between pb-4 border-b border-[#E2E8F0]">
            <span className="text-xs font-semibold text-[#14213D]">
              Architectural Stack
            </span>
            <span className="text-[11px] font-medium text-[#64748B] tabular-nums">
              5 Layers
            </span>
          </div>

          <div className="mt-5 space-y-2.5">
            {ARCHITECTURE_LAYERS.map((layer) => {
              const isSelected = layer.id === activeLayerId;
              const Icon = layer.icon;
              return (
                <motion.button
                  key={layer.id}
                  type="button"
                  onClick={() => setActiveLayerId(layer.id)}
                  onMouseEnter={() => setActiveLayerId(layer.id)}
                  animate={{
                    x: isSelected ? 6 : 0,
                  }}
                  transition={{ duration: 0.2, ease: EASE_ENTERPRISE }}
                  className={`w-full text-left rounded-xl border px-4 py-3.5 flex items-center justify-between gap-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                    isSelected
                      ? 'border-[#2563EB] bg-[#EFF6FF]/65'
                      : 'border-[#E2E8F0] bg-[#F7F9FC] hover:border-[#CBD5E1]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`h-8 w-8 rounded-lg inline-flex items-center justify-center shrink-0 transition-colors ${
                        isSelected
                          ? 'bg-[#2563EB] text-white'
                          : 'bg-white border border-[#E2E8F0] text-[#64748B]'
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#14213D] truncate">
                        {layer.name}
                      </p>
                      <p className="text-[11px] text-[#64748B] truncate">{layer.role}</p>
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-semibold tabular-nums shrink-0 ${
                      isSelected ? 'text-[#2563EB]' : 'text-[#94A3B8]'
                    }`}
                  >
                    {layer.index}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Precision Ledger Synchronized with Stack */}
      <div className="lg:col-span-7 rounded-2xl border border-[#E2E8F0] bg-white divide-y divide-[#E2E8F0] overflow-hidden">
        {ARCHITECTURE_LAYERS.map((tech) => {
          const isSelected = tech.id === activeLayerId;
          const Icon = tech.icon;
          return (
            <button
              key={tech.id}
              type="button"
              onClick={() => setActiveLayerId(tech.id)}
              onMouseEnter={() => setActiveLayerId(tech.id)}
              className={`relative w-full text-left px-6 sm:px-8 py-6 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2563EB] ${
                isSelected ? 'bg-[#F7F9FC]' : 'bg-white hover:bg-[#F7F9FC]/60'
              }`}
            >
              {isSelected ? (
                <motion.span
                  layoutId="techLedgerIndicator"
                  transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                  aria-hidden="true"
                  className="absolute left-0 top-0 bottom-0 w-[2px] bg-[#2563EB]"
                />
              ) : null}
              <div className="flex items-start justify-between gap-6">
                <div className="flex items-start gap-4">
                  <span
                    className={`mt-0.5 h-9 w-9 rounded-lg border inline-flex items-center justify-center shrink-0 transition-colors ${
                      isSelected
                        ? 'border-[#BFDBFE] bg-[#2563EB]/10 text-[#2563EB]'
                        : 'border-[#E2E8F0] bg-[#F7F9FC] text-[#64748B]'
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                      <h3 className="text-base font-bold tracking-tight text-[#14213D]">
                        {tech.name}
                      </h3>
                      <span className="text-xs font-medium text-[#0D9488]">
                        {tech.role}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#64748B]">
                      {tech.summary}
                    </p>
                  </div>
                </div>
                <span
                  className={`text-xs font-semibold tabular-nums shrink-0 ${
                    isSelected ? 'text-[#2563EB]' : 'text-[#94A3B8]'
                  }`}
                >
                  {tech.index}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
    </MotionConfig>
  );
}
