'use client';

import React, { useState } from 'react';
import { CheckCircle2, Globe, Layers, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { RevealSection } from './RevealSection';
import styles from './landing.module.css';

const PLATFORM_PILLARS = [
  {
    id: 'environments',
    step: '01',
    title: 'Configurable Environments',
    short: 'Launch dedicated festival portals under isolated, brand-aligned routes.',
    detail:
      'Each school, college, or cultural edition runs within its own isolated environment, keeping schedules, participant rosters, and public pages cleanly separated.',
    icon: Layers,
    badgeClass: 'bg-[#EEF2FF] text-[#4F46E5] border-[#C7D2FE]',
    ringClass: 'ring-[#4F46E5]',
  },
  {
    id: 'structure',
    step: '02',
    title: 'Institutional Adaptability',
    short: 'Configure divisions, event categories, and rules to match your institution.',
    detail:
      'Tailor solo and group event structures, age or academic categories, and competition formats to fit school kalolsavams, college youth fests, and cultural meets.',
    icon: SlidersHorizontal,
    badgeClass: 'bg-[#CCFBF1] text-[#0F766E] border-[#99F6E4]',
    ringClass: 'ring-[#0D9488]',
  },
  {
    id: 'security',
    step: '03',
    title: 'Role-Scoped Portal Security',
    short: 'Dedicated authenticated access for organizers, coordinators, and participants.',
    detail:
      'Role-based authentication separates administrative tools from public pages, keeping operational workspaces protected and scoped to their assigned festival.',
    icon: ShieldCheck,
    badgeClass: 'bg-[#F3E8FF] text-[#7C3AED] border-[#DDD6FE]',
    ringClass: 'ring-[#7C3AED]',
  },
  {
    id: 'publishing',
    step: '04',
    title: 'Responsive Public Experience',
    short: 'Deliver custom-branded festival websites, schedules, and results on any device.',
    detail:
      'Publish live updates, team standings, and custom visual themes to a mobile-first public festival portal supporting English, Malayalam, and Arabic.',
    icon: Globe,
    badgeClass: 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]',
    ringClass: 'ring-[#F59E0B]',
  },
] as const;

export function WorkflowCircuitSection() {
  const [selectedId, setSelectedId] = useState<string>('environments');
  const activeNode = PLATFORM_PILLARS.find((n) => n.id === selectedId) ?? PLATFORM_PILLARS[0];

  return (
    <section id="workflow" className={`scroll-mt-20 ${styles.tintedSectionIndigo} py-20 lg:py-28`}>
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <RevealSection>
          <div className="text-center max-w-2xl mx-auto">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E0E7FF] px-3.5 py-1 text-xs font-semibold text-[#3730A3]">
              Unified Platform Architecture
            </span>
            <h2 className="mt-4 text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] leading-[1.14] text-balance">
              Connected Modules on One Unified Festival Management Platform.
            </h2>
            <p className="mt-3 text-base text-[#475569]">
              Select a module below to see how FESTIO combines isolated festival environments,
              institutional configuration, security, and public publishing.
            </p>
          </div>
        </RevealSection>

        <RevealSection delayMs={80}>
          <div className="mt-12 rounded-3xl border border-[#C7D2FE] bg-[#F8FAFF]/90 p-6 sm:p-10 shadow-[0_24px_60px_-26px_rgba(79,70,229,0.22)]">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 relative z-10">
                {PLATFORM_PILLARS.map((node) => {
                  const Icon = node.icon;
                  const isActive = node.id === selectedId;
                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => setSelectedId(node.id)}
                      onMouseEnter={() => setSelectedId(node.id)}
                      className={`text-left rounded-2xl border p-5 transition-all duration-200 cursor-pointer ${
                        isActive
                          ? `bg-[#FFFFFF] border-transparent ring-2 ${node.ringClass} -translate-y-0.5 shadow-[0_18px_36px_-16px_rgba(79,70,229,0.28)]`
                          : 'bg-[#F1F5FF]/85 border-[#DCE4F7] hover:bg-[#FFFFFF] hover:-translate-y-0.5'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${node.badgeClass}`}
                        >
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <span className="text-xs font-bold text-[#64748B] tabular-nums">
                          0{node.step.slice(-1)}
                        </span>
                      </div>
                      <h3 className="mt-4 text-base font-bold text-[#0F172A]">{node.title}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">{node.short}</p>
                    </button>
                  );
                })}
              </div>

              <div className="lg:col-span-5 flex flex-col items-center justify-center relative">
                <svg
                  viewBox="0 0 220 120"
                  className="hidden lg:block w-full max-w-[220px] h-24 -mb-2"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="traceGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#6366F1" />
                      <stop offset="50%" stopColor="#14B8A6" />
                      <stop offset="100%" stopColor="#2563EB" />
                    </linearGradient>
                  </defs>
                  <path d="M 10 20 H 95 V 60 H 210" fill="none" stroke="#CBD5E1" strokeWidth="2.5" />
                  <path d="M 10 100 H 95 V 60 H 210" fill="none" stroke="#CBD5E1" strokeWidth="2.5" />
                  <path
                    d="M 10 20 H 95 V 60 H 210"
                    fill="none"
                    stroke="url(#traceGrad)"
                    strokeWidth="3"
                    strokeLinecap="round"
                    className={styles.circuitTraceFlow}
                  />
                  <path
                    d="M 10 100 H 95 V 60 H 210"
                    fill="none"
                    stroke="url(#traceGrad)"
                    strokeWidth="3"
                    strokeLinecap="round"
                    className={styles.circuitTraceFlowSlow}
                  />
                </svg>

                <div
                  className={`${styles.hubAura} w-full rounded-3xl bg-gradient-to-br from-[#4F46E5] via-[#2563EB] to-[#0D9488] p-6 text-white relative overflow-hidden`}
                >
                  <div
                    className={`${styles.sparkleRise} h-2 w-2 bg-white/70 bottom-3 left-8`}
                    aria-hidden="true"
                  />
                  <div
                    className={`${styles.sparkleRise} h-1.5 w-1.5 bg-[#FDE68A] bottom-5 right-10`}
                    style={{ animationDelay: '1.4s' }}
                    aria-hidden="true"
                  />

                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-[11px] font-semibold">
                      <span className="h-2 w-2 rounded-full bg-[#34D399] animate-pulse" />
                      FESTIO Platform Core
                    </span>
                    <span className="text-xs font-bold text-blue-100">Module {activeNode.step}</span>
                  </div>

                  <h3 className="mt-4 text-xl font-bold tracking-tight">{activeNode.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-blue-50">{activeNode.detail}</p>

                  <div className="mt-5 pt-4 border-t border-white/20 flex items-center justify-between text-xs font-semibold text-blue-100">
                    <span>Built on modern web architecture</span>
                    <CheckCircle2 className="h-4 w-4 text-[#6EE7B7]" aria-hidden="true" />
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
