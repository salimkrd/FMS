import { describe, expect, it } from 'vitest';
import { resolveGroupRoster } from '@/domain/groupRoster';
import type { Participant } from '@/types/fest';

const makeParticipant = (id: string, name: string, bib: string): Participant => ({
  id,
  bib,
  name,
  email: '',
  phone: '',
  teamId: 'team-1',
  teamCode: 'SHA',
  teamName: 'Al-Shamama',
  categoryId: 'cat-1',
  categoryName: 'Senior',
  classGrade: '10',
  dob: '',
  photoUrl: '',
  registeredEventIds: [],
  idStatus: 'GENERATED'
});

describe('resolveGroupRoster', () => {
  it('returns null for SOLO entries', () => {
    expect(resolveGroupRoster({ type: 'SOLO', participantName: 'Zayd' })).toBeNull();
  });

  it('resolves leader bib and accompanying members from Green Room assignment snapshots', () => {
    const participants = [
      makeParticipant('p-leader', 'Amina K', '#101'),
      makeParticipant('p-2', 'Fathima N', '#102'),
      makeParticipant('p-3', 'Hiba P', '103')
    ];

    const resolved = resolveGroupRoster(
      {
        type: 'GROUP',
        participantName: 'Amina K & Team',
        groupLeaderId: 'p-leader',
        groupSize: 3,
        groupMemberSnapshots: [
          { id: 'p-2', name: 'Fathima N', bib: '#102' },
          { id: 'p-3', name: 'Hiba P', bib: '103' }
        ]
      },
      participants
    );

    expect(resolved).toEqual({
      leaderName: 'Amina K',
      leaderBib: '#101',
      members: [
        { id: 'p-2', name: 'Fathima N', bib: '#102' },
        { id: 'p-3', name: 'Hiba P', bib: '#103' }
      ],
      totalMembers: 3
    });
  });

  it('falls back to registration snapshots when an older Green Room assignment has no member snapshots', () => {
    const participants = [makeParticipant('p-leader', 'Amina K', '#101')];

    const resolved = resolveGroupRoster(
      {
        type: 'GROUP',
        participantName: 'Amina K & Team',
        groupLeaderId: 'p-leader',
        groupSize: 3
      },
      participants,
      {
        type: 'GROUP',
        groupLeaderId: 'p-leader',
        groupMemberSnapshots: [
          { id: 'p-leader', name: 'Amina K', bib: '#101' },
          { id: 'p-2', name: 'Nihal T', bib: '#104' },
          { id: 'p-3', name: 'Rayan M', bib: '#105' }
        ]
      }
    );

    expect(resolved).toEqual({
      leaderName: 'Amina K',
      leaderBib: '#101',
      members: [
        { id: 'p-2', name: 'Nihal T', bib: '#104' },
        { id: 'p-3', name: 'Rayan M', bib: '#105' }
      ],
      totalMembers: 3
    });
  });
});
