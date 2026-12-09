'use client';

import React from 'react';
import { Team } from '@/types/fest';

interface ChampionshipPodiumProps {
  teams: Team[];
}

export const ChampionshipPodium: React.FC<ChampionshipPodiumProps> = ({ teams }) => {
  const sorted = [...teams].sort((a, b) => (b.totalPoints || 0) - (a.totalPoints || 0));

  const first = sorted[0];
  const second = sorted[1];
  const third = sorted[2];

  if (!first) return null;

  const leaderMargin = second ? (first.totalPoints || 0) - (second.totalPoints || 0) : (first.totalPoints || 0);

  const renderCard = (
    team: Team,
    rank: 1 | 2 | 3,
    orderClass: string
  ) => {
    const isChampion = rank === 1;
    const label =
      rank === 1 ? 'Festival Champion' : rank === 2 ? 'Second Place' : 'Third Place';

    return (
      <div className={`col-span-1 min-w-0 ${orderClass}`}>
        <article
          className={`relative overflow-hidden rounded-2xl border p-5 sm:p-6 xl:p-7 transition-transform duration-300 hover:-translate-y-1 ${
            isChampion
              ? 'border-[var(--fest-accent,#E6B450)]/60 shadow-[0_24px_60px_-20px_rgba(var(--fest-accent-rgb,230,180,80),0.28)]'
              : 'border-[var(--fest-container-border,rgba(255,255,255,0.12))] shadow-xl'
          }`}
          style={{
            backgroundColor: 'var(--fest-card, #272320)',
            color: 'var(--fest-card-text, var(--fest-text, #F4EFE6))',
            ...(isChampion
              ? {
                  backgroundImage:
                    'linear-gradient(180deg, rgba(var(--fest-accent-rgb, 230, 180, 80), 0.1) 0%, transparent 100%)',
                }
              : {}),
          }}
        >
          {isChampion && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-16 -right-16 w-44 h-44 rounded-full blur-3xl opacity-25"
              style={{ backgroundColor: 'var(--fest-accent, #E6B450)' }}
            />
          )}

          <div className="relative z-10 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span
                  className="text-3xl sm:text-4xl font-extrabold tabular-nums leading-none block"
                  style={{
                    color: isChampion
                      ? 'var(--fest-accent, #E6B450)'
                      : 'var(--fest-text-muted, rgba(244, 239, 230, 0.5))',
                  }}
                >
                  {String(rank).padStart(2, '0')}
                </span>
                <span
                  className="mt-1.5 inline-block text-[10px] font-bold uppercase tracking-[0.2em]"
                  style={{
                    color: isChampion ? 'var(--fest-accent, #E6B450)' : 'var(--fest-text-muted, #BDB4A6)',
                  }}
                >
                  {label}
                </span>
              </div>

              <span
                className="inline-flex h-10 min-w-10 max-w-[96px] px-2 items-center justify-center rounded-lg border border-white/15 font-mono text-xs font-extrabold text-white shrink-0 truncate"
                style={{ backgroundColor: team.color || 'var(--fest-primary, #B93829)' }}
              >
                {team.code}
              </span>
            </div>

            <div>
              <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[var(--fest-card-text,var(--fest-text,#F4EFE6))] truncate">
                {team.name}
              </h3>
              <p className="text-xs text-[var(--fest-text-muted,#BDB4A6)] mt-0.5 truncate">
                {team.zone || team.managerName || 'Contingent'}
                {isChampion && leaderMargin > 0 ? ` · +${leaderMargin} pts ahead` : ''}
              </p>
            </div>

            <div className="pt-4 border-t border-[rgba(var(--fest-text-rgb,244,239,230),0.12)] flex flex-wrap items-baseline justify-between gap-x-3 gap-y-2">
              <div className="tabular-nums shrink-0">
                <span
                  className="text-3xl sm:text-4xl font-extrabold leading-none"
                  style={{
                    color: isChampion ? 'var(--fest-accent, #E6B450)' : 'var(--fest-card-text, var(--fest-text, #F4EFE6))',
                  }}
                >
                  {team.totalPoints || 0}
                </span>
                <span className="ml-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--fest-text-muted,#BDB4A6)]">
                  Points
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[var(--fest-text-muted,#BDB4A6)] shrink-0">
                <span title="First places">🥇 {team.firstCount || 0}</span>
                <span title="Second places">🥈 {team.secondCount || 0}</span>
                <span title="Third places">🥉 {team.thirdCount || 0}</span>
              </div>
            </div>
          </div>
        </article>
      </div>
    );
  };

  return (
    <section aria-label="Championship Podium" className="w-full">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-5 items-end">
        {first && renderCard(first, 1, 'order-1 sm:col-span-2 lg:order-2 lg:col-span-6 lg:-translate-y-4')}
        {second && renderCard(second, 2, 'order-2 sm:col-span-1 lg:order-1 lg:col-span-3')}
        {third && renderCard(third, 3, 'order-3 sm:col-span-1 lg:order-3 lg:col-span-3')}
      </div>
    </section>
  );
};
