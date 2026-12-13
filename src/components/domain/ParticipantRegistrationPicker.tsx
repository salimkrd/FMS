'use client';

import React, { useMemo, useState } from 'react';
import { Check, Crown, Search, Users, X } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { formatBibTag } from '@/components/domain/GroupRosterDisplay';
import type { TeamCompetitionQuotaStatus } from '@/domain/competitionQuota';
import type { Participant } from '@/types/fest';

interface ParticipantRegistrationPickerProps {
  isGroup: boolean;
  groupSize?: number;
  participants: Participant[];
  selectedParticipantIds: string[];
  onChangeSelectedParticipantIds: React.Dispatch<React.SetStateAction<string[]>>;
  groupMemberIds: string[];
  onChangeGroupMemberIds: React.Dispatch<React.SetStateAction<string[]>>;
  quota?: TeamCompetitionQuotaStatus | null;
  emptyMessage?: string;
}

export const ParticipantRegistrationPicker: React.FC<ParticipantRegistrationPickerProps> = ({
  isGroup,
  groupSize,
  participants,
  selectedParticipantIds,
  onChangeSelectedParticipantIds,
  groupMemberIds,
  onChangeGroupMemberIds,
  quota = null,
  emptyMessage = 'No eligible participants found. Please register students first.'
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const requiredMembers = Math.max(0, Number(groupSize || 0) - 1);
  const leaderId = isGroup ? selectedParticipantIds[0] || '' : '';
  const participantById = useMemo(
    () => new Map(participants.map(participant => [participant.id, participant])),
    [participants]
  );
  const leaderParticipant = leaderId ? participantById.get(leaderId) : undefined;
  const selectedMembers = useMemo(
    () => groupMemberIds
      .map(id => participantById.get(id))
      .filter((participant): participant is Participant => Boolean(participant)),
    [groupMemberIds, participantById]
  );

  const filteredParticipants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return participants;
    return participants.filter(participant =>
      [participant.name, participant.bib, participant.categoryName, participant.classGrade]
        .some(value => String(value || '').toLowerCase().includes(q))
    );
  }, [participants, searchQuery]);

  const handleSelectLeader = (participantId: string) => {
    if (leaderId === participantId) {
      onChangeSelectedParticipantIds([]);
      return;
    }
    if (quota?.isFullForTeam) return;
    onChangeSelectedParticipantIds([participantId]);
    onChangeGroupMemberIds(current => current.filter(id => id !== participantId));
  };

  const handleToggleGroupMember = (participantId: string) => {
    if (participantId === leaderId || quota?.isFullForTeam) return;
    onChangeGroupMemberIds(current => {
      if (current.includes(participantId)) {
        return current.filter(id => id !== participantId);
      }
      if (current.length >= requiredMembers) return current;
      return [...current, participantId];
    });
  };

  const handleToggleSoloParticipant = (participantId: string) => {
    onChangeSelectedParticipantIds(current => {
      if (current.includes(participantId)) {
        return current.filter(id => id !== participantId);
      }
      if (quota && current.length >= quota.remainingForTeam) {
        return current;
      }
      return [...current, participantId];
    });
  };

  return (
    <div className="space-y-3">
      {quota && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
            quota.isFullForTeam
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-blue-100 bg-blue-50/70 text-blue-900'
          }`}
        >
          <span className="font-semibold">
            Team Limit: {quota.usedByTeam} / {quota.maxPerTeam} registered
          </span>
          <span className="font-bold">
            {quota.isFullForTeam
              ? 'Limit reached for this team'
              : `${quota.remainingForTeam} slot${quota.remainingForTeam === 1 ? '' : 's'} remaining for this team`}
          </span>
        </div>
      )}
      {isGroup ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5 text-xs font-bold text-slate-800">
              <Users className="h-3.5 w-3.5 shrink-0 text-purple-600" />
              <span className="min-w-0 break-words">
                Group Roster · {Number(groupSize || 0) > 0 ? `${groupSize} total (1 Leader + ${requiredMembers} Members)` : 'Group size not set'}
              </span>
            </div>
            <div className="flex flex-wrap shrink-0 items-center gap-1.5 text-[11px] font-bold">
              <span className={`rounded-full px-2 py-0.5 ${leaderParticipant ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                Leader: {leaderParticipant ? '1/1' : '0/1'}
              </span>
              <span className={`rounded-full px-2 py-0.5 ${groupMemberIds.length === requiredMembers ? 'bg-blue-100 text-blue-800' : 'bg-slate-200 text-slate-700'}`}>
                Members: {groupMemberIds.length}/{requiredMembers}
              </span>
            </div>
          </div>

          {(leaderParticipant || selectedMembers.length > 0) && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {leaderParticipant && (
                <button
                  type="button"
                  onClick={() => onChangeSelectedParticipantIds([])}
                  className="inline-flex max-w-full items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-100"
                  title="Remove leader"
                >
                  <Crown className="h-3 w-3 shrink-0 text-emerald-700" />
                  <span className="min-w-0 truncate">{leaderParticipant.name}</span>
                  {leaderParticipant.bib && <span className="shrink-0 font-mono text-[10px] text-emerald-700">{formatBibTag(leaderParticipant.bib)}</span>}
                  <X className="h-3 w-3 shrink-0 opacity-60" />
                </button>
              )}
              {selectedMembers.map(member => (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => handleToggleGroupMember(member.id)}
                  className="inline-flex max-w-full items-center gap-1 rounded-lg border border-blue-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-800 hover:bg-red-50 hover:border-red-200"
                  title="Remove member"
                >
                  <span className="min-w-0 truncate">{member.name}</span>
                  {member.bib && <span className="shrink-0 font-mono text-[10px] text-slate-500">{formatBibTag(member.bib)}</span>}
                  <X className="h-3 w-3 shrink-0 text-slate-400" />
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="min-w-0 text-sm font-semibold text-slate-800">Select Student Contestant(s)</label>
          <span className="shrink-0 text-xs font-semibold text-blue-700">{selectedParticipantIds.length} selected</span>
        </div>
      )}

      {participants.length > 0 && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search eligible contestant by name or Chest No..."
            aria-label="Search eligible contestants"
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear participant search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {participants.length === 0 ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-3 text-xs text-amber-800">
          {emptyMessage}
        </p>
      ) : filteredParticipants.length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-4 text-center text-xs text-slate-500">
          No eligible contestants match &ldquo;{searchQuery}&rdquo;.
        </p>
      ) : isGroup ? (
        <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
          {filteredParticipants.map(participant => {
            const isSelectedLeader = leaderId === participant.id;
            const isSelectedMember = groupMemberIds.includes(participant.id);
            const leaderDisabled = Boolean(quota?.isFullForTeam && !isSelectedLeader);
            const memberDisabled = Boolean(
              quota?.isFullForTeam ||
              isSelectedLeader ||
              (!isSelectedMember && groupMemberIds.length >= requiredMembers)
            );

            return (
              <div
                key={participant.id}
                className={`flex flex-wrap items-center justify-between gap-2.5 px-3 py-2.5 transition-colors ${
                  isSelectedLeader ? 'bg-emerald-50/60' : isSelectedMember ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                }`}
              >
                <div className="min-w-0 flex-1 basis-40">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="min-w-0 truncate text-sm font-medium text-slate-900">{participant.name}</span>
                    {isSelectedLeader && <Badge variant="success" size="sm" className="shrink-0">Leader</Badge>}
                  </div>
                  <span className="block text-xs text-slate-500">
                    {participant.bib ? formatBibTag(participant.bib) : 'No Chest No'}
                    {participant.categoryName || participant.classGrade ? ` · ${participant.categoryName || participant.classGrade}` : ''}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={leaderDisabled}
                    onClick={() => handleSelectLeader(participant.id)}
                    aria-pressed={isSelectedLeader}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                      isSelectedLeader
                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800'
                    }`}
                  >
                    <Crown className="h-3 w-3" />
                    Leader
                  </button>
                  <button
                    type="button"
                    disabled={memberDisabled}
                    onClick={() => handleToggleGroupMember(participant.id)}
                    aria-pressed={isSelectedMember}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                      isSelectedMember
                        ? 'border-blue-600 bg-blue-600 text-white shadow-xs'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800'
                    }`}
                  >
                    {isSelectedMember && <Check className="h-3 w-3" />}
                    Member
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
          {filteredParticipants.map(participant => {
            const isChecked = selectedParticipantIds.includes(participant.id);
            const isSoloDisabled = Boolean(
              quota?.isFullForTeam ||
              (!isChecked && quota != null && selectedParticipantIds.length >= quota.remainingForTeam)
            );
            return (
              <label
                key={participant.id}
                className={`flex items-center gap-3 px-3 py-3 ${
                  isSoloDisabled ? 'cursor-not-allowed bg-slate-50/70 opacity-60' : 'cursor-pointer hover:bg-slate-50'
                }`}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  disabled={isSoloDisabled}
                  onChange={() => handleToggleSoloParticipant(participant.id)}
                  className="h-4 w-4 shrink-0 rounded border-slate-300 text-blue-600 focus:ring-blue-500 disabled:cursor-not-allowed"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-slate-900">{participant.name}</span>
                  <span className="block text-xs text-slate-500">
                    {participant.bib ? formatBibTag(participant.bib) : 'No Chest No'}
                    {participant.categoryName || participant.classGrade ? ` · ${participant.categoryName || participant.classGrade}` : ''}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      )}

      <p className="text-xs leading-5 text-slate-500">
        {isGroup
          ? `Choose 1 Leader and ${requiredMembers} additional member(s). The group receives one registration and one shared result.`
          : 'Select multiple eligible contestants. Each selected contestant receives a separate registration and Chest number.'}
      </p>
    </div>
  );
};
