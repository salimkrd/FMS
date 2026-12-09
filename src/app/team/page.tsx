'use client';

import React from 'react';
import Link from 'next/link';
import { TeamLayout } from '@/components/layout/TeamLayout';
import { TeamSyncStatus } from '@/components/domain/TeamSyncStatus';
import { useFest } from '@/context/FestContext';
import {
  Users,
  Trophy,
  ClipboardList,
  Award,
  Plus,
  CalendarDays,
  ChevronRight,
  ArrowUpRight,
  FileDown,
  Lock
} from 'lucide-react';

export default function TeamManagerDashboardPage() {
  const {
    theme,
    currentTeamUser,
    teams,
    participants,
    registrations,
    schedules,
    results,
    portalUrls
  } = useFest();
  const teamBase = portalUrls.teamPortal;
  const isRegistrationLocked = Boolean(theme.registrationLocked);

  const team = currentTeamUser
    ? teams.find(candidate => candidate.id === currentTeamUser.id) || currentTeamUser
    : null;

  const teamParticipants = participants.filter(participant => participant.teamId === team?.id);
  const teamRegistrations = registrations.filter(registration => registration.teamId === team?.id);
  const registeredCompetitionIds = new Set(teamRegistrations.map(registration => registration.competitionId));

  const upcomingTeamEvents = schedules
    .filter(slot => registeredCompetitionIds.has(slot.competitionId))
    .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime))
    .slice(0, 4);

  const recentTeamRegistrations = [...teamRegistrations]
    .sort((a, b) => String(b.registeredAt || '').localeCompare(String(a.registeredAt || '')))
    .slice(0, 5);
  const publishedAwards = results
    .filter(result => result.resultStatus === 'PUBLISHED')
    .reduce((total, result) => total + result.ranks.filter(rank => rank.teamId === team?.id).length, 0);

  const quickLinks = [
    {
      href: `${teamBase}/participants`,
      title: 'Manage participants',
      description: 'Add contestants and update their profiles',
      icon: Users,
      tone: 'bg-[#EEF2FF] text-[#4F46E5]'
    },
    {
      href: `${teamBase}/registration`,
      title: isRegistrationLocked ? 'Competition registration (Locked)' : 'Competition registration',
      description: isRegistrationLocked
        ? 'Registration is closed by festival administration'
        : 'Enroll eligible team members in events',
      icon: ClipboardList,
      tone: 'bg-[#F0FDFA] text-[#0D9488]'
    },
    {
      href: `${teamBase}/results`,
      title: 'Results and standings',
      description: 'Review published grades and team standings',
      icon: Award,
      tone: 'bg-[#FFFBEB] text-[#D97706]'
    },
    {
      href: `${teamBase}/export`,
      title: 'Export team results',
      description: 'Download your official results register',
      icon: FileDown,
      tone: 'bg-[#F5F3FF] text-[#7C3AED]'
    }
  ];

  const statusClass = (status: string) => {
    if (status === 'APPROVED') return 'bg-[#F0FDFA] text-[#0F766E]';
    if (status === 'REJECTED') return 'bg-rose-50 text-rose-700';
    return 'bg-[#FFFBEB] text-[#B45309]';
  };

  return (
    <TeamLayout>
      <div className="space-y-5 sm:space-y-6">
        <TeamSyncStatus sources={['teams', 'participants', 'registrations', 'schedules', 'results']} />

        <section className="relative overflow-hidden rounded-3xl border border-[#DCE4F7] bg-white/95 p-5 shadow-sm shadow-indigo-950/5 sm:p-7">
          <div
            className="absolute inset-y-0 left-0 w-1.5"
            style={{ backgroundColor: team?.color || '#4F46E5' }}
          />
          <div className="flex flex-col gap-5 pl-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#4F46E5]">
                {team?.zone || 'Festival'} · House contingent
              </p>
              <h1 className="mt-2 break-words text-2xl font-bold tracking-tight text-[#1E1B4B] sm:text-[30px]">
                {team?.name || 'Team Workspace'}
              </h1>
              <p className="mt-1.5 text-sm text-[#475569]">
                {team?.code ? `Contingent code: ${team.code}` : 'Your team management overview'}
                {team?.managerName ? ` · Manager: ${team.managerName}` : ''}
              </p>
              {team?.managerPhone && <p className="mt-1 text-xs text-[#475569]">Contact: {team.managerPhone}</p>}
            </div>
            <Link
              href={`${teamBase}/registration`}
              className={`inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-center text-sm font-semibold shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 sm:w-auto sm:shrink-0 ${
                isRegistrationLocked
                  ? 'border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 focus-visible:ring-amber-500'
                  : 'bg-[#4F46E5] text-white shadow-indigo-600/20 hover:bg-[#4338CA] focus-visible:ring-[#4F46E5]'
              }`}
            >
              {isRegistrationLocked ? <Lock className="h-4 w-4 shrink-0" /> : <Plus className="h-4 w-4 shrink-0" />}
              <span className="min-w-0 break-words leading-snug">{isRegistrationLocked ? 'Registration locked' : 'Register for an event'}</span>
            </Link>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 sm:gap-4 xl:grid-cols-4">
          <MetricCard label="Participants" value={teamParticipants.length} detail="Team roster" icon={<Users className="h-5 w-5" />} tone="blue" />
          <MetricCard label="Event entries" value={teamRegistrations.length} detail="Individual and group" icon={<ClipboardList className="h-5 w-5" />} tone="emerald" />
          <MetricCard label="Published results" value={publishedAwards} detail="Officially released team records" icon={<Award className="h-5 w-5" />} tone="amber" />
          <MetricCard label="Championship points" value={team?.totalPoints ?? 0} detail={`Rank #${team?.rank || 1} · Live standings`} icon={<Trophy className="h-5 w-5" />} tone="violet" />
        </section>

        <section className="grid grid-cols-1 gap-5 xl:grid-cols-5">
          <div className="overflow-hidden rounded-2xl border border-[#DCE4F7] bg-white/95 shadow-sm shadow-indigo-950/5 xl:col-span-3">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF2FF] px-4 py-4 sm:px-5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4F46E5]">
                  <CalendarDays className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-[#1E1B4B]">Upcoming team competitions</h2>
                  <p className="mt-0.5 text-xs text-[#475569]">Schedule slots linked to your registrations</p>
                </div>
              </div>
              <Link href={`${teamBase}/registration`} className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#4F46E5] hover:text-[#4338CA]">
                Registrations <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="space-y-3 p-4 sm:p-5">
              {upcomingTeamEvents.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#DCE4F7] bg-[#F8FAFF] px-4 py-8 text-center">
                  <CalendarDays className="mx-auto h-7 w-7 text-[#94A3B8]" />
                  <p className="mt-2 text-sm font-medium text-[#1E1B4B]">No linked schedule slots yet</p>
                  <p className="mt-1 text-xs text-[#475569]">Your registered competitions will appear here when the schedule is published.</p>
                </div>
              ) : (
                upcomingTeamEvents.map(slot => (
                  <article key={slot.id} className="flex flex-col gap-3 rounded-xl border border-[#DCE4F7] bg-[#F8FAFF]/80 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <h3 className="break-words text-sm font-semibold text-[#1E1B4B]">{slot.competitionName}</h3>
                      <p className="mt-1 text-xs text-[#475569]">{slot.categoryName} · {slot.stageName || 'Stage not assigned'}</p>
                    </div>
                    <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                      <div className="text-left sm:text-right">
                        <p className="text-xs font-semibold text-[#1E1B4B]">{slot.date || 'Date to be announced'}</p>
                        <div className="mt-1 flex items-center gap-2 sm:justify-end">
                          <span className="text-xs text-[#475569]">{slot.startTime || 'Time to be announced'}</span>
                          <span className={'rounded-full px-2 py-0.5 text-[10px] font-bold ' + (
                            slot.status === 'LIVE' ? 'bg-rose-50 text-rose-700' :
                            slot.status === 'COMPLETED' ? 'bg-[#F0FDFA] text-[#0F766E]' :
                            slot.status === 'DELAYED' ? 'bg-[#FFFBEB] text-[#B45309]' :
                            'bg-[#EEF2FF] text-[#475569]'
                          )}>{slot.status}</span>
                        </div>
                      </div>
                    </div>
                  </article>
                ))
              )}
            </div>
            <div className="border-t border-[#EEF2FF] px-4 py-3 sm:px-5">
              <Link href={`${teamBase}/participants`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] transition hover:text-[#4F46E5]">
                View participant roster <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="space-y-5 xl:col-span-2">
            <section className="rounded-2xl border border-[#DCE4F7] bg-white/95 p-4 shadow-sm shadow-indigo-950/5 sm:p-5">
              <h2 className="text-sm font-bold text-[#1E1B4B]">Quick actions</h2>
              <div className="mt-3 grid grid-cols-1 gap-2.5">
                {quickLinks.map(item => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="group flex min-w-0 items-center gap-3 rounded-xl border border-[#DCE4F7] p-3 transition hover:border-[#C7D2FE] hover:bg-[#F8FAFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
                    >
                      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.tone}`}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-[#1E1B4B]">{item.title}</span>
                        <span className="mt-0.5 block text-xs leading-4 text-[#475569]">{item.description}</span>
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-[#94A3B8] transition group-hover:translate-x-0.5 group-hover:text-[#4F46E5]" />
                    </Link>
                  );
                })}
              </div>
            </section>

            <section className="overflow-hidden rounded-2xl border border-[#DCE4F7] bg-white/95 shadow-sm shadow-indigo-950/5">
              <div className="border-b border-[#EEF2FF] px-4 py-4 sm:px-5">
                <h2 className="text-sm font-bold text-[#1E1B4B]">Recent team activity</h2>
                <p className="mt-0.5 text-xs text-[#475569]">Latest event registrations</p>
              </div>
              <div className="divide-y divide-[#EEF2FF]">
                {recentTeamRegistrations.length === 0 ? (
                  <p className="px-4 py-7 text-center text-xs text-[#475569]">No registrations to show yet.</p>
                ) : (
                  recentTeamRegistrations.map(registration => (
                    <div key={registration.id} className="flex items-start justify-between gap-3 px-4 py-3 sm:px-5">
                      <div className="min-w-0">
                        <p className="break-words text-xs font-semibold text-[#1E1B4B]">{registration.participantName}</p>
                        <p className="mt-0.5 break-words text-xs text-[#475569]">{registration.competitionName}</p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-bold ${statusClass(registration.status)}`}>
                        {registration.status}
                      </span>
                    </div>
                  ))
                )}
              </div>
              <div className="border-t border-[#EEF2FF] px-4 py-3 sm:px-5">
                <Link href={`${teamBase}/registration`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4F46E5] hover:text-[#4338CA]">
                  View all registrations <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </section>
          </div>
        </section>
      </div>
    </TeamLayout>
  );
}

function MetricCard({
  label,
  value,
  detail,
  icon,
  tone
}: {
  label: string;
  value: string | number;
  detail: string;
  icon: React.ReactNode;
  tone: 'blue' | 'emerald' | 'amber' | 'violet';
}) {
  const iconTone = {
    blue: 'bg-[#EEF2FF] text-[#4F46E5]',
    emerald: 'bg-[#F0FDFA] text-[#0D9488]',
    amber: 'bg-[#FFFBEB] text-[#D97706]',
    violet: 'bg-[#F5F3FF] text-[#7C3AED]'
  }[tone];

  return (
    <article className="min-w-0 rounded-2xl border border-[#DCE4F7] bg-white/95 p-4 shadow-sm shadow-indigo-950/5 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 break-words text-xs font-semibold text-[#475569]">{label}</p>
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconTone}`}>{icon}</span>
      </div>
      <p className="mt-2 text-2xl font-bold tabular-nums tracking-tight text-[#1E1B4B] sm:text-[28px]">{value}</p>
      <p className="mt-1 truncate text-[11px] text-[#475569]">{detail}</p>
    </article>
  );
}
