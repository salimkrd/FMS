'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Users } from 'lucide-react';
import type { Participant } from '@/types/fest';
import {
  formatBibTag,
  resolveGroupRoster,
  type GroupMemberEntry,
  type GroupRosterSource,
  type ResolvedGroupRoster
} from '@/domain/groupRoster';

export {
  formatBibTag,
  resolveGroupRoster,
  type GroupMemberEntry,
  type GroupRosterSource,
  type ResolvedGroupRoster
};

interface GroupRosterDisplayProps {
  source: GroupRosterSource;
  fallbackSource?: GroupRosterSource | null;
  participants?: Participant[];
  /** Number of accompanying members visible before requiring expansion. Defaults to 2; pass Infinity to show all. */
  previewLimit?: number;
  compact?: boolean;
  className?: string;
}

export const GroupRosterDisplay: React.FC<GroupRosterDisplayProps> = ({
  source,
  fallbackSource,
  participants = [],
  previewLimit = 2,
  compact = false,
  className = ''
}) => {
  const [expanded, setExpanded] = useState(false);
  const resolved = resolveGroupRoster(source, participants, fallbackSource);

  if (!resolved) return null;

  const { leaderName, leaderBib, members, totalMembers } = resolved;
  const visibleMembers = expanded || !Number.isFinite(previewLimit)
    ? members
    : members.slice(0, previewLimit);
  const hiddenCount = Math.max(0, members.length - visibleMembers.length);

  return (
    <div className={`space-y-1.5 ${className}`}>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 rounded-md border border-purple-200 bg-purple-50 px-1.5 py-0.5 text-[10px] font-bold text-purple-800">
          <Users className="h-3 w-3" />
          Group · {totalMembers}
        </span>
        <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-900">
          <span className="font-bold uppercase tracking-wide text-emerald-700">Leader:</span>
          <span>{leaderName}</span>
          {leaderBib && <span className="font-mono text-[10px] text-emerald-700">{leaderBib}</span>}
        </span>
      </div>

      {members.length > 0 && (
        <div className={`flex flex-wrap items-center gap-1 ${compact ? 'pt-0.5' : ''}`}>
          {visibleMembers.map(member => (
            <span
              key={member.id}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-700"
            >
              <span>{member.name}</span>
              {member.bib && <span className="font-mono text-[10px] text-slate-500">{member.bib}</span>}
            </span>
          ))}
          {(hiddenCount > 0 || (expanded && Number.isFinite(previewLimit) && members.length > previewLimit)) && (
            <button
              type="button"
              onClick={() => setExpanded(current => !current)}
              className="inline-flex items-center gap-0.5 rounded-md border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-700 transition hover:bg-blue-100"
            >
              {expanded ? (
                <>
                  Show less
                  <ChevronUp className="h-3 w-3" />
                </>
              ) : (
                <>
                  +{hiddenCount} more
                  <ChevronDown className="h-3 w-3" />
                </>
              )}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
