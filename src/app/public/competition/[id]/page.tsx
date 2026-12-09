'use client';

import React, { useEffect, useState, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { PublicPageDisabledState } from '@/components/layout/PublicPageDisabledState';
import type { ResultRank } from '@/types/fest';
import { useFest } from '@/context/FestContext';
import { isPublicPageVisible, isPublicSectionVisible } from '@/domain/publicI18n';
import { PosterDownloadDialog } from '@/components/domain/PosterDownloadDialog';
import { getPublishedOfficialPoints } from '@/domain/publicChampionship';
import { formatPublicPodiumSummary, getPodiumResultRanks } from '@/domain/publicResults';
import { ArrowLeft, Check, Copy, Loader2, Share2, Trophy } from 'lucide-react';

interface WinnerPhotoProps {
  rank: ResultRank;
  photoUrl?: string;
  className: string;
}

function WinnerPhoto({ rank, photoUrl = '', className }: WinnerPhotoProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const initials =
    (rank.candidateName || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part.charAt(0).toUpperCase())
      .join('') || '•';

  return (
    <div className={`${className} mx-auto overflow-hidden text-center shrink-0`}>
      {photoUrl && !imageFailed ? (
        <img
          src={photoUrl}
          alt={rank.candidateName ? `${rank.candidateName} profile photo` : 'Participant photo'}
          className="h-full w-full object-cover"
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <div
          className="flex h-full w-full items-center justify-center bg-[#1E1B19] text-sm sm:text-base font-extrabold border border-white/10"
          style={{ color: 'var(--fest-accent, #E6B450)' }}
          aria-label="Participant photo placeholder"
        >
          {initials}
        </div>
      )}
    </div>
  );
}

interface PodiumLaureateCardProps {
  rank: ResultRank;
  position: 1 | 2 | 3;
  photoUrl?: string;
}

function PodiumLaureateCard({ rank, position, photoUrl }: PodiumLaureateCardProps) {
  const isGold = position === 1;
  const isSilver = position === 2;
  const positionTitle = isGold
    ? 'Rank 01 · First Place'
    : isSilver
      ? 'Rank 02 · Second Place'
      : 'Rank 03 · Third Place';
  const points = getPublishedOfficialPoints(rank);

  return (
    <article
      className={`rounded-2xl border p-5 sm:p-6 flex flex-col justify-between transition-transform duration-300 hover:-translate-y-1 ${
        isGold
          ? 'border-[var(--fest-accent,#E6B450)]/60 shadow-[0_24px_50px_-20px_rgba(var(--fest-accent-rgb,230,180,80),0.28)]'
          : 'border-[var(--fest-container-border,rgba(255,255,255,0.12))] shadow-xl'
      }`}
      style={{
        backgroundColor: 'var(--fest-card, #272320)',
        color: 'var(--fest-card-text, var(--fest-text, #F4EFE6))',
        ...(isGold
          ? {
              backgroundImage:
                'linear-gradient(180deg, rgba(var(--fest-accent-rgb, 230, 180, 80), 0.1) 0%, transparent 100%)',
            }
          : {}),
      }}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`text-[10px] font-bold uppercase tracking-widest rounded px-2.5 py-1 ${
              isGold ? 'text-[var(--fest-on-accent,#1E1B19)]' : 'bg-[rgba(var(--fest-text-rgb,244,239,230),0.1)] text-[var(--fest-card-text,var(--fest-text,#F4EFE6))]'
            }`}
            style={isGold ? { backgroundColor: 'var(--fest-accent, #E6B450)' } : undefined}
          >
            {positionTitle}
          </span>
          <span className="text-xs font-mono font-bold text-[var(--fest-text-muted,#BDB4A6)]">
            Chest #{rank.bib}
          </span>
        </div>

        <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden bg-[var(--fest-surface,#1E1B19)] border border-[rgba(var(--fest-text-rgb,244,239,230),0.12)]">
          <WinnerPhoto
            key={`${rank.registrationId}:${photoUrl || ''}`}
            rank={rank}
            photoUrl={photoUrl}
            className="w-full h-full"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent pointer-events-none" />
          <div className="absolute bottom-2.5 left-3 right-3">
            <span className="inline-block max-w-full truncate text-[10px] font-mono uppercase tracking-wider bg-black/70 px-2.5 py-1 rounded font-bold border border-white/15 text-[#F4EFE6]">
              {rank.teamName} ({rank.teamCode})
            </span>
          </div>
        </div>

        <div>
          <h3 className="text-lg sm:text-xl font-bold text-[var(--fest-card-text,var(--fest-text,#F4EFE6))] leading-snug break-words">
            {rank.candidateName}
          </h3>
          <p className="text-xs text-[var(--fest-text-muted,#BDB4A6)] mt-0.5">{rank.teamName}</p>
        </div>

        <div className="bg-[rgba(var(--fest-text-rgb,244,239,230),0.06)] p-3 rounded-xl border border-[rgba(var(--fest-text-rgb,244,239,230),0.1)] flex items-center justify-between font-mono">
          <div>
            <span className="text-[10px] uppercase tracking-wider block text-[var(--fest-text-muted,#BDB4A6)]">Grade</span>
            <span className="text-base font-extrabold text-[var(--fest-card-text,var(--fest-text,#F4EFE6))]">
              {rank.grade || '—'}
            </span>
          </div>
          <div className="text-right">
            <span className="text-[10px] uppercase tracking-wider block text-[var(--fest-text-muted,#BDB4A6)]">Points</span>
            <span className="text-base font-extrabold" style={{ color: 'var(--fest-accent, #E6B450)' }}>
              {points === null ? 'Unavailable' : `+${points} PTS`}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}

function CompetitionDetailContent() {
  const params = useParams<{ id: string }>();
  const compId = params?.id;
  const { results, theme, resultsSyncState, portalUrls, scopedHeaders } = useFest();

  const [copied, setCopied] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);

  const result = useMemo(() => {
    return results.find(
      r => (r.competitionId === compId || r.id === compId) && r.resultStatus === 'PUBLISHED'
    );
  }, [results, compId]);

  const podiumRanks = result ? getPodiumResultRanks(result.ranks) : [];
  const rank1s = podiumRanks.filter(rank => rank.rank === 1);
  const rank2s = podiumRanks.filter(rank => rank.rank === 2);
  const rank3s = podiumRanks.filter(rank => rank.rank === 3);

  const [winnerPhotos, setWinnerPhotos] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    if (!result || result.resultStatus !== 'PUBLISHED') {
      return () => {
        active = false;
      };
    }

    fetch(`/api/public/results/${encodeURIComponent(result.id)}/winner-photos`, {
      cache: 'no-store',
      headers: scopedHeaders()
    })
      .then(async response => {
        if (!response.ok) return { photos: {} as Record<string, string> };
        const payload = await response.json();
        return payload && payload.photos && typeof payload.photos === 'object'
          ? { photos: payload.photos as Record<string, string> }
          : { photos: {} as Record<string, string> };
      })
      .then(payload => {
        if (active) setWinnerPhotos(payload.photos);
      })
      .catch(() => {
        if (active) setWinnerPhotos({});
      });

    return () => {
      active = false;
    };
  }, [result, scopedHeaders]);

  const handleShare = async () => {
    setShareError(null);
    try {
      if (typeof window !== 'undefined') {
        await navigator.clipboard.writeText(window.location.href);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
    } catch {
      setShareError('Unable to copy the link. You can copy it from your address bar.');
    }
  };

  const handleWhatsAppShare = () => {
    if (typeof window !== 'undefined') {
      const text = encodeURIComponent(
        `*${theme.festivalName?.trim() || 'Official Festival'} — Official Result*\n🏆 *${result?.competitionName}* (${result?.categoryName})\n${formatPublicPodiumSummary(podiumRanks)}\n\nView scorecard: ${window.location.href}`
      );
      window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
    }
  };

  if (!isPublicPageVisible(theme, 'results')) {
    return (
      <PublicPageDisabledState
        title="Competition Scorecards Unavailable"
        description="Published results and competition scorecards are currently hidden by the festival administrator."
      />
    );
  }

  if (resultsSyncState === 'loading' && !result) {
    return (
      <div className="p-12 text-center rounded-xl bg-[var(--fest-card,#272320)] border border-[var(--fest-container-border,rgba(255,255,255,0.12))] max-w-xl mx-auto my-8">
        <Loader2 className="w-7 h-7 animate-spin mx-auto mb-3" style={{ color: 'var(--fest-accent, #E6B450)' }} />
        <p className="text-sm font-semibold text-[var(--fest-card-text,var(--fest-text,#F4EFE6))]">Loading Competition Scorecard…</p>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="p-10 sm:p-14 text-center rounded-2xl bg-[var(--fest-card,#272320)] border border-[var(--fest-container-border,rgba(255,255,255,0.12))] max-w-2xl mx-auto my-8 space-y-4">
        <Trophy className="w-10 h-10 mx-auto opacity-70" style={{ color: 'var(--fest-accent, #E6B450)' }} />
        <h2 className="text-xl sm:text-2xl font-bold text-[var(--fest-card-text,var(--fest-text,#F4EFE6))]">Competition Result Not Found</h2>
        <p className="text-xs text-[var(--fest-text-muted,#BDB4A6)] max-w-md mx-auto leading-relaxed">
          This competition result may still be under jury review and has not yet been published.
        </p>
        <div className="pt-2">
          <Link
            href={portalUrls.publicDirectory}
            className="px-4 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2"
            style={{ backgroundColor: 'var(--fest-secondary, #C63D2F)', color: 'var(--fest-on-secondary, #FFFDF8)' }}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Results</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="public-page-stack space-y-8 max-w-6xl mx-auto py-4 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={portalUrls.publicDirectory}
          className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[var(--fest-text-muted,#BDB4A6)] hover:text-[var(--fest-text,#F4EFE6)] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>All Results</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {isPublicSectionVisible(theme, 'posters') && <PosterDownloadDialog result={result} theme={theme} />}
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--fest-container-border,rgba(255,255,255,0.15))] bg-[var(--fest-card,#272320)] px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-[var(--fest-card-text,var(--fest-text,#F4EFE6))] hover:border-[var(--fest-accent,#E6B450)] cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy Link'}</span>
          </button>
          <button
            type="button"
            onClick={handleWhatsAppShare}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--fest-container-border,rgba(255,255,255,0.15))] bg-[var(--fest-card,#272320)] px-3.5 py-2 text-xs font-bold uppercase tracking-wider hover:border-[var(--fest-accent,#E6B450)] cursor-pointer"
            style={{ color: 'var(--fest-accent, #E6B450)' }}
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Share</span>
          </button>
        </div>
      </div>

      {shareError && (
        <div role="alert" className="p-3 rounded-lg bg-red-950/30 border border-red-500/35 text-xs text-red-200">
          {shareError}
        </div>
      )}

      {/* Editorial Competition Header */}
      <header className="border-b border-[rgba(var(--fest-text-rgb,244,239,230),0.12)] pb-7 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="fest-kicker">#{result.competitionCode} · {result.categoryName}</span>
          <span className="rounded px-2 py-0.5 text-[10px] font-bold uppercase bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
            Published
          </span>
        </div>
        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[var(--fest-section-heading,var(--fest-text,#F4EFE6))]">
          {result.competitionName}
        </h1>
        <p className="text-xs sm:text-sm text-[var(--fest-text-muted,#BDB4A6)]">
          {result.stageName || 'Main Stage'} · {result.type === 'GROUP' ? 'Group Competition' : 'Individual Competition'}
          {result.publishedDate ? ` · Published ${result.publishedDate}` : ''}
        </p>
      </header>

      {/* Podium Spotlight */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-5 items-start">
        <div className="sm:col-span-1 lg:col-span-4 order-2 lg:order-1 space-y-5">
          {rank2s.map(rank => (
            <PodiumLaureateCard
              key={rank.registrationId}
              rank={rank}
              position={2}
              photoUrl={winnerPhotos[rank.registrationId]}
            />
          ))}
        </div>

        <div className="sm:col-span-2 lg:col-span-4 order-1 lg:order-2 space-y-5 lg:-translate-y-3">
          {rank1s.map(rank => (
            <PodiumLaureateCard
              key={rank.registrationId}
              rank={rank}
              position={1}
              photoUrl={winnerPhotos[rank.registrationId]}
            />
          ))}
        </div>

        <div className="sm:col-span-1 lg:col-span-4 order-3 space-y-5">
          {rank3s.map(rank => (
            <PodiumLaureateCard
              key={rank.registrationId}
              rank={rank}
              position={3}
              photoUrl={winnerPhotos[rank.registrationId]}
            />
          ))}
        </div>
      </section>

      {/* Full Tabulation Register */}
      <section className="rounded-xl border border-[var(--fest-container-border,rgba(255,255,255,0.12))] bg-[var(--fest-card,#272320)] text-[var(--fest-card-text,var(--fest-text,#F4EFE6))] overflow-hidden shadow-lg">
        <div className="px-5 py-4 border-b border-[rgba(var(--fest-text-rgb,244,239,230),0.1)] flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="fest-kicker block">Tabulation Register</span>
            <h2 className="text-lg font-bold text-[var(--fest-card-text,var(--fest-text,#F4EFE6))] mt-0.5">All Evaluated Participants</h2>
          </div>
          <span className="text-xs font-mono text-[var(--fest-text-muted,#BDB4A6)]">{result.ranks.length} entries</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[rgba(var(--fest-text-rgb,244,239,230),0.1)] bg-[rgba(var(--fest-text-rgb,244,239,230),0.05)] text-[10px] uppercase tracking-[0.16em] text-[var(--fest-text-muted,#BDB4A6)]">
                <th className="py-3 px-4 w-20 text-center">Rank</th>
                <th className="py-3 px-4">Participant</th>
                <th className="py-3 px-4">Chest #</th>
                <th className="py-3 px-4">Team</th>
                <th className="py-3 px-4 text-center">Grade</th>
                <th className="py-3 px-4 text-right">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(var(--fest-text-rgb,244,239,230),0.1)]">
              {result.ranks.map(rk => (
                <tr key={rk.registrationId} className="hover:bg-[rgba(var(--fest-text-rgb,244,239,230),0.03)] transition-colors">
                  <td className="py-3.5 px-4 text-center font-bold tabular-nums">
                    {rk.rank ? (
                      <span
                        className="inline-flex h-6 min-w-[28px] items-center justify-center rounded px-1.5"
                        style={
                          rk.rank === 1
                            ? { backgroundColor: 'var(--fest-accent, #E6B450)', color: 'var(--fest-on-accent, #1E1B19)' }
                            : { backgroundColor: 'rgba(var(--fest-text-rgb,244,239,230),0.08)', color: 'var(--fest-card-text, var(--fest-text, #F4EFE6))' }
                        }
                      >
                        {rk.rank}
                      </span>
                    ) : (
                      <span className="text-[var(--fest-text-muted,#BDB4A6)]">—</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 font-bold text-[var(--fest-card-text,var(--fest-text,#F4EFE6))] text-sm">{rk.candidateName}</td>
                  <td className="py-3.5 px-4 font-mono text-[var(--fest-text-muted,#BDB4A6)]">#{rk.bib}</td>
                  <td className="py-3.5 px-4 text-[var(--fest-text-muted,#BDB4A6)]">
                    {rk.teamName} <span className="font-mono text-[10px]">({rk.teamCode})</span>
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    <span className="inline-flex rounded border border-[rgba(var(--fest-text-rgb,244,239,230),0.15)] bg-[rgba(var(--fest-text-rgb,244,239,230),0.06)] px-2 py-0.5 font-mono font-bold text-[var(--fest-card-text,var(--fest-text,#F4EFE6))]">
                      {rk.grade || '—'}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono font-bold" style={{ color: 'var(--fest-accent, #E6B450)' }}>
                    {getPublishedOfficialPoints(rk) === null ? 'Unavailable' : `+${getPublishedOfficialPoints(rk)} pts`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default function PublicCompetitionDetailPage() {
  return (
    <PublicLayout>
      <Suspense
        fallback={
          <div className="p-12 text-center rounded-xl bg-[var(--fest-card,#272320)] border border-[var(--fest-container-border,rgba(255,255,255,0.12))] max-w-xl mx-auto text-xs text-[var(--fest-text-muted,#BDB4A6)]">
            Loading competition result…
          </div>
        }
      >
        <CompetitionDetailContent />
      </Suspense>
    </PublicLayout>
  );
}
