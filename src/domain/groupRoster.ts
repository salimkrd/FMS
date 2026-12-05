import type { CompetitionType, Participant } from '@/types/fest';

export interface GroupMemberEntry {
  id: string;
  name: string;
  bib: string;
}

export interface GroupRosterSource {
  type?: CompetitionType;
  participantName?: string;
  groupLeaderId?: string;
  groupSize?: number;
  groupMemberIds?: string[];
  groupMemberSnapshots?: GroupMemberEntry[];
  groupMembers?: string[];
}

export interface ResolvedGroupRoster {
  leaderName: string;
  leaderBib: string;
  members: GroupMemberEntry[];
  totalMembers: number;
}

export function formatBibTag(bib?: string): string {
  const clean = (bib || '').trim();
  if (!clean) return '';
  return clean.startsWith('#') ? clean : `#${clean}`;
}

/**
 * Resolves the leader and accompanying group members from snapshots, live
 * registration fallback, or legacy participant ID arrays without duplicating
 * the leader inside the accompanying-members list.
 */
export function resolveGroupRoster(
  source: GroupRosterSource,
  participants: Participant[] = [],
  fallbackSource?: GroupRosterSource | null
): ResolvedGroupRoster | null {
  const resolvedType = source.type || fallbackSource?.type;
  if (resolvedType !== 'GROUP') return null;

  const participantById = new Map(participants.map(participant => [participant.id, participant]));
  const leaderId = (source.groupLeaderId || fallbackSource?.groupLeaderId || '').trim();
  const leaderRecord = leaderId ? participantById.get(leaderId) : undefined;

  const rawLeaderName = (source.participantName || fallbackSource?.participantName || '').trim();
  const leaderName =
    leaderRecord?.name ||
    rawLeaderName.replace(/\s*&\s*Team$/i, '').trim() ||
    'Group Leader';
  const leaderBib = formatBibTag(leaderRecord?.bib);

  const rawSnapshots = source.groupMemberSnapshots?.length
    ? source.groupMemberSnapshots
    : fallbackSource?.groupMemberSnapshots;

  const seenIds = new Set<string>(leaderId ? [leaderId] : []);
  const members: GroupMemberEntry[] = [];

  if (rawSnapshots?.length) {
    for (const snapshot of rawSnapshots) {
      const id = (snapshot.id || '').trim();
      const liveParticipant = id ? participantById.get(id) : undefined;
      if (id && seenIds.has(id)) continue;
      if (id) seenIds.add(id);
      members.push({
        id: id || snapshot.name,
        name: liveParticipant?.name || snapshot.name,
        bib: formatBibTag(liveParticipant?.bib || snapshot.bib)
      });
    }
  } else {
    const fallbackIds = [
      ...(source.groupMemberIds || fallbackSource?.groupMemberIds || []),
      ...(source.groupMembers || fallbackSource?.groupMembers || [])
    ];
    for (const rawId of fallbackIds) {
      const id = String(rawId || '').trim();
      if (!id || seenIds.has(id)) continue;
      seenIds.add(id);
      const participant = participantById.get(id);
      members.push({
        id,
        name: participant?.name || id,
        bib: formatBibTag(participant?.bib)
      });
    }
  }

  const declaredSize = Number(source.groupSize ?? fallbackSource?.groupSize ?? 0);
  const totalMembers = Math.max(
    declaredSize || 0,
    members.length + (leaderName ? 1 : 0)
  );

  return {
    leaderName,
    leaderBib,
    members,
    totalMembers
  };
}
