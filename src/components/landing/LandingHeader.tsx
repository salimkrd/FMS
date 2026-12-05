'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, MotionConfig, motion, useScroll, useSpring } from 'motion/react';
import { ArrowRight, Menu, X } from 'lucide-react';
import { FestioLogo } from '@/components/brand/FestioLogo';
import { EASE_ENTERPRISE } from './MotionPrimitives';

const NAV_ITEMS = [
  { label: 'Overview', href: '#overview' },
  { label: 'Specifications', href: '#specifications' },
  { label: 'Architecture', href: '#architecture' },
  { label: 'About', href: '#about' },
] as const;

export function LandingHeader() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { scrollYProgress } = useScroll();
  const progressScale = useSpring(scrollYProgress, {
    stiffness: 300,
    damping: 36,
    restDelta: 0.001,
  });

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 10);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleAnchorClick = (event: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (!href.startsWith('#')) return;
    const target = document.getElementById(href.slice(1));
    if (!target) return;

    event.preventDefault();
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
    window.history.replaceState(null, '', href);
    setMobileMenuOpen(false);
  };

  return (
    <MotionConfig reducedMotion="user">
    <header
      className={`sticky top-0 z-40 transition-colors duration-200 ${
        scrolled
          ? 'bg-white/95 backdrop-blur-md border-b border-[#E2E8F0] shadow-[0_1px_12px_rgba(20,33,61,0.04)]'
          : 'bg-[#F7F9FC]/92 backdrop-blur-md border-b border-[#E2E8F0]/75'
      }`}
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8 h-[68px] flex items-center justify-between gap-8">
        <a
          href="#top"
          onClick={(e) => handleAnchorClick(e, '#top')}
          className="inline-flex items-center whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-md"
          aria-label="FESTIO Home"
        >
          <FestioLogo variant="horizontal" size="md" />
        </a>

        <nav aria-label="Primary" className="hidden md:flex items-center gap-7">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={(e) => handleAnchorClick(e, item.href)}
              className="text-sm font-medium text-[#64748B] hover:text-[#14213D] transition-colors whitespace-nowrap shrink-0 relative py-1 after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[1.5px] after:w-full after:origin-left after:scale-x-0 after:bg-[#2563EB] after:transition-transform after:duration-200 hover:after:scale-x-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-xs"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <a
            href="#contact"
            onClick={(e) => handleAnchorClick(e, '#contact')}
            className="hidden sm:inline-flex items-center justify-center h-10 px-4 rounded-lg border border-[#E2E8F0] bg-white text-sm font-medium text-[#14213D] hover:bg-[#F1F5F9] hover:border-[#CBD5E1] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            Contact
          </a>
          <Link
            href="/login"
            className="group inline-flex items-center justify-center gap-1.5 h-10 px-5 rounded-lg bg-[#2563EB] text-sm font-semibold text-white hover:bg-[#1D4ED8] transition-colors shadow-[0_1px_2px_rgba(37,99,235,0.28)] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
          >
            Login
            <ArrowRight
              className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-landing-nav"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex items-center justify-center h-10 w-10 rounded-lg border border-[#E2E8F0] bg-white text-[#14213D] hover:bg-[#F1F5F9] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Precision hairline scroll progress indicator */}
      <motion.div
        aria-hidden="true"
        style={{ scaleX: progressScale }}
        className="h-[2px] w-full origin-left bg-gradient-to-r from-[#172554] via-[#2563EB] to-[#14B8A6] opacity-85"
      />

      <AnimatePresence initial={false}>
        {mobileMenuOpen ? (
          <motion.nav
            id="mobile-landing-nav"
            aria-label="Mobile navigation"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: EASE_ENTERPRISE }}
            className="md:hidden border-t border-[#E2E8F0] bg-white px-5 py-4"
          >
            <div className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => handleAnchorClick(e, item.href)}
                  className="min-h-[44px] flex items-center px-3 rounded-lg text-sm font-medium text-[#14213D] hover:bg-[#F7F9FC] transition-colors"
                >
                  {item.label}
                </a>
              ))}
              <a
                href="#contact"
                onClick={(e) => handleAnchorClick(e, '#contact')}
                className="mt-2 min-h-[44px] flex items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F7F9FC] text-sm font-medium text-[#14213D] hover:bg-[#EFF4FA] transition-colors"
              >
                Contact
              </a>
            </div>
          </motion.nav>
        ) : null}
      </AnimatePresence>
    </header>
    </MotionConfig>
  );
}
