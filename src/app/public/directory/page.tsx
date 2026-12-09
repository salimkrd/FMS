'use client';

import React, { useState, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { PublicPageDisabledState } from '@/components/layout/PublicPageDisabledState';
import { PosterDownloadDialog } from '@/components/domain/PosterDownloadDialog';
import { useFest } from '@/context/FestContext';
import { isPublicPageVisible } from '@/domain/publicI18n';
import { getPodiumResultRanks } from '@/domain/publicResults';
import { ArrowRight, Check, ChevronDown, ChevronUp, Search, Share2, Trophy, X } from 'lucide-react';

function DirectoryContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('q') || '';

  const { results, categories, competitions, competitionsSyncState, theme, resultsSyncState, portalUrls } = useFest();
  const festivalName = theme.festivalName?.trim() || 'Festival';

  const [search, setSearch] = useState(initialQuery);
  const [prevInitialQuery, setPrevInitialQuery] = useState(initialQuery);
  if (prevInitialQuery !== initialQuery) {
    setPrevInitialQuery(initialQuery);
    setSearch(initialQuery);
  }

  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedType, setSelectedType] = useState<string>('ALL');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [showAllRows, setShowAllRows] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const publishedResults = useMemo(
    () => results.filter(r => r.resultStatus === 'PUBLISHED'),
    [results]
  );

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return publishedResults.filter(res => {
      const matchesSearch =
        !query ||
        res.competitionName.toLowerCase().includes(query) ||
        res.competitionCode.toLowerCase().includes(query) ||
        res.categoryName.toLowerCase().includes(query) ||
        res.stageName.toLowerCase().includes(query) ||
        res.ranks.some(
          rk =>
            rk.candidateName.toLowerCase().includes(query) ||
            rk.bib.toLowerCase().includes(query) ||
            `#${rk.bib.toLowerCase()}`.includes(query) ||
            rk.teamName.toLowerCase().includes(query) ||
            rk.teamCode.toLowerCase().includes(query)
        );

      const matchesCat = selectedCategory === 'ALL' || res.categoryName === selectedCategory;
      const matchesType = selectedType === 'ALL' || res.type === selectedType;

      return matchesSearch && matchesCat && matchesType;
    });
  }, [publishedResults, search, selectedCategory, selectedType]);

  const isFiltered = Boolean(search.trim() || selectedCategory !== 'ALL' || selectedType !== 'ALL');
  const visibleResults = showAllRows || isFiltered ? filtered : filtered.slice(0, 15);

  const toggleExpand = (id: string) => {
    setExpandedIds(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handleResetFilters = () => {
    setSearch('');
    setSelectedCategory('ALL');
    setSelectedType('ALL');
  };

  const handleShareRow = async (competitionId: string) => {
    if (typeof window === 'undefined') return;
    const url = `${window.location.origin}${portalUrls.publicCompetition}/${competitionId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(competitionId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  if (!isPublicPageVisible(theme, 'results')) {
    return (
      <PublicPageDisabledState
        title="Results Directory Unavailable"
        description="Published results pages are currently hidden by the festival administrator."
      />
    );
  }

  return (
    <div className="public-page-stack relative max-w-5xl mx-auto w-full space-y-8 py-4 sm:py-8">
      {/* Editorial Header */}
      <header className="relative space-y-3 border-b border-[rgba(var(--fest-text-rgb,244,239,230),0.12)] pb-7">
        <span className="fest-kicker block">Published Results</span>
        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[var(--fest-section-heading,var(--fest-text,#F4EFE6))]">
          Results
        </h1>
        <p className="text-sm text-[var(--fest-text-muted,#BDB4A6)] max-w-2xl leading-relaxed">
          Every published result from {festivalName}. Results appear live as the jury publishes them.
        </p>

        <div className="pt-3 flex flex-wrap items-center gap-3 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--fest-text-muted,#BDB4A6)]">
          <span>
            <strong className="font-extrabold tabular-nums" style={{ color: 'var(--fest-accent, #E6B450)' }}>
              {publishedResults.length}
            </strong>{' '}
            {competitionsSyncState === 'loading'
              ? 'results published (Loading event total…)'
              : competitionsSyncState === 'ready' && competitions.length > 0
                ? `of ${competitions.length} results published`
                : 'results published'}
          </span>
          {resultsSyncState === 'ready' && (
            <span className="inline-flex items-center gap-1.5 text-[11px] text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Live
            </span>
          )}
        </div>
      </header>

      {/* Clean Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--fest-text-muted,#BDB4A6)]" aria-hidden="true" />
          <input
            id="searchDirectory"
            type="search"
            placeholder="Search competition, candidate, chest #, or team…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full h-11 rounded-lg border border-[var(--fest-container-border,rgba(255,255,255,0.15))] bg-[var(--fest-card,#272320)] pl-10 pr-9 text-sm text-[var(--fest-card-text,var(--fest-text,#F4EFE6))] placeholder:text-[var(--fest-text-muted,#BDB4A6)]/60 focus:border-[var(--fest-accent,#E6B450)] focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search input"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--fest-text-muted,#BDB4A6)] hover:text-[var(--fest-text,#F4EFE6)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <select
          aria-label="Filter by Category"
          value={selectedCategory}
          onChange={e => setSelectedCategory(e.target.value)}
          className="h-11 sm:w-52 rounded-lg border border-[var(--fest-container-border,rgba(255,255,255,0.15))] bg-[var(--fest-card,#272320)] px-3.5 text-sm text-[var(--fest-card-text,var(--fest-text,#F4EFE6))] focus:border-[var(--fest-accent,#E6B450)] focus:outline-none cursor-pointer"
        >
          <option value="ALL">All categories</option>
          {categories.map(cat => (
            <option key={cat.id} value={cat.name}>
              {cat.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by Competition Format"
          value={selectedType}
          onChange={e => setSelectedType(e.target.value)}
          className="h-11 sm:w-44 rounded-lg border border-[var(--fest-container-border,rgba(255,255,255,0.15))] bg-[var(--fest-card,#272320)] px-3.5 text-sm text-[var(--fest-card-text,var(--fest-text,#F4EFE6))] focus:border-[var(--fest-accent,#E6B450)] focus:outline-none cursor-pointer"
        >
          <option value="ALL">All formats</option>
          <option value="SOLO">Individual</option>
          <option value="GROUP">Group</option>
        </select>
      </div>

      {/* Results List */}
      {resultsSyncState === 'loading' && publishedResults.length === 0 ? (
        <div className="rounded-xl border border-[var(--fest-container-border,rgba(255,255,255,0.12))] bg-[var(--fest-card,#272320)] p-12 text-center">
          <div className="w-7 h-7 rounded-full border-2 border-[var(--fest-accent,#E6B450)] border-t-transparent animate-spin mx-auto mb-3" />
          <p className="text-sm font-semibold text-[var(--fest-card-text,var(--fest-text,#F4EFE6))]">Loading published results…</p>
        </div>
      ) : resultsSyncState === 'error' ? (
        <div role="alert" className="rounded-xl border border-red-500/35 bg-red-950/30 p-6 text-center text-sm text-red-200">
          Unable to synchronize results live. Please refresh when connected.
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-[var(--fest-container-border,rgba(255,255,255,0.12))] bg-[var(--fest-card,#272320)] p-12 text-center space-y-3">
          <p className="text-base font-bold text-[var(--fest-card-text,var(--fest-text,#F4EFE6))]">No Results Found</p>
          <p className="text-xs text-[var(--fest-text-muted,#BDB4A6)] max-w-md mx-auto">
            {search
              ? `No published competition matches "${search}".`
              : 'No published results found for the selected category or format.'}
          </p>
          {isFiltered && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer"
              style={{ backgroundColor: 'var(--fest-secondary, #C63D2F)', color: 'var(--fest-on-secondary, #FFFDF8)' }}
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border border-[var(--fest-container-border,rgba(255,255,255,0.12))] bg-[var(--fest-card,#272320)] text-[var(--fest-card-text,var(--fest-text,#F4EFE6))] divide-y divide-[rgba(var(--fest-text-rgb,244,239,230),0.1)] overflow-hidden shadow-lg">
            {visibleResults.map((res, idx) => {
              const isExpanded = Boolean(expandedIds[res.id]);
              const podiumRanks = getPodiumResultRanks(res.ranks);
              const numberLabel = String(filtered.length - idx).padStart(2, '0');

              return (
                <article key={res.id} className="transition-colors">
                  <button
                    type="button"
                    onClick={() => toggleExpand(res.id)}
                    aria-expanded={isExpanded}
                    className="w-full flex items-center justify-between gap-4 px-4 sm:px-6 py-4 text-left hover:bg-[rgba(var(--fest-text-rgb,244,239,230),0.04)] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                      <span
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[rgba(var(--fest-text-rgb,244,239,230),0.12)] bg-[rgba(var(--fest-text-rgb,244,239,230),0.06)] font-mono text-xs font-extrabold tabular-nums"
                        style={{ color: 'var(--fest-accent, #E6B450)' }}
                      >
                        {numberLabel}
                      </span>
                      <div className="min-w-0">
                        <h2 className="text-sm sm:text-base font-bold text-[var(--fest-card-text,var(--fest-text,#F4EFE6))] truncate">
                          {res.competitionName}
                        </h2>
                        <p className="text-xs text-[var(--fest-text-muted,#BDB4A6)] mt-0.5 truncate">
                          {res.categoryName} · {res.type === 'GROUP' ? 'Group' : 'Individual'}
                          {res.stageName ? ` · ${res.stageName}` : ''}
                        </p>
                      </div>
                    </div>

                    <span className="shrink-0 text-[var(--fest-text-muted,#BDB4A6)]">
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </span>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-[rgba(var(--fest-text-rgb,244,239,230),0.1)] bg-[rgba(var(--fest-text-rgb,244,239,230),0.04)] px-4 sm:px-6 py-4 space-y-4">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse min-w-[480px]">
                          <thead>
                            <tr className="border-b border-[rgba(var(--fest-text-rgb,244,239,230),0.1)] text-[10px] uppercase tracking-[0.16em] text-[var(--fest-text-muted,#BDB4A6)]">
                              <th className="py-2 pr-3 w-16">Rank</th>
                              <th className="py-2 px-3">Participant</th>
                              <th className="py-2 px-3">Team</th>
                              <th className="py-2 pl-3 text-right w-20">Grade</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[rgba(var(--fest-text-rgb,244,239,230),0.06)]">
                            {podiumRanks.map(rk => (
                              <tr key={rk.registrationId}>
                                <td className="py-2.5 pr-3 font-bold tabular-nums">
                                  {rk.rank === 1 ? (
                                    <span className="inline-flex items-center gap-1" style={{ color: 'var(--fest-accent, #E6B450)' }}>
                                      <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                                      <span>1</span>
                                    </span>
                                  ) : (
                                    <span className="text-[var(--fest-text-muted,#BDB4A6)] pl-1">{rk.rank}</span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3">
                                  <span
                                    className="font-bold block"
                                    style={rk.rank === 1 ? { color: 'var(--fest-accent, #E6B450)' } : { color: 'var(--fest-card-text, var(--fest-text, #F4EFE6))' }}
                                  >
                                    {rk.candidateName}
                                  </span>
                                  <span className="text-[11px] font-mono text-[var(--fest-text-muted,#BDB4A6)]">Chest #{rk.bib}</span>
                                </td>
                                <td className="py-2.5 px-3 text-[var(--fest-text-muted,#BDB4A6)]">
                                  {rk.teamName}
                                </td>
                                <td className="py-2.5 pl-3 text-right">
                                  <span className="inline-flex items-center justify-center min-w-[28px] rounded border border-[rgba(var(--fest-text-rgb,244,239,230),0.15)] bg-[rgba(var(--fest-text-rgb,244,239,230),0.06)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--fest-card-text,var(--fest-text,#F4EFE6))]">
                                    {rk.grade || '—'}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[rgba(var(--fest-text-rgb,244,239,230),0.1)]">
                        <div className="flex flex-wrap items-center gap-2">
                          <PosterDownloadDialog result={res} theme={theme} />
                          <button
                            type="button"
                            onClick={() => void handleShareRow(res.competitionId)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(var(--fest-text-rgb,244,239,230),0.16)] bg-[var(--fest-card,#272320)] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--fest-card-text,var(--fest-text,#F4EFE6))] hover:border-[var(--fest-accent,#E6B450)] cursor-pointer"
                          >
                            {copiedId === res.competitionId ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Share2 className="w-3.5 h-3.5" />
                                <span>Share</span>
                              </>
                            )}
                          </button>
                        </div>

                        <Link
                          href={`${portalUrls.publicCompetition}/${res.competitionId}`}
                          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider hover:opacity-80"
                          style={{ color: 'var(--fest-accent, #E6B450)' }}
                        >
                          <span>Full Scorecard</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {!isFiltered && !showAllRows && filtered.length > 15 && (
            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => setShowAllRows(true)}
                className="px-5 py-2.5 rounded-lg border border-[var(--fest-container-border,rgba(255,255,255,0.15))] bg-[var(--fest-card,#272320)] text-xs font-bold uppercase tracking-[0.14em] text-[var(--fest-card-text,var(--fest-text,#F4EFE6))] hover:border-[var(--fest-accent,#E6B450)] transition-colors cursor-pointer"
              >
                View all {filtered.length} results
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function PublicResultsDirectoryPage() {
  return (
    <PublicLayout>
      <Suspense
        fallback={
          <div className="p-12 text-center rounded-xl border border-[var(--fest-container-border,rgba(255,255,255,0.12))] bg-[var(--fest-card,#272320)] max-w-xl mx-auto text-xs text-[var(--fest-text-muted,#BDB4A6)]">
            Loading results directory…
          </div>
        }
      >
        <DirectoryContent />
      </Suspense>
    </PublicLayout>
  );
}
