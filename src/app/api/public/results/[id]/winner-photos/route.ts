import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb, syncWorkloadIdentityToken } from '@/lib/firebase/admin';
import { getAdminFestivalCollection, getAdminFestivalDoc, resolveApiFestivalScope } from '@/lib/firebase/festivalApiScope';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function safePublicPhotoUrl(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  const trimmed = value.trim();
  if (trimmed.startsWith('/api/storage/object?key=')) return trimmed;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/**
 * Return only photo URLs for ranked entries of a published result.
 * Public visitors never receive participant records, names, contact details, or DOB.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await syncWorkloadIdentityToken();
    const scope = resolveApiFestivalScope(request);
    const { id } = await context.params;
    if (!id || id.length > 180) {
      return NextResponse.json({ error: 'Invalid result ID.' }, { status: 400 });
    }

    const db = getAdminDb();
    if (!db) {
      return NextResponse.json({ error: 'Database service unavailable.' }, { status: 503 });
    }

    const resultSnapshot = await getAdminFestivalDoc(db, scope, 'results', id).get();
    if (!resultSnapshot.exists || resultSnapshot.data()?.resultStatus !== 'PUBLISHED') {
      return NextResponse.json({ error: 'Published result not found.' }, { status: 404 });
    }

    const ranks = Array.isArray(resultSnapshot.data()?.ranks)
      ? resultSnapshot.data()!.ranks as Array<Record<string, unknown>>
      : [];
    const eligibleRanks = ranks.filter(rank =>
      [1, 2, 3].includes(Number(rank.rank)) &&
      typeof rank.registrationId === 'string' &&
      rank.registrationId.length > 0
    );

    const photoEntries = await Promise.all(eligibleRanks.map(async rank => {
      const registrationId = rank.registrationId as string;
      const registrationSnapshot = await getAdminFestivalDoc(db, scope, 'registrations', registrationId).get();
      if (!registrationSnapshot.exists) return null;
      const registration = registrationSnapshot.data()!;
      let participantSnapshot = null;

      const linkedParticipantId = typeof registration.participantId === 'string'
        ? registration.participantId
        : typeof registration.groupLeaderId === 'string'
          ? registration.groupLeaderId
          : '';
      if (linkedParticipantId) {
        participantSnapshot = await getAdminFestivalDoc(db, scope, 'participants', linkedParticipantId).get();
      }

      // Older imports may not have participantId on the registration. In that case
      // use the registered bib and team only, and return no photo if the match is ambiguous.
      if (!participantSnapshot?.exists) {
        const rawBib = String(registration.chestNumber || rank.bib || '').trim();
        const bareBib = rawBib.replace(/^#/, '');
        const bibCandidates = [...new Set([rawBib, bareBib, bareBib ? `#${bareBib}` : ''].filter(Boolean))];
        const candidateMap = new Map<string, FirebaseFirestore.QueryDocumentSnapshot>();
        for (const bib of bibCandidates) {
          const matching = await getAdminFestivalCollection(db, scope, 'participants').where('bib', '==', bib).get();
          for (const doc of matching.docs) {
            if (
              (!rank.teamId || doc.data().teamId === rank.teamId) &&
              (!rank.candidateName || String(doc.data().name || '').trim().toLowerCase() === String(rank.candidateName).trim().toLowerCase())
            ) candidateMap.set(doc.id, doc);
          }
        }
        if (candidateMap.size === 1) participantSnapshot = [...candidateMap.values()][0];
      }

      if (!participantSnapshot?.exists) return null;
      const photoUrl = safePublicPhotoUrl(participantSnapshot.data()?.photoUrl);
      return photoUrl ? [registrationId, photoUrl] as const : null;
    }));

    const photos = Object.fromEntries(
      photoEntries.filter((entry): entry is readonly [string, string] => entry !== null)
    );
    return NextResponse.json({ photos }, {
      headers: {
        'Cache-Control': 'public, max-age=30, s-maxage=30, stale-while-revalidate=60',
        'Vary': 'Accept-Encoding, x-festival-id',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Unable to load published winner photos.' }, { status: 500 });
  }
}
