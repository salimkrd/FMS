'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FESTIVAL_NAME_FONTS,
  festivalFontStylesheet,
  festivalNameFontFamily,
  DEFAULT_FESTIVAL_NAME_FONT
} from '@/domain/festivalFonts';

interface Props {
  value: string;
  onChange: (value: string) => void;
  previewName: string;
  label?: string;
  placeholder?: string;
  previewLabel?: string;
  testId?: string;
  variant?: 'light' | 'dark';
}

/** Searchable, keyboard-operable font selector with live Google Fonts preview. */
export function FestivalFontPicker({
  value,
  onChange,
  previewName,
  label = 'Festival Name Font',
  placeholder = 'Search fonts (e.g. Poppins, Anton, Outfit)...',
  previewLabel = 'Festival Name Preview',
  testId = 'festival-font-picker',
  variant = 'light',
}: Props) {
  const isDark = variant === 'dark';
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const matches = useMemo(
    () => FESTIVAL_NAME_FONTS.filter(font => font.name.toLowerCase().includes(query.trim().toLowerCase())),
    [query]
  );

  useEffect(() => {
    if (!open) return;
    // Preview each typeface, loaded only when the menu opens.
    const href = festivalFontStylesheet(FESTIVAL_NAME_FONTS.map(font => font.name));
    if (href && !document.getElementById('festival-name-font-options')) {
      const link = document.createElement('link');
      link.id = 'festival-name-font-options';
      link.rel = 'stylesheet';
      link.href = href;
      document.head.appendChild(link);
    }
    search.current?.focus();
    const outside = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', outside);
    return () => document.removeEventListener('mousedown', outside);
  }, [open]);

  const choose = (font: string) => {
    onChange(font);
    setOpen(false);
    setQuery('');
    setActive(0);
  };

  return <div ref={root} className="relative" data-testid={testId}>
    <label className={`block text-[11px] font-semibold uppercase tracking-wider mb-1 ${isDark ? 'text-slate-300' : 'text-[#111111]'}`}>
      {label} <span className="opacity-60 font-normal">({FESTIVAL_NAME_FONTS.length})</span>
    </label>
    <button type="button" aria-haspopup="listbox"
      aria-expanded={open}
      className={`w-full flex items-center justify-between gap-2 px-3 rounded-lg border text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer ${
        isDark
          ? 'min-h-[38px] bg-slate-900 border-slate-700 text-white'
          : 'min-h-[44px] bg-white border-[#E1E7EF] text-sm text-[#111111]'
      }`}
      onClick={() => { setOpen(old => !old); setQuery(''); setActive(0); }}>
      <span style={{ fontFamily: festivalNameFontFamily(value) }} className="font-bold truncate">{value || DEFAULT_FESTIVAL_NAME_FONT}</span>
      <span aria-hidden="true" className={isDark ? 'text-slate-400' : 'text-[#526070]'}>⌄</span>
    </button>
    {open && <div className={`absolute top-full mt-1 z-[60] w-full border rounded-lg shadow-xl p-2 ${
      isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-[#E1E7EF] text-[#111111]'
    }`}>
      <input ref={search} type="search" autoComplete="off" aria-label={`Search ${label}`}
        role="combobox" aria-controls={`${testId}-results`} aria-expanded="true"
        placeholder={placeholder}
        className={`w-full border rounded-md px-3 py-2 text-xs mb-2 focus:outline-none focus:ring-2 focus:ring-blue-500 ${
          isDark ? 'bg-slate-950 border-slate-700 text-white placeholder:text-slate-400' : 'bg-white border-[#E1E7EF] text-sm'
        }`}
        value={query} onChange={e => { setQuery(e.target.value); setActive(0); }}
        onKeyDown={e => {
          if (e.key === 'Escape') { e.preventDefault(); setOpen(false); }
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive(i => Math.min(i + 1, matches.length - 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setActive(i => Math.max(0, i - 1)); }
          if (e.key === 'Enter' && matches[active]) { e.preventDefault(); choose(matches[active].name); }
        }} />
      <div id={`${testId}-results`} role="listbox" aria-label={label} className="max-h-56 overflow-y-auto space-y-1">
        {matches.length ? matches.map((font, index) =>
          <button key={font.name}
            type="button" role="option" aria-selected={value === font.name}
            className={'w-full text-left px-3 py-1.5 rounded-md flex justify-between items-center gap-2 text-xs cursor-pointer ' +
              (active === index || value === font.name
                ? isDark ? 'bg-pink-600/25 text-pink-200' : 'bg-blue-50 text-blue-800'
                : isDark ? 'hover:bg-slate-800 text-slate-200' : 'hover:bg-slate-50')}
            onMouseEnter={() => setActive(index)}
            onClick={() => choose(font.name)}>
            <span className="truncate" style={{ fontFamily: font.family, fontSize: 16 }}>{font.name}</span>
            {value === font.name && <span aria-hidden="true" className={isDark ? 'text-pink-400' : 'text-blue-600'}>✓</span>}
          </button>
        ) : <p className={`p-3 text-xs ${isDark ? 'text-slate-400' : 'text-[#526070]'}`}>No matching fonts.</p>}
      </div>
    </div>}
    {previewLabel && (
      <div className={`rounded-lg border px-3 py-2 mt-2 ${
        isDark ? 'bg-slate-950/70 border-slate-800 text-white' : 'bg-[#F8FAFC] border-[#E1E7EF] text-[#111111]'
      }`}>
        <p className={`text-[10px] uppercase font-semibold mb-0.5 ${isDark ? 'text-slate-400' : 'text-[#526070]'}`}>{previewLabel}</p>
        <p className="text-base font-bold break-words" style={{ fontFamily: festivalNameFontFamily(value) }}>
          {previewName || 'Preview Text'}
        </p>
      </div>
    )}
  </div>;
}
