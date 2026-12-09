'use client';

import React from 'react';
import Link from 'next/link';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { useFest } from '@/context/FestContext';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import {
  Users2,
  Trophy,
  CheckCircle2,
  CalendarCheck,
  ExternalLink,
  PlusCircle,
  ClipboardList,
  FileSpreadsheet,
  PencilLine,
  CalendarDays,
  MapPin,
  ChevronRight,
  Settings,
  ArrowUpRight,
  Activity
} from 'lucide-react';
import { FestivalSettingsModal, type FestivalSettingsTab } from '@/components/domain/FestivalSettingsModal';

export default function AdminDashboardPage() {
  const { theme, participants, competitions, results, teams, schedules, portalUrls } = useFest();
  const adminBase = portalUrls.adminDashboard;
  const [themeModalOpen, setThemeModalOpen] = React.useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = React.useState<FestivalSettingsTab>('identity');

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const requested = new URLSearchParams(window.location.search).get('settings');
    if (
      requested === 'identity' ||
      requested === 'sections' ||
      requested === 'registration' ||
      requested === 'scoring'
    ) {
      setSettingsInitialTab(requested);
      setThemeModalOpen(true);
    }
  }, []);

  const publishedResults = results.filter(result => result.resultStatus === 'PUBLISHED');
  const completedCompetitionsCount = competitions.filter(competition => competition.scheduleStatus === 'COMPLETED').length;

  const upcomingSchedules = schedules
    .filter(slot => slot.status === 'LIVE' || slot.status === 'SCHEDULED')
    .slice(0, 3);

  const recentPublished = [...publishedResults]
    .sort((a, b) => (b.publishedDate || '').localeCompare(a.publishedDate || ''))
    .slice(0, 3);

  const topTeams = [...teams]
    .sort((a, b) => b.totalPoints - a.totalPoints)
    .slice(0, 3);

  const stats = [
    {
      label: 'Total participants',
      value: participants.length,
      helper: 'Across all participating teams',
      icon: <Users2 className="h-5 w-5" />,
      iconSurface: 'bg-[#EEF2FF] text-[#4F46E5]'
    },
    {
      label: 'Competitions',
      value: competitions.length,
      helper: 'Individual and group events',
      icon: <Trophy className="h-5 w-5" />,
      iconSurface: 'bg-[#F5F3FF] text-[#7C3AED]'
    },
    {
      label: 'Completed',
      value: completedCompetitionsCount,
      helper: 'Competitions marked complete in Green Room',
      icon: <CalendarCheck className="h-5 w-5" />,
      iconSurface: 'bg-[#F0FDFA] text-[#0D9488]'
    },
    {
      label: 'Published results',
      value: publishedResults.length,
      helper: 'Available on the public site',
      icon: <CheckCircle2 className="h-5 w-5" />,
      iconSurface: 'bg-[#FFFBEB] text-[#D97706]'
    }
  ];

  return (
    <AdminLayout>
      <div className="mx-auto w-full max-w-[1440px] space-y-7 sm:space-y-8">
        <FestivalSettingsModal
          isOpen={themeModalOpen}
          initialTab={settingsInitialTab}
          onClose={() => setThemeModalOpen(false)}
        />

        {/* Page heading */}
        <section className="flex flex-col gap-5 border-b border-[#DCE4F7] pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-[#4F46E5]">
              Administration
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-bold leading-tight tracking-tight text-[#1E1B4B] sm:text-3xl">
                <span className="festival-name">{theme.festivalName}</span> Workspace
              </h1>
              <Badge variant="blue" size="sm" className="normal-case tracking-normal">
                Dashboard
              </Badge>
            </div>
            <p className="mt-2 text-sm leading-6 text-[#475569]">
              {theme.institutionName}
              <span className="mx-2 text-[#CBD5E1]" aria-hidden="true">/</span>
              Overview of festival operations and results
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="md"
              leftIcon={<Settings className="h-4 w-4" />}
              onClick={() => setThemeModalOpen(true)}
            >
              Festival settings
            </Button>
            <Link
              href={portalUrls.publicHome}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#4F46E5] px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition-colors hover:bg-[#4338CA] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] focus-visible:ring-offset-2"
            >
              <ExternalLink className="h-4 w-4" />
              Public website
            </Link>
          </div>
        </section>

        {/* Overview metrics */}
        <section aria-label="Festival overview" className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">
          {stats.map(stat => (
            <article
              key={stat.label}
              className="group rounded-2xl border border-[#DCE4F7] bg-white/95 p-5 shadow-sm shadow-indigo-950/5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#C7D2FE] hover:shadow-md sm:p-6"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#475569]">{stat.label}</p>
                  <p className="mt-3 text-3xl font-bold tracking-tight text-[#1E1B4B] sm:text-[2.125rem]">
                    {stat.value.toLocaleString()}
                  </p>
                </div>
                <div className={'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ' + stat.iconSurface}>
                  {stat.icon}
                </div>
              </div>
              <p className="mt-3 text-sm leading-5 text-[#475569]">{stat.helper}</p>
            </article>
          ))}
        </section>

        {/* Schedule and published results */}
        <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          <article className="rounded-2xl border border-[#DCE4F7] bg-white/95 p-5 shadow-sm shadow-indigo-950/5 sm:p-6">
            <div className="flex flex-col gap-3 border-b border-[#EEF2FF] pb-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4F46E5]">
                  <CalendarDays className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold tracking-tight text-[#1E1B4B]">Live &amp; upcoming schedule</h2>
                  <p className="mt-1 text-sm text-[#475569]">The next activities on your timetable</p>
                </div>
              </div>
              <Link href={`${adminBase}/schedule`} className="inline-flex items-center gap-1 self-start text-sm font-semibold text-[#4F46E5] transition-colors hover:text-[#4338CA]">
                Full schedule <ChevronRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-4 space-y-3">
              {upcomingSchedules.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#DCE4F7] bg-[#F8FAFF] px-4 py-8 text-center">
                  <CalendarDays className="mx-auto h-6 w-6 text-[#94A3B8]" />
                  <p className="mt-2 text-sm font-medium text-[#1E1B4B]">No live or upcoming activities</p>
                  <p className="mt-1 text-sm text-[#475569]">Scheduled activities will appear here.</p>
                </div>
              ) : (
                upcomingSchedules.map(slot => (
                  <div
                    key={slot.id}
                    className="flex flex-col gap-3 rounded-xl border border-[#DCE4F7] p-4 transition-colors hover:border-[#C7D2FE] hover:bg-[#F8FAFF] sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold leading-5 text-[#1E1B4B]">{slot.competitionName}</h3>
                        <Badge variant={slot.status === 'LIVE' ? 'error' : 'blue'} size="sm">
                          {slot.status === 'LIVE' ? 'Live now' : 'Scheduled'}
                        </Badge>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#475569]">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-[#4F46E5]" />
                          {slot.stageName}
                        </span>
                        <span className="hidden text-[#CBD5E1] sm:inline" aria-hidden="true">•</span>
                        <span>{slot.categoryName} · {slot.type === 'GROUP' ? 'Group' : 'Individual'}</span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-baseline gap-2 sm:block sm:text-right">
                      <p className="text-sm font-semibold tabular-nums text-[#1E1B4B]">{slot.startTime}</p>
                      <p className="text-xs tabular-nums text-[#475569]">Until {slot.endTime}</p>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="mt-4 border-t border-[#EEF2FF] pt-4">
              <Link href={`${adminBase}/stages`} className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] transition-colors hover:text-[#4F46E5]">
                Manage stages &amp; venues <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </article>

          <article className="rounded-2xl border border-[#DCE4F7] bg-white/95 p-5 shadow-sm shadow-indigo-950/5 sm:p-6">
            <div className="flex flex-col gap-3 border-b border-[#EEF2FF] pb-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F0FDFA] text-[#0D9488]">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold tracking-tight text-[#1E1B4B]">Recently published results</h2>
                  <p className="mt-1 text-sm text-[#475569]">Latest official results released to the public</p>
                </div>
              </div>
              <Link href={`${adminBase}/results`} className="inline-flex items-center gap-1 self-start text-sm font-semibold text-[#4F46E5] transition-colors hover:text-[#4338CA]">
                Results manager <ChevronRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-4 space-y-3">
              {recentPublished.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#DCE4F7] bg-[#F8FAFF] px-4 py-8 text-center">
                  <CheckCircle2 className="mx-auto h-6 w-6 text-[#94A3B8]" />
                  <p className="mt-2 text-sm font-medium text-[#1E1B4B]">No results published yet</p>
                  <p className="mt-1 text-sm text-[#475569]">Reviewed results will appear here once published.</p>
                </div>
              ) : (
                recentPublished.map(result => {
                  const winner = result.ranks.find(rank => rank.rank === 1);
                  return (
                    <div
                      key={result.id}
                      className="flex flex-col gap-3 rounded-xl border border-[#DCE4F7] p-4 transition-colors hover:border-[#C7D2FE] hover:bg-[#F8FAFF] sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <h3 className="text-sm font-semibold leading-5 text-[#1E1B4B]">{result.competitionName}</h3>
                          <span className="font-mono text-xs text-[#475569]">{result.competitionCode}</span>
                        </div>
                        {winner ? (
                          <p className="mt-2 text-sm leading-5 text-[#475569]">
                            Winner: <span className="font-semibold text-[#1E1B4B]">{winner.candidateName}</span>
                            <span className="mx-1 text-[#CBD5E1]">·</span>
                            {winner.teamCode}
                            <span className="mx-1 text-[#CBD5E1]">·</span>
                            <span className="font-semibold text-[#4F46E5]">{winner.score} pts</span>
                          </p>
                        ) : (
                          <p className="mt-2 text-sm text-[#475569]">Official result published</p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center justify-between gap-3 sm:flex-col sm:items-end">
                        <Badge variant="success" size="sm">Published</Badge>
                        <span className="text-xs tabular-nums text-[#475569]">{result.publishedDate}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="mt-4 border-t border-[#EEF2FF] pt-4">
              <Link href={`${adminBase}/media`} className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] transition-colors hover:text-[#4F46E5]">
                Create winners’ posters <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </article>
        </section>

        {/* Standings and shortcuts */}
        <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <article className="rounded-2xl border border-[#DCE4F7] bg-white/95 p-5 shadow-sm shadow-indigo-950/5 sm:p-6 xl:col-span-7">
            <div className="flex flex-col gap-3 border-b border-[#EEF2FF] pb-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFFBEB] text-[#D97706]">
                  <Trophy className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold tracking-tight text-[#1E1B4B]">Championship standings</h2>
                  <p className="mt-1 text-sm text-[#475569]">Top-performing teams by total points</p>
                </div>
              </div>
              <Link href={`${adminBase}/teams`} className="inline-flex items-center gap-1 self-start text-sm font-semibold text-[#4F46E5] transition-colors hover:text-[#4338CA]">
                All teams ({teams.length}) <ChevronRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-4 space-y-3">
              {topTeams.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#DCE4F7] bg-[#F8FAFF] px-4 py-8 text-center">
                  <Users2 className="mx-auto h-6 w-6 text-[#94A3B8]" />
                  <p className="mt-2 text-sm font-medium text-[#1E1B4B]">No teams added yet</p>
                  <p className="mt-1 text-sm text-[#475569]">Create teams to start tracking standings.</p>
                </div>
              ) : (
                topTeams.map((team, index) => {
                  const maxPoints = Math.max(topTeams[0]?.totalPoints || 0, 1);
                  const percent = Math.max(0, Math.min(100, Math.round((team.totalPoints / maxPoints) * 100)));
                  const rankStyle = index === 0
                    ? 'bg-amber-100 text-amber-800 ring-amber-200'
                    : index === 1
                      ? 'bg-[#EEF2FF] text-[#4F46E5] ring-[#C7D2FE]'
                      : 'bg-orange-50 text-orange-800 ring-orange-100';

                  return (
                    <div key={team.id} className="rounded-xl border border-[#DCE4F7] p-4">
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className={'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold ring-1 ' + rankStyle}>
                            {index + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[#1E1B4B]">{team.name}</p>
                            <p className="mt-0.5 text-xs text-[#475569]">Team code: {team.code}</p>
                          </div>
                        </div>
                        <p className="shrink-0 text-right">
                          <span className="text-lg font-bold tabular-nums tracking-tight text-[#1E1B4B]">{team.totalPoints.toLocaleString()}</span>
                          <span className="ml-1 text-xs font-medium text-[#475569]">pts</span>
                        </p>
                      </div>
                      <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#EEF2FF]">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: String(percent) + '%', backgroundColor: team.color || '#4F46E5' }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </article>

          <article className="rounded-2xl border border-[#DCE4F7] bg-white/95 p-5 shadow-sm shadow-indigo-950/5 sm:p-6 xl:col-span-5">
            <div className="flex items-start gap-3 border-b border-[#EEF2FF] pb-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F5F3FF] text-[#7C3AED]">
                <Activity className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold tracking-tight text-[#1E1B4B]">Quick actions</h2>
                <p className="mt-1 text-sm text-[#475569]">Common tasks for festival administration</p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Link
                href={`${adminBase}/competitions`}
                className="group flex min-h-28 flex-col rounded-xl border border-[#DCE4F7] p-4 transition-all hover:border-[#C7D2FE] hover:bg-[#EEF2FF]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] focus-visible:ring-offset-2"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EEF2FF] text-[#4F46E5] transition-colors group-hover:bg-[#E0E7FF]">
                  <PlusCircle className="h-4.5 w-4.5" />
                </span>
                <span className="mt-3 text-sm font-semibold text-[#1E1B4B]">Manage competitions</span>
                <span className="mt-1 text-xs leading-5 text-[#475569]">Create and configure events</span>
              </Link>

              <Link
                href={`${adminBase}/registration`}
                className="group flex min-h-28 flex-col rounded-xl border border-[#DCE4F7] p-4 transition-all hover:border-[#99F6E4] hover:bg-[#F0FDFA]/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] focus-visible:ring-offset-2"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F0FDFA] text-[#0D9488] transition-colors group-hover:bg-[#CCFBF1]">
                  <ClipboardList className="h-4.5 w-4.5" />
                </span>
                <span className="mt-3 text-sm font-semibold text-[#1E1B4B]">Competition registration</span>
                <span className="mt-1 text-xs leading-5 text-[#475569]">Review and manage entries</span>
              </Link>

              <Link
                href={`${adminBase}/mark-entry`}
                className="group flex min-h-28 flex-col rounded-xl border border-[#DCE4F7] p-4 transition-all hover:border-[#DDD6FE] hover:bg-[#F5F3FF]/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] focus-visible:ring-offset-2"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F5F3FF] text-[#7C3AED] transition-colors group-hover:bg-[#EDE9FE]">
                  <PencilLine className="h-4.5 w-4.5" />
                </span>
                <span className="mt-3 text-sm font-semibold text-[#1E1B4B]">Enter marks</span>
                <span className="mt-1 text-xs leading-5 text-[#475569]">Review judge submissions</span>
              </Link>

              <Link
                href={`${adminBase}/export`}
                className="group flex min-h-28 flex-col rounded-xl border border-[#DCE4F7] p-4 transition-all hover:border-[#FDE68A] hover:bg-[#FFFBEB]/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B] focus-visible:ring-offset-2"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FFFBEB] text-[#D97706] transition-colors group-hover:bg-[#FEF3C7]">
                  <FileSpreadsheet className="h-4.5 w-4.5" />
                </span>
                <span className="mt-3 text-sm font-semibold text-[#1E1B4B]">Export center</span>
                <span className="mt-1 text-xs leading-5 text-[#475569]">Download PDF and CSV reports</span>
              </Link>
            </div>

            <div className="mt-4 flex items-center gap-2 border-t border-[#EEF2FF] pt-4 text-sm text-[#475569]">
              <span className="flex h-2 w-2 shrink-0 rounded-full bg-[#0D9488]" aria-hidden="true" />
              Data updates are synchronized across devices
            </div>
          </article>
        </section>
      </div>
    </AdminLayout>
  );
}
