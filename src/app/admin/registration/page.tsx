'use client';

import React, { useMemo, useState } from 'react';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { useFest } from '@/context/FestContext';
import { formatSelectedCategoriesLabel, isParticipantEligibleForCategory, resolveCategoryEligibilityPolicy } from '@/domain/eligibility';
import { getTeamCompetitionQuotaStatus } from '@/domain/competitionQuota';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { GroupRosterDisplay } from '@/components/domain/GroupRosterDisplay';
import { ParticipantRegistrationPicker } from '@/components/domain/ParticipantRegistrationPicker';
import { Plus, Search, Check, Trash2, ClipboardList, Filter, Lock, Unlock, ShieldCheck, AlertTriangle } from 'lucide-react';

export default function RegistrationManagementPage() {
  const { theme, themeSyncState, updateTheme, registrations, lockedRegistrationIds, teams, categories, competitions, participants, addRegistration, updateRegistrationStatus, deleteRegistration } = useFest();

  const [search, setSearch] = useState('');
  const [teamFilter, setTeamFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [competitionFilter, setCompetitionFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);

  // Form State
  const [teamId, setTeamId] = useState(teams[0]?.id || '');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '');
  const [competitionId, setCompetitionId] = useState(competitions[0]?.id || '');
  const [participantIds, setParticipantIds] = useState<string[]>([]);
  const [groupMemberIds, setGroupMemberIds] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [lockSaving, setLockSaving] = useState(false);

  const isRegistrationLocked = Boolean(theme.registrationLocked);

  const lockedRegistrationSet = useMemo(() => new Set(lockedRegistrationIds), [lockedRegistrationIds]);
  const lockedCount = registrations.filter(reg => lockedRegistrationSet.has(reg.id)).length;

  // Derived available competitions
  const selectedCategory = categories.find(c => c.id === categoryId);
  const availableCompetitions = competitions.filter(c => c.categoryId === categoryId);
  const selectedCompetition = competitions.find(c => c.id === competitionId);
  const isGroup = selectedCompetition?.type === 'GROUP';
  const teamQuota = useMemo(
    () => (selectedCompetition && teamId
      ? getTeamCompetitionQuotaStatus(selectedCompetition, registrations, teamId, teams.length)
      : null),
    [selectedCompetition, registrations, teamId, teams.length]
  );
  const approvedCount = registrations.filter(r => r.status === 'APPROVED').length;
  const pendingCount = registrations.filter(r => r.status === 'PENDING').length;

  // Derived available participants for selected team & category using domain eligibility engine
  const availableParticipants = participants.filter(p =>
    p.teamId === teamId && isParticipantEligibleForCategory(p, selectedCategory, categories)
  );

  const filteredRegistrations = registrations.filter(r => {
    const term = search.trim().toLowerCase();
    const matchesSearch = !term || [
      r.code,
      r.chestNumber,
      r.participantName,
      r.competitionName,
      r.teamName,
      r.categoryName,
      ...(r.groupMemberSnapshots || []).flatMap(member => [member.name, member.bib])
    ].some(value => (value || '').toLowerCase().includes(term));
    const matchesTeam = teamFilter === 'ALL' || r.teamId === teamFilter;
    const matchesStatus = statusFilter === 'ALL' || r.status === statusFilter;
    const matchesCompetition = competitionFilter === 'ALL' || r.competitionId === competitionFilter;
    const matchesType = typeFilter === 'ALL' || r.type === typeFilter;
    return matchesSearch && matchesTeam && matchesStatus && matchesCompetition && matchesType;
  });

  const handleOpenAdd = () => {
    if (isRegistrationLocked) {
      setActionError('Registration is currently locked. Unlock registration before adding new entries.');
      return;
    }
    const initTeam = teams[0]?.id || '';
    const initCat = categories[0]?.id || '';
    setTeamId(initTeam);
    setCategoryId(initCat);
    const initialComps = competitions.filter(c => c.categoryId === initCat);
    setCompetitionId(initialComps[0]?.id || competitions[0]?.id || '');
    setParticipantIds([]);
    setGroupMemberIds([]);
    setError('');
    setModalOpen(true);
  };

  const handleTeamChange = (newTeamId: string) => {
    setTeamId(newTeamId);
    setParticipantIds([]);
    setGroupMemberIds([]);
  };

  const handleCategoryChange = (newCatId: string) => {
    setCategoryId(newCatId);
    const matchingComps = competitions.filter(c => c.categoryId === newCatId);
    if (matchingComps.length > 0) {
      setCompetitionId(matchingComps[0].id);
    } else {
      setCompetitionId('');
    }
    setParticipantIds([]);
    setGroupMemberIds([]);
  };

  const handleCompetitionChange = (newCompId: string) => {
    setCompetitionId(newCompId);
    const comp = competitions.find(c => c.id === newCompId);
    if (comp && comp.categoryId && comp.categoryId !== categoryId) {
      setCategoryId(comp.categoryId);
    }
    setParticipantIds([]);
    setGroupMemberIds([]);
  };

  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (isRegistrationLocked) {
      setError('Registration is locked. Unlock registration before adding new entries.');
      return;
    }
    setError('');

    const team = teams.find(t => t.id === teamId);
    if (!team) {
      setError('Please select a valid participating team.');
      return;
    }
    const cat = categories.find(c => c.id === categoryId);
    const comp = competitions.find(c => c.id === competitionId);

    if (!comp) {
      setError('Please select a valid competition.');
      return;
    }

    const selectedParticipants = availableParticipants.filter(participant => participantIds.includes(participant.id));
    if (selectedParticipants.length !== participantIds.length || selectedParticipants.length === 0) {
      setError(comp.type === 'GROUP' ? 'Select one eligible group leader.' : 'Select at least one eligible student contestant.');
      return;
    }
    if (comp.type === 'GROUP') {
      const requiredMembers = Math.max(0, Number(comp.groupSize || 0) - 1);
      const selectedMembers = availableParticipants.filter(participant => groupMemberIds.includes(participant.id));
      if (selectedParticipants.length !== 1 || selectedMembers.length !== groupMemberIds.length || groupMemberIds.length !== requiredMembers) {
        setError(`This group requires one leader and exactly ${requiredMembers} additional eligible member(s).`);
        return;
      }
      if (groupMemberIds.includes(selectedParticipants[0].id)) {
        setError('The group leader cannot also be selected as a group member.');
        return;
      }
    }
    const quota = getTeamCompetitionQuotaStatus(comp, registrations, team.id, teams.length);
    const submissionCount = comp.type === 'GROUP' ? 1 : selectedParticipants.length;
    if (quota.usedByTeam + submissionCount > quota.maxPerTeam) {
      setError(`This team can register up to ${quota.maxPerTeam} entr${quota.maxPerTeam === 1 ? 'y' : 'ies'} for this competition; ${quota.usedByTeam} already registered.`);
      return;
    }

    setSaving(true);
    try {
      await addRegistration({
        participantIds: comp.type !== 'GROUP' ? selectedParticipants.map(participant => participant.id) : undefined,
        groupLeaderIds: comp.type === 'GROUP' ? [selectedParticipants[0].id] : undefined,
        groupMemberIds: comp.type === 'GROUP' ? groupMemberIds : undefined,
        participantName: comp.type === 'GROUP' ? selectedParticipants[0].name : selectedParticipants.map(participant => participant.name).join(', '),
        teamId: team.id,
        teamCode: team.code,
        teamName: team.name,
        categoryId: comp.categoryId || categoryId,
        categoryName: comp.categoryName || cat?.name || 'General',
        competitionId: comp.id,
        competitionName: comp.name,
        type: comp.type,
        chestNumber: '',
        status: 'APPROVED'
      });
      setModalOpen(false);
      setParticipantIds([]);
      setGroupMemberIds([]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save registration.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleRegistrationLock = async () => {
    if (lockSaving || themeSyncState !== 'ready') return;
    setLockSaving(true);
    setActionError('');
    try {
      await updateTheme({ registrationLocked: !isRegistrationLocked });
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Failed to update registration lock state.');
    } finally {
      setLockSaving(false);
    }
  };

  const handleStatusApprove = async (id: string) => {
    if (isRegistrationLocked) {
      setActionError('Registration is currently locked. Unlock registration before modifying entries.');
      return;
    }
    setActionError('');
    try {
      await updateRegistrationStatus(id, 'APPROVED');
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Failed to update registration status.');
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (isRegistrationLocked) {
      setActionError('Registration is currently locked. Unlock registration before revoking entries.');
      return;
    }
    if (lockedRegistrationSet.has(id)) {
      setActionError(`"${name}" is already checked in at the Green Room and cannot be deleted.`);
      return;
    }
    setActionError('');
    if (confirm(`Are you sure you want to revoke registration for "${name}"?`)) {
      try {
        await deleteRegistration(id);
      } catch (err: unknown) {
        setActionError(err instanceof Error ? err.message : 'Failed to delete registration.');
      }
    }
  };

  return (
    <AdminLayout>
      <div className="w-full max-w-[1440px] mx-auto space-y-5 sm:space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                Registration Management
              </h1>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${
                  isRegistrationLocked
                    ? 'bg-red-50 text-red-700 border-red-200'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                }`}
              >
                {isRegistrationLocked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                {isRegistrationLocked ? 'Registration Locked' : 'Registration Open'}
              </span>
            </div>
            <p className="text-sm text-slate-500 mt-1">
              Verify, approve, and manage contestant &amp; squad enrollments for scheduled events
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant={isRegistrationLocked ? 'outline' : 'secondary'}
              size="md"
              leftIcon={isRegistrationLocked ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              isLoading={lockSaving}
              disabled={lockSaving || themeSyncState !== 'ready'}
              onClick={() => void handleToggleRegistrationLock()}
            >
              {isRegistrationLocked ? 'Unlock Registration' : 'Lock Registration'}
            </Button>
            <Button
              variant="primary"
              size="md"
              leftIcon={<Plus className="w-4 h-4" />}
              disabled={isRegistrationLocked}
              onClick={handleOpenAdd}
            >
              Add Registration
            </Button>
          </div>
        </div>

        {isRegistrationLocked && (
          <div role="status" className="rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3.5 text-xs text-red-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start sm:items-center gap-2.5">
              <Lock className="h-4 w-4 shrink-0 text-red-600 mt-0.5 sm:mt-0" />
              <div>
                <p className="font-bold text-red-950">Competition Registration is Locked</p>
                <p className="mt-0.5 text-red-800">
                  Neither Team Managers nor Admins can add, approve, or revoke registrations until registration is unlocked.
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Unlock className="w-3.5 h-3.5" />}
              isLoading={lockSaving}
              disabled={lockSaving || themeSyncState !== 'ready'}
              onClick={() => void handleToggleRegistrationLock()}
              className="shrink-0 border-red-300 bg-white text-red-700 hover:bg-red-100"
            >
              Unlock Now
            </Button>
          </div>
        )}

        {/* Registration overview */}
        <div className="grid grid-cols-1 min-[380px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><ClipboardList className="h-5 w-5" /></div>
            <div className="min-w-0"><p className="text-xs font-medium text-slate-500 truncate">Total entries</p><p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">{registrations.length}</p></div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><Check className="h-5 w-5" /></div>
            <div className="min-w-0"><p className="text-xs font-medium text-slate-500 truncate">Approved</p><p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">{approvedCount}</p></div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600"><Filter className="h-5 w-5" /></div>
            <div className="min-w-0"><p className="text-xs font-medium text-slate-500 truncate">Pending review</p><p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">{pendingCount}</p></div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><ShieldCheck className="h-5 w-5" /></div>
            <div className="min-w-0"><p className="text-xs font-medium text-slate-500 truncate">Green Room locked</p><p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">{lockedCount}</p></div>
          </div>
        </div>

        {actionError && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
              <span className="min-w-0 break-words">{actionError}</span>
            </div>
            <button type="button" onClick={() => setActionError('')} className="shrink-0 text-xs underline hover:no-underline">Dismiss</button>
          </div>
        )}

        {/* Filter bar */}
        <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="relative flex-1 w-full md:max-w-md">
            <Search className="w-4 h-4 text-[#526070] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search Reg ID, Contestant, Event..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full text-xs pl-9 pr-4 py-2 bg-[#F8FAFC] border border-[#E1E7EF] rounded-lg text-[#111111] focus:outline-none focus:bg-white focus:border-[#2563EB]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 w-full lg:w-auto">
            <select
              aria-label="Filter by Team"
              value={teamFilter}
              onChange={(e) => setTeamFilter(e.target.value)}
              className="w-full min-w-0 text-xs font-semibold py-2 px-3 rounded-lg border border-[#E1E7EF] bg-[#F8FAFC] text-[#111111] focus:outline-none focus:bg-white"
            >
              <option value="ALL">All Teams</option>
              {teams.map(t => (
                <option key={t.id} value={t.id}>{t.name} ({t.code})</option>
              ))}
            </select>

            <select
              aria-label="Filter by Competition"
              value={competitionFilter}
              onChange={(e) => setCompetitionFilter(e.target.value)}
              className="w-full min-w-0 text-xs font-semibold py-2 px-3 rounded-lg border border-[#E1E7EF] bg-[#F8FAFC] text-[#111111] focus:outline-none focus:bg-white"
            >
              <option value="ALL">All Competitions</option>
              {competitions.map(comp => (
                <option key={comp.id} value={comp.id}>{comp.name} ({comp.categoryName})</option>
              ))}
            </select>

            <select
              aria-label="Filter by Entry Type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="text-xs font-semibold py-2 px-3 rounded-lg border border-[#E1E7EF] bg-[#F8FAFC] text-[#111111] focus:outline-none focus:bg-white"
            >
              <option value="ALL">All Types</option>
              <option value="SOLO">Individual</option>
              <option value="GROUP">Group</option>
            </select>

            <select
              aria-label="Filter by Status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs font-semibold py-2 px-3 rounded-lg border border-[#E1E7EF] bg-[#F8FAFC] text-[#111111] focus:outline-none focus:bg-white"
            >
              <option value="ALL">All Statuses</option>
              <option value="APPROVED">Approved</option>
              <option value="PENDING">Pending</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>
        </div>

        {/* Master Registration Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 sm:px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
            <div className="flex items-center gap-2"><ClipboardList className="w-4 h-4 text-blue-600" /><h3 className="text-sm font-bold text-slate-900">Competition Entry Register</h3></div>
            <span className="text-xs font-medium text-slate-500">Showing {filteredRegistrations.length} of {registrations.length} registrations</span>
          </div>

          {/* Mobile registration cards */}
          <div className="space-y-3 p-3 md:hidden">
            {filteredRegistrations.length === 0 ? (
              <div className="px-4 py-12 text-center">
                <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-500"><ClipboardList className="h-5 w-5" /></div>
                <p className="text-sm font-semibold text-slate-800">No registrations found</p>
                <p className="mt-1 text-xs text-slate-500">Try changing the search or filters.</p>
              </div>
            ) : filteredRegistrations.map((reg) => {
              const isLockedInGreenRoom = lockedRegistrationSet.has(reg.id);
              return (
                <article key={reg.id} className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-[#2563EB]">{reg.code}</span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${reg.type === 'SOLO' ? 'bg-slate-200/70 text-slate-800' : 'bg-purple-100 text-purple-800'}`}>
                          {reg.type === 'SOLO' ? 'Individual' : 'Group'}
                        </span>
                      </div>
                      <p className="mt-1 break-words text-sm font-bold text-slate-900">{reg.participantName}</p>
                    </div>
                    <Badge variant={reg.status === 'APPROVED' ? 'success' : 'warning'} size="sm" dot>
                      {reg.status}
                    </Badge>
                  </div>

                  {reg.type === 'GROUP' && (
                    <GroupRosterDisplay
                      source={reg}
                      participants={participants}
                      previewLimit={2}
                      compact
                    />
                  )}

                  <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-slate-200/70 pt-2 text-xs">
                    <div className="min-w-0"><span className="text-[11px] text-slate-500 block">Team</span><span className="font-semibold text-slate-800 truncate block">{reg.teamName} ({reg.teamCode})</span></div>
                    <div className="min-w-0"><span className="text-[11px] text-slate-500 block">Category</span><span className="font-semibold text-slate-800 truncate block">{reg.categoryName}</span></div>
                    <div className="min-w-0 col-span-2"><span className="text-[11px] text-slate-500 block">Competition</span><span className="font-medium text-slate-800 block">{reg.competitionName}</span></div>
                    {reg.chestNumber && <div className="col-span-2 font-mono text-[11px] text-slate-500">Chest #{reg.chestNumber}</div>}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2">
                    {isLockedInGreenRoom ? (
                      <span className="inline-flex max-w-full items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-800">
                        <Lock className="h-3 w-3 shrink-0" />
                        <span className="min-w-0 break-words">Green Room Locked</span>
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400">Not checked in yet</span>
                    )}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {!isRegistrationLocked && reg.status !== 'APPROVED' && (
                        <button
                          type="button"
                          onClick={() => void handleStatusApprove(reg.id)}
                          className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                        >
                          <Check className="w-3.5 h-3.5 shrink-0" />
                          Approve
                        </button>
                      )}
                      {!isLockedInGreenRoom && !isRegistrationLocked && (
                        <button
                          type="button"
                          onClick={() => void handleDelete(reg.id, reg.participantName)}
                          className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-bold text-[#DC2626] hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5 shrink-0" />
                          Revoke
                        </button>
                      )}
                      {!isLockedInGreenRoom && isRegistrationLocked && (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-500">
                          <Lock className="h-3 w-3 shrink-0" />
                          Locked
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E1E7EF] bg-[#F8FAFC] text-[#526070] font-bold uppercase text-[11px]">
                  <th className="py-3 px-4 sm:px-5">Registration ID</th>
                  <th className="py-3 px-6">Participant / Group</th>
                  <th className="py-3 px-6">Team</th>
                  <th className="py-3 px-6">Category</th>
                  <th className="py-3 px-6">Competition</th>
                  <th className="py-3 px-4 sm:px-5 text-center">Type</th>
                  <th className="py-3 px-6 text-center">Status</th>
                  <th className="py-3 px-4 sm:px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1E7EF]">
                {filteredRegistrations.length === 0 ? (<tr><td colSpan={8} className="px-6 py-14 text-center"><div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-500"><ClipboardList className="h-5 w-5" /></div><p className="text-sm font-semibold text-slate-800">No registrations found</p><p className="mt-1 text-xs text-slate-500">Try changing the search or filters.</p></td></tr>) : filteredRegistrations.map((reg) => {
                  const isLockedInGreenRoom = lockedRegistrationSet.has(reg.id);
                  return (
                  <tr key={reg.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3.5 px-4 sm:px-5 font-mono font-bold text-[#2563EB]">
                      {reg.code}
                    </td>
                    <td className="py-4 px-6">
                      <span className="font-bold text-[#111111] text-sm block">{reg.participantName}</span>
                      {reg.type === 'GROUP' && (
                        <GroupRosterDisplay
                          source={reg}
                          participants={participants}
                          previewLimit={2}
                          compact
                          className="mt-1.5"
                        />
                      )}
                      <span className="mt-1 block font-mono text-[#526070] text-[11px]">Chest {reg.chestNumber}</span>
                    </td>
                    <td className="py-4 px-6">
                      <span className="font-semibold text-[#111111]">{reg.teamName}</span>
                      <span className="text-[#526070] text-[11px] ml-1">({reg.teamCode})</span>
                    </td>
                    <td className="py-4 px-6 font-semibold text-[#111111]">
                      {reg.categoryName}
                    </td>
                    <td className="py-4 px-6 text-[#111111] font-medium">
                      {reg.competitionName}
                    </td>
                    <td className="py-4 px-6 text-center">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${reg.type === 'SOLO' ? 'bg-slate-100 text-slate-800' : 'bg-purple-100 text-purple-800'}`}>
                        {reg.type === 'SOLO' ? 'Individual' : 'Group'}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-center">
                      <div className="inline-flex flex-col items-center gap-1">
                        <Badge variant={reg.status === 'APPROVED' ? 'success' : 'warning'} size="sm" dot>
                          {reg.status}
                        </Badge>
                        {isLockedInGreenRoom && (
                          <span className="inline-flex items-center gap-1 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 border border-indigo-200">
                            <Lock className="h-2.5 w-2.5" />
                            Green Room
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-6 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {!isRegistrationLocked && reg.status !== 'APPROVED' && (
                          <button
                            type="button"
                            onClick={() => void handleStatusApprove(reg.id)}
                            className="p-1.5 rounded-lg text-[#526070] hover:text-emerald-600 hover:bg-emerald-50 transition-colors"
                            title="Approve Entry"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        )}
                        {isLockedInGreenRoom || isRegistrationLocked ? (
                          <span
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-500 cursor-not-allowed"
                            title={isLockedInGreenRoom ? 'Checked in at Green Room — cannot delete or revoke' : 'Registration is locked — unlock registration to modify or revoke'}
                          >
                            <Lock className="w-3 h-3" />
                            Locked
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleDelete(reg.id, reg.participantName)}
                            className="p-1.5 rounded-lg text-[#526070] hover:text-[#DC2626] hover:bg-red-50 transition-colors"
                            title="Revoke Entry"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Add Registration Modal */}
        <Modal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          title="New Competition Registration"
          description="Enroll a contestant or team ensemble into an active festival competition"
          maxWidth="lg"
          footer={
            <div className="flex items-center justify-end gap-2 w-full">
              <Button variant="outline" size="sm" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={() => { const form = document.querySelector<HTMLFormElement>('[data-registration-form]'); form?.requestSubmit(); }} isLoading={saving} disabled={saving || isRegistrationLocked}>
                Confirm Registration
              </Button>
            </div>
          }
        >
          <form data-registration-form onSubmit={handleSave} className="space-y-5">
            {isRegistrationLocked && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
                Registration is currently locked. Unlock registration before submitting new entries.
              </p>
            )}
            {error && (
              <p className="text-xs text-[#DC2626] font-semibold">{error}</p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="Select Team"
                value={teamId}
                onChange={(e) => handleTeamChange(e.target.value)}
                options={teams.map(t => ({ value: t.id, label: `${t.name} (${t.code})` }))}
              />
              <Select
                label="Select Category Tier"
                value={categoryId}
                onChange={(e) => handleCategoryChange(e.target.value)}
                options={categories.map(c => ({ value: c.id, label: c.name }))}
              />
            </div>

            <div>
              <Select
                label="Select Competition"
                value={competitionId}
                onChange={(e) => handleCompetitionChange(e.target.value)}
                options={availableCompetitions.map(c => ({ value: c.id, label: `${c.name} (${c.type === 'SOLO' ? 'Individual' : 'Group'})` }))}
              />
            </div>

            {selectedCategory && resolveCategoryEligibilityPolicy(selectedCategory) === 'OPEN_TO_SELECTED' && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                <span className="font-semibold">Open to Selected Categories:</span>{' '}
                Only participants from {formatSelectedCategoriesLabel(selectedCategory, categories)} can enter.
              </p>
            )}

            {availableCompetitions.length === 0 && (
              <p className="text-xs text-amber-600 italic">
                No active competitions available for {selectedCategory?.name || 'this category'}.
              </p>
            )}

            <ParticipantRegistrationPicker
              key={`${teamId}-${competitionId}`}
              isGroup={isGroup}
              groupSize={selectedCompetition?.groupSize}
              participants={availableParticipants}
              selectedParticipantIds={participantIds}
              onChangeSelectedParticipantIds={setParticipantIds}
              groupMemberIds={groupMemberIds}
              onChangeGroupMemberIds={setGroupMemberIds}
              quota={teamQuota}
              emptyMessage="No eligible participants found in this team and category. Please register students first."
            />
          </form>
        </Modal>
      </div>
    </AdminLayout>
  );
}
