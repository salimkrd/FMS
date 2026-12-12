'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowRight, Menu, Sparkles, X } from 'lucide-react';
import { FestioLogo } from '@/components/brand/FestioLogo';
import { SmartStaffLoginLink } from '@/components/auth/SmartLoginLink';
import { trackContactClick, trackLoginClick } from '@/lib/analytics';

const NAV_ITEMS = [
  { label: 'Overview', href: '#how-it-works' },
  { label: 'Capabilities', href: '#features' },
  { label: 'Architecture', href: '#architecture' },
  { label: 'Public Site', href: '#public-site' },
  { label: 'Formats', href: '#formats' },
] as const;

export function LandingHeader() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 12);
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
    <header
      className={`sticky top-0 z-40 transition-all duration-200 ${
        scrolled
          ? 'bg-[#F8FAFF]/95 backdrop-blur-md border-b border-[#C7D2FE] shadow-[0_6px_24px_-12px_rgba(79,70,229,0.22)]'
          : 'bg-[#EEF2FF]/85 backdrop-blur-md border-b border-[#DCE4F7]/75'
      }`}
    >
      <div className="mx-auto max-w-6xl px-3.5 sm:px-8 h-[70px] flex items-center justify-between gap-2 sm:gap-6">
        <a
          href="#top"
          onClick={(e) => handleAnchorClick(e, '#top')}
          className="inline-flex items-center min-w-0 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] rounded-md"
          aria-label="FESTIO Home"
        >
          <FestioLogo variant="horizontal" size="md" />
        </a>

        <nav aria-label="Primary" className="hidden lg:flex items-center gap-5">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={(e) => handleAnchorClick(e, item.href)}
              className="text-sm font-medium text-[#475569] hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0 relative py-1 after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[2px] after:w-0 after:bg-gradient-to-r after:from-[#4F46E5] after:to-[#14B8A6] after:transition-all after:duration-200 hover:after:w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] rounded-xs"
            >
              {item.label}
            </a>
          ))}
          <Link
            href="/try-demo"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4338CA] hover:text-[#312E81] transition-colors whitespace-nowrap shrink-0 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] rounded-xs"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
            Live Demo
          </Link>
        </nav>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <a
            href="#contact"
            onClick={(e) => {
              trackContactClick('header_desktop');
              handleAnchorClick(e, '#contact');
            }}
            className="hidden sm:inline-flex items-center justify-center h-10 px-4 rounded-xl border border-[#C7D2FE] bg-[#F8FAFF] text-sm font-semibold text-[#1E1B4B] hover:bg-[#E0E7FF] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
          >
            Book Setup
          </a>
          <SmartStaffLoginLink
            href="/login"
            onBeforeNavigate={() => trackLoginClick('header')}
            className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 sm:px-5 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#2563EB] text-xs sm:text-sm font-semibold text-white hover:from-[#4338CA] hover:to-[#1D4ED8] transition-all shadow-[0_8px_20px_-8px_rgba(79,70,229,0.55)] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] focus-visible:ring-offset-2"
          >
            Login
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </SmartStaffLoginLink>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-landing-nav"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden inline-flex items-center justify-center h-10 w-10 rounded-xl border border-[#C7D2FE] bg-[#F8FAFF] text-[#0F172A] hover:bg-[#E0E7FF] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen ? (
        <nav
          id="mobile-landing-nav"
          aria-label="Mobile navigation"
          className="lg:hidden border-t border-[#DCE4F7] bg-[#F8FAFF] px-5 py-4"
        >
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => handleAnchorClick(e, item.href)}
                className="min-h-[44px] flex items-center px-3 rounded-xl text-sm font-medium text-[#0F172A] hover:bg-[#EEF2FF] transition-colors"
              >
                {item.label}
              </a>
            ))}
            <Link
              href="/try-demo"
              onClick={() => setMobileMenuOpen(false)}
              className="mt-1 min-h-[44px] flex items-center gap-2 px-3 rounded-xl text-sm font-semibold text-[#4338CA] hover:bg-[#EEF2FF] transition-colors"
            >
              <Sparkles className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
              <span>Live Demo Hub</span>
            </Link>
            <a
              href="#contact"
              onClick={(e) => {
                trackContactClick('header_mobile');
                handleAnchorClick(e, '#contact');
              }}
              className="mt-2 min-h-[44px] flex items-center justify-center rounded-xl border border-[#C7D2FE] bg-[#EEF2FF] text-sm font-semibold text-[#1E1B4B] hover:bg-[#E0E7FF] transition-colors"
            >
              Book Setup
            </a>
          </div>
        </nav>
      ) : null}
    </header>
  );
}
