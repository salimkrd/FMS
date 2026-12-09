'use client';

import React, { useState, useMemo } from 'react';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { PublicPageDisabledState } from '@/components/layout/PublicPageDisabledState';
import { useFest } from '@/context/FestContext';
import { isPublicPageVisible } from '@/domain/publicI18n';
import { formatPublicFestivalDates } from '@/components/layout/PublicIcon';
import { ChampionshipPodium } from '@/components/domain/ChampionshipPodium';
import { buildDivisionTeamStandings } from '@/domain/publicChampionship';
import { Loader2, AlertCircle, Search } from 'lucide-react';

export default function PublicChampionshipPage() {
  const { teams, results, theme, teamsSyncState, resultsSyncState } = useFest();

  const [selectedDivision, setSelectedDivision] = useState<'ALL' | 'SENIOR' | 'GENERAL' | 'SUB_JUNIOR'>('ALL');
  const [teamQuery, setTeamQuery] = useState('');

  const sortedTeams = useMemo(() => {
    return [...teams].sort((a, b) => (b.totalPoints || 0) - (a.totalPoints || 0));
  }, [teams]);

  const displayedTeams = useMemo(() => {
    if (selectedDivision === 'ALL') {
      return sortedTeams.map(team => ({ ...team, pointsComplete: true, missingPointEntries: 0 }));
    }
    if (resultsSyncState !== 'ready') return [];
    return buildDivisionTeamStandings(teams, results, selectedDivision);
  }, [selectedDivision, sortedTeams, teams, results, resultsSyncState]);

  const divisionPointsIncomplete =
    selectedDivision !== 'ALL' && resultsSyncState === 'ready' && displayedTeams.some(team => !team.pointsComplete);
  const divisionStandingsUnavailable = selectedDivision !== 'ALL' && resultsSyncState !== 'ready';
  const divisionRankingUnavailable = divisionPointsIncomplete || divisionStandingsUnavailable;

  const totalFestPoints = useMemo(() => {
    if (divisionRankingUnavailable) return null;
    return displayedTeams.reduce((acc, team) => acc + (team.totalPoints || 0), 0);
  }, [displayedTeams, divisionRankingUnavailable]);

  const maxPoints = useMemo(
    () => Math.max(1, ...displayedTeams.map(t => t.totalPoints || 0)),
    [displayedTeams]
  );

  const filteredTableTeams = useMemo(() => {
    const q = teamQuery.trim().toLowerCase();
    return displayedTeams
      .map((team, idx) => ({ team, rank: idx + 1 }))
      .filter(({ team }) => {
        if (!q) return true;
        return (
          team.name.toLowerCase().includes(q) ||
          (team.code || '').toLowerCase().includes(q) ||
          (team.zone || '').toLowerCase().includes(q)
        );
      });
  }, [displayedTeams, teamQuery]);

  if (!isPublicPageVisible(theme, 'championship')) {
    return (
      <PublicLayout>
        <PublicPageDisabledState
          title="Team Championship Standings Unavailable"
          description="The public leaderboard page is currently hidden by the festival administrator."
        />
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <div className="public-page-stack relative max-w-6xl mx-auto space-y-12 py-6 sm:py-12">
        {/* Ambient Background Glows */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-[560px] h-[260px] rounded-full blur-[120px] opacity-15"
          style={{ backgroundColor: 'var(--fest-accent, #E6B450)' }}
        />

        {/* Editorial Oversized Two-Line Header */}
        <header className="relative z-10 space-y-4">
          <span className="fest-kicker block">
            {theme.institutionName?.trim() || 'Official Standings'} · {formatPublicFestivalDates(theme.festivalStartDate, theme.festivalEndDate)}
          </span>
          <h1 className="text-5xl sm:text-7xl lg:text-[5.25rem] font-extrabold tracking-[-0.04em] leading-[0.94]">
            <span className="block text-[var(--fest-section-heading,var(--fest-text,#F4EFE6))]">Team</span>
            <span
              className="block bg-clip-text text-transparent"
              style={{
                backgroundImage: `linear-gradient(90deg, var(--fest-accent, ${theme.accentColor || '#E6B450'}) 0%, var(--fest-secondary, #DF6B43) 100%)`,
              }}
            >
              points.
            </span>
          </h1>
          <p className="text-xs sm:text-sm text-[var(--fest-text-muted,#BDB4A6)] font-medium">
            {displayedTeams.length} teams competing ·{' '}
            <strong className="text-[var(--fest-text,#F4EFE6)] tabular-nums">
              {totalFestPoints === null ? 'Points unavailable' : `${totalFestPoints.toLocaleString()} total points`}
            </strong>
          </p>
        </header>

        {/* Sync States */}
        {teamsSyncState === 'loading' && sortedTeams.length === 0 && (
          <div className="p-12 text-center rounded-xl bg-[var(--fest-card,#272320)] border border-[var(--fest-container-border,rgba(255,255,255,0.12))]">
            <Loader2 className="w-7 h-7 animate-spin mx-auto mb-3" style={{ color: 'var(--fest-accent, #E6B450)' }} />
            <p className="text-sm font-semibold text-[var(--fest-card-text,var(--fest-text,#F4EFE6))]">Loading Team Standings…</p>
          </div>
        )}

        {teamsSyncState === 'error' && (
          <div role="alert" className="p-6 rounded-xl bg-red-950/30 border border-red-500/35 text-center">
            <AlertCircle className="w-6 h-6 text-red-400 mx-auto mb-2" />
            <p className="text-sm font-semibold text-red-200">Unable to synchronize team scores live.</p>
          </div>
        )}

        {selectedDivision !== 'ALL' && resultsSyncState === 'loading' && (
          <div className="p-6 text-center rounded-xl bg-[var(--fest-card,#272320)] border border-[var(--fest-container-border,rgba(255,255,255,0.12))]">
            <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" style={{ color: 'var(--fest-accent, #E6B450)' }} />
            <p className="text-xs text-[var(--fest-text-muted,#BDB4A6)]">Loading published results for this division…</p>
          </div>
        )}

        {divisionPointsIncomplete && (
          <div role="alert" className="p-4 rounded-xl bg-amber-950/30 border border-amber-500/35 text-xs text-amber-100">
            Some published result records do not contain official point values; division rankings are withheld until complete. No points are estimated from rank.
          </div>
        )}

        {/* Top 3 Elevated Podium */}
        {displayedTeams.length > 0 && !divisionRankingUnavailable && (
          <ChampionshipPodium teams={displayedTeams} />
        )}

        {/* Ranked Standings Table */}
        <section className="space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[rgba(var(--fest-text-rgb,244,239,230),0.12)] pb-5">
            <div>
              <span className="fest-kicker block mb-1.5">Final Table</span>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--fest-section-heading,var(--fest-text,#F4EFE6))]">
                {displayedTeams.length} teams ranked
              </h2>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 min-w-0">
              {/* Division Filter */}
              <div className="inline-flex max-w-full items-center gap-1 rounded-full bg-[var(--fest-card,#272320)] p-1 border border-[var(--fest-container-border,rgba(255,255,255,0.12))] overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {(
                  [
                    ['ALL', 'All'],
                    ['SENIOR', 'Senior'],
                    ['GENERAL', 'General'],
                    ['SUB_JUNIOR', 'Sub-Junior'],
                  ] as const
                ).map(([divKey, label]) => (
                  <button
                    key={divKey}
                    type="button"
                    onClick={() => setSelectedDivision(divKey)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                      selectedDivision === divKey
                        ? 'text-[var(--fest-on-accent,#1E1B19)]'
                        : 'text-[var(--fest-text-muted,#BDB4A6)] hover:text-[var(--fest-text,#F4EFE6)]'
                    }`}
                    style={
                      selectedDivision === divKey
                        ? { backgroundColor: 'var(--fest-accent, #E6B450)' }
                        : undefined
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Pill Team Search */}
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5"
                  style={{ color: 'var(--fest-accent, #E6B450)' }}
                  aria-hidden="true"
                />
                <input
                  type="search"
                  placeholder="Find a team…"
                  value={teamQuery}
                  onChange={e => setTeamQuery(e.target.value)}
                  className="w-full sm:w-52 rounded-full border border-[var(--fest-container-border,rgba(255,255,255,0.15))] bg-[var(--fest-card,#272320)] pl-9 pr-4 py-2 text-xs text-[var(--fest-card-text,var(--fest-text,#F4EFE6))] placeholder:text-[var(--fest-text-muted,#BDB4A6)]/60 focus:border-[var(--fest-accent,#E6B450)] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {filteredTableTeams.length === 0 ? (
            <div className="rounded-xl border border-[var(--fest-container-border,rgba(255,255,255,0.12))] bg-[var(--fest-card,#272320)] p-10 text-center text-sm text-[var(--fest-text-muted,#BDB4A6)]">
              {selectedDivision !== 'ALL' && resultsSyncState === 'ready' && !teamQuery.trim()
                ? 'No Published Results for This Division'
                : 'No matching teams found.'}
            </div>
          ) : (
            <div className="rounded-xl border border-[var(--fest-container-border,rgba(255,255,255,0.12))] bg-[var(--fest-card,#272320)] text-[var(--fest-card-text,var(--fest-text,#F4EFE6))] divide-y divide-[rgba(var(--fest-text-rgb,244,239,230),0.1)] overflow-hidden shadow-lg">
              {filteredTableTeams.map(({ team, rank }) => {
                const pct =
                  !divisionRankingUnavailable && team.pointsComplete
                    ? Math.max(4, Math.round(((team.totalPoints || 0) / maxPoints) * 100))
                    : 0;

                return (
                  <div key={team.id} className="relative px-4 sm:px-6 py-4">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                        <span
                          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-extrabold tabular-nums ${
                            rank <= 3
                              ? 'text-[var(--fest-on-accent,#1E1B19)]'
                              : 'bg-[rgba(var(--fest-text-rgb,244,239,230),0.08)] text-[var(--fest-text-muted,#BDB4A6)]'
                          }`}
                          style={
                            rank <= 3
                              ? { backgroundColor: 'var(--fest-accent, #E6B450)' }
                              : undefined
                          }
                        >
                          {divisionRankingUnavailable ? '—' : String(rank).padStart(2, '0')}
                        </span>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm sm:text-base font-bold text-[var(--fest-card-text,var(--fest-text,#F4EFE6))] truncate">
                              {team.name}
                            </h3>
                            <span className="hidden sm:inline-block rounded px-1.5 py-0.5 text-[10px] font-mono font-bold bg-[rgba(var(--fest-text-rgb,244,239,230),0.08)] text-[var(--fest-text-muted,#BDB4A6)]">
                              {team.code}
                            </span>
                          </div>
                          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--fest-text-muted,#BDB4A6)] mt-0.5">
                            <span className="whitespace-nowrap">
                              Solo {team.pointsComplete ? (team.soloPoints || 0) : '—'} · Group {team.pointsComplete ? (team.groupPoints || 0) : '—'}
                            </span>
                            <span className="whitespace-nowrap">
                              🥇 {team.firstCount || 0} 🥈 {team.secondCount || 0} 🥉 {team.thirdCount || 0}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0 tabular-nums">
                        <span className="text-lg sm:text-xl font-extrabold text-[var(--fest-card-text,var(--fest-text,#F4EFE6))]">
                          {team.pointsComplete ? (team.totalPoints || 0) : '—'}
                        </span>
                        <span className="ml-1 text-[10px] uppercase tracking-wider text-[var(--fest-text-muted,#BDB4A6)] font-semibold">
                          PTS
                        </span>
                      </div>
                    </div>

                    {pct > 0 && (
                      <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-[rgba(var(--fest-text-rgb,244,239,230),0.08)]">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: 'var(--fest-secondary, #C63D2F)',
                          }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </PublicLayout>
  );
}
