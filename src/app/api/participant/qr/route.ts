import { NextRequest, NextResponse } from 'next/server';
import { getParticipantSession } from '@/services/participantPortalAuth';
import { getAdminFestivalCollection } from '@/lib/firebase/festivalApiScope';
import { QrSignerService } from '@/services/qrSignerService';
import { countParticipantRegisteredCompetitions } from '@/domain/registrationCounts';

export async function GET(req: NextRequest) {
  try {
    const session = await getParticipantSession(req);
    if (!session) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    const bib = session.data.bib;
    if (typeof bib !== 'string' || !bib) {
      return NextResponse.json({ error: 'Participant has no assigned chest number.' }, { status: 400 });
    }
    const regsCol = getAdminFestivalCollection(session.db, session.scope, 'registrations');
    const [soloRegistrations, leaderRegistrations, groupMemberRegistrations, legacyGroupRegistrations] = await Promise.all([
      regsCol.where('participantId', '==', session.id).get(),
      regsCol.where('groupLeaderId', '==', session.id).get(),
      regsCol.where('groupMemberIds', 'array-contains', session.id).get(),
      regsCol.where('groupMembers', 'array-contains', session.id).get()
    ]);
    const registrationDocs = new Map<string, FirebaseFirestore.QueryDocumentSnapshot>();
    [...soloRegistrations.docs, ...leaderRegistrations.docs, ...groupMemberRegistrations.docs, ...legacyGroupRegistrations.docs]
      .forEach(registration => registrationDocs.set(registration.id, registration));
    const registeredCompetitionsCount = countParticipantRegisteredCompetitions(
      Array.from(registrationDocs.values(), registration => registration.data()),
      session.id
    );

    const { token, payload, compactPayload } = QrSignerService.signParticipantQr(session.id, bib);
    return NextResponse.json(
      { success: true, token, payload, compactPayload, qrPayload: payload, registeredCompetitionsCount },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.warn('[ParticipantPortal] QR issue:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json({ error: 'Could not create a verified QR badge.' }, { status: 503 });
  }
}
