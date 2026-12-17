import { NextRequest, NextResponse } from 'next/server';
import { getParticipantSession } from '@/services/participantPortalAuth';
import { getAdminFestivalCollection, getAdminFestivalDoc } from '@/lib/firebase/festivalApiScope';
import { countParticipantRegisteredCompetitions } from '@/domain/registrationCounts';

export async function GET(req: NextRequest) {
  try {
    const session = await getParticipantSession(req);
    if (!session) return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });

    const { id, data, db, scope } = session;
    // Only the authenticated participant's own editable contact details are returned.
    // DOB, admin-only remarks, unpublished marks, the full roster, and other participants stay private.
    const regsCol = getAdminFestivalCollection(db, scope, 'registrations');
    const [solo, leader, legacy] = await Promise.all([
      regsCol.where('participantId', '==', id).get(),
      regsCol.where('groupLeaderId', '==', id).get(),
      regsCol.where('groupMembers', 'array-contains', id).get()
    ]);
    const registrationDocs = new Map<string, FirebaseFirestore.QueryDocumentSnapshot>();
    [...solo.docs, ...leader.docs, ...legacy.docs].forEach(doc => registrationDocs.set(doc.id, doc));
    const registrations = Array.from(registrationDocs.values()).filter(doc => {
      const reg = doc.data();
      return reg.status !== 'REJECTED' && reg.status !== 'CANCELLED' && (
        reg.participantId === id ||
        reg.groupLeaderId === id ||
        (Array.isArray(reg.groupMembers) && reg.groupMembers.includes(id))
      );
    });

    const competitionIds = [...new Set(registrations.map(doc => doc.data().competitionId).filter((val): val is string => typeof val === 'string' && !!val))];
    const details = await Promise.all(competitionIds.map(async compId => {
      const [competition, results, schedules] = await Promise.all([
        getAdminFestivalDoc(db, scope, 'competitions', compId).get(),
        getAdminFestivalCollection(db, scope, 'results').where('competitionId', '==', compId).get(),
        getAdminFestivalCollection(db, scope, 'schedules').where('competitionId', '==', compId).get()
      ]);
      const published = results.docs.find(doc => doc.data().resultStatus === 'PUBLISHED');
      const scheduleSlots = schedules.docs
        .map(doc => doc.data())
        .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || String(a.startTime || '').localeCompare(String(b.startTime || '')));
      return [compId, {
        competition: competition.data() || {},
        result: published?.data(),
        schedules: scheduleSlots
      }] as const;
    }));
    const detailsMap = new Map(details);
    const normalizeCodeLetter = (value: unknown): string | null => {
      if (typeof value !== 'string') return null;
      const clean = value.trim().toUpperCase();
      return clean || null;
    };

    const assignmentLookupEntries = await Promise.all(
      registrations.map(async doc => {
        const reg = doc.data();
        const values = detailsMap.get(reg.competitionId);
        const contest = values?.competition || {};
        const published = values?.result;
        const rank = published?.ranks?.find((row: { registrationId?: string }) => row.registrationId === doc.id);
        const scheduleStatus =
          contest.scheduleStatus === 'LIVE' || contest.scheduleStatus === 'COMPLETED'
            ? contest.scheduleStatus
            : 'SCHEDULED';
        const isCompleted = scheduleStatus === 'COMPLETED' || Boolean(rank);
        if (!isCompleted) return [doc.id, null] as const;

        const inlineCode =
          normalizeCodeLetter((rank as { codeLetter?: unknown } | undefined)?.codeLetter) ||
          normalizeCodeLetter(reg.codeLetter);
        if (inlineCode) return [doc.id, inlineCode] as const;

        if (!reg.competitionId) return [doc.id, null] as const;
        try {
          const assignmentSnap = await getAdminFestivalDoc(
            db,
            scope,
            'greenRoomAssignments',
            `${reg.competitionId}_${doc.id}`
          ).get();
          return [doc.id, normalizeCodeLetter(assignmentSnap.data()?.codeLetter)] as const;
        } catch {
          return [doc.id, null] as const;
        }
      })
    );
    const codeLetterByRegId = new Map(assignmentLookupEntries);

    const events = registrations.map(doc => {
      const reg = doc.data();
      const values = detailsMap.get(reg.competitionId);
      const contest = values?.competition || {};
      const published = values?.result;
      const rank = published?.ranks?.find((row: { registrationId?: string }) => row.registrationId === doc.id);
      const isGroupEvent = contest.type === 'GROUP' || reg.type === 'GROUP';
      const soloResult = !isGroupEvent && rank;
      const scheduleStatus = contest.scheduleStatus === 'LIVE' || contest.scheduleStatus === 'COMPLETED' ? contest.scheduleStatus : 'SCHEDULED';
      const isCompleted = scheduleStatus === 'COMPLETED' || Boolean(rank);
      return {
        registrationId: doc.id,
        name: contest.name || reg.competitionName || '',
        code: contest.code || '',
        type: isGroupEvent ? 'GROUP' : 'SOLO',
        mode: contest.performanceMode || null,
        // Timetable data is sourced exclusively from Schedule slots, never legacy Competition fields.
        date: [...new Set((values?.schedules || []).map(slot => String(slot.date || '')).filter(Boolean))].join(', '),
        timeSlot: (values?.schedules || []).map(slot => [slot.startTime, slot.endTime].filter(Boolean).join(' – ')).filter(Boolean).join('; '),
        stageName: [...new Set((values?.schedules || []).map(slot => String(slot.stageName || '')).filter(Boolean))].join(', '),
        scheduleStatus,
        codeLetter: isCompleted ? (codeLetterByRegId.get(doc.id) ?? null) : null,
        registrationStatus: reg.status,
        groupName: isGroupEvent ? reg.participantName : undefined,
        published: !!rank,
        score: rank && Number.isFinite(rank.score) ? rank.score : null,
        grade: rank?.grade || null,
        position: rank?.rank ?? null,
        // Only individual SOLO results contribute to the participant's points.
        individualPoints: soloResult ? Number(rank.officialPoints ?? rank.totalEarnedPoints ?? (rank as { points?: unknown }).points ?? 0) : 0,
        groupTeamPoints: isGroupEvent && rank ? Number(rank.officialPoints ?? rank.totalEarnedPoints ?? (rank as { points?: unknown }).points ?? 0) : 0
      };
    });
    events.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
    const individualPoints = events.reduce((sum, event) => sum + (event.published ? event.individualPoints : 0), 0);
    const registeredCompetitionsCount = countParticipantRegisteredCompetitions(
      registrations.map(doc => doc.data()),
      id
    );
    const profile = {
      id,
      bib: data.bib || '',
      name: data.name || '',
      place: data.place || '',
      teamId: data.teamId || '',
      teamName: data.teamName || '',
      teamCode: data.teamCode || '',
      categoryName: data.categoryName || '',
      categoryId: data.categoryId || '',
      classGrade: data.classGrade || '',
      division: data.division || '',
      photoUrl: data.photoUrl || '',
      idStatus: data.idStatus || 'GENERATED',
      email: data.email || '',
      phone: data.phone || '',
      remarks: data.participantRemarks || ''
    };
    return NextResponse.json({
      profile, events,
      summary: {
        competitions: registeredCompetitionsCount,
        soloEvents: events.filter(x => x.type === 'SOLO').length,
        groupEvents: events.filter(x => x.type === 'GROUP').length,
        individualPoints
      }
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('[ParticipantPortal] Dashboard error:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json({ error: 'Could not load the participant dashboard.' }, { status: 503 });
  }
}
