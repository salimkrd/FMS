import { NextRequest, NextResponse } from 'next/server';
import { AuthService } from '@/services/authService';
import { getParticipantSession } from '@/services/participantPortalAuth';
import { getAdminDb, syncWorkloadIdentityToken } from '@/lib/firebase/admin';
import { getAdminFestivalDoc, resolveApiFestivalScope } from '@/lib/firebase/festivalApiScope';
import { getFestivalStoragePath, type FestivalScopeTarget } from '@/lib/firebase/festivalScope';
import { isAllowedSameOrigin, resolveRequestOrigin } from '@/lib/requestOrigin';
import { ObjectStorageService } from '@/services/objectStorageService';

export const runtime = 'nodejs';

const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
const PHOTO_TYPES = {
  'image/jpeg': { extension: 'jpg', signature: (b: Buffer) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  'image/png': { extension: 'png', signature: (b: Buffer) => b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  'image/webp': { extension: 'webp', signature: (b: Buffer) => b.length >= 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP' }
} as const;

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!/^part-[a-zA-Z0-9_-]{1,100}$/.test(id)) {
      return NextResponse.json({ error: 'Invalid participant ID.' }, { status: 400 });
    }

    if (!isAllowedSameOrigin(req)) {
      return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
    }

    await syncWorkloadIdentityToken();
    const db = getAdminDb();
    if (!db || !ObjectStorageService.isAvailable()) {
      return NextResponse.json({ error: 'Photo storage is currently unavailable.' }, { status: 503 });
    }

    const authorization = req.headers.get('authorization') || '';
    const idToken = authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
    let scope: FestivalScopeTarget;
    let participant: FirebaseFirestore.DocumentData;
    let participantRef: FirebaseFirestore.DocumentReference;

    if (idToken) {
      const user = await AuthService.verifySession(idToken);
      scope = resolveApiFestivalScope(req, user);
      participantRef = getAdminFestivalDoc(db, scope, 'participants', id);
      const participantSnap = await participantRef.get();
      if (!participantSnap.exists) {
        return NextResponse.json({ error: 'Participant not found.' }, { status: 404 });
      }
      participant = participantSnap.data()!;
      await AuthService.assertTeamManager(idToken, String(participant.teamId || ''), scope);
    } else {
      const session = await getParticipantSession(req);
      if (!session || session.id !== id) {
        return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
      }
      scope = session.scope;
      participantRef = getAdminFestivalDoc(db, scope, 'participants', id);
      participant = session.data;
    }

    const form = await req.formData();
    const upload = form.get('photo');
    if (!(upload instanceof File)) {
      return NextResponse.json({ error: 'Choose a photo to upload.' }, { status: 400 });
    }
    if (upload.size < 1 || upload.size > MAX_PHOTO_BYTES) {
      return NextResponse.json({ error: 'Photo must be smaller than 4 MB.' }, { status: 400 });
    }

    const mime = upload.type.toLowerCase();
    const definition = PHOTO_TYPES[mime as keyof typeof PHOTO_TYPES];
    if (!definition) {
      return NextResponse.json({ error: 'Use a JPG, PNG, or WebP image.' }, { status: 400 });
    }

    const bytes = Buffer.from(await upload.arrayBuffer());
    if (bytes.length !== upload.size || !definition.signature(bytes)) {
      return NextResponse.json({ error: 'The selected file is not a valid image of the declared type.' }, { status: 400 });
    }

    const filePath = getFestivalStoragePath(scope, `participants/${id}/profile.${definition.extension}`);
    const expectedParticipantPrefix = getFestivalStoragePath(scope, `participants/${id}/`);
    const previousStoragePath = typeof participant.photoStoragePath === 'string' ? participant.photoStoragePath : '';
    const uploaded = await ObjectStorageService.uploadObject({
      storagePath: filePath,
      bytes,
      contentType: mime,
      cacheControl: 'private, max-age=3600',
      requestOrigin: resolveRequestOrigin(req),
    });
    const photoUrl = uploaded.url;
    await participantRef.update({
      photoUrl,
      photoUpdatedAt: new Date().toISOString(),
      photoStoragePath: filePath
    });

    // Remove only a previous upload owned by this participant, after the new
    // photo URL has been committed successfully.
    if (previousStoragePath.startsWith(expectedParticipantPrefix) && previousStoragePath !== filePath) {
      await ObjectStorageService.deleteObject(previousStoragePath).catch(error => {
        console.warn('[ParticipantPhotoUpload] Old photo cleanup skipped:', error instanceof Error ? error.message : 'unknown');
      });
    }

    return NextResponse.json({ success: true, photoUrl }, {
      headers: { 'Cache-Control': 'no-store' }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unknown';
    const lower = message.toLowerCase();
    if (lower.includes('unauthorized') || lower.includes('security violation') || lower.includes('cross-team access denied')) {
      return NextResponse.json({ error: 'You are not authorized to update this participant photo.' }, { status: 403 });
    }
    console.error('[ParticipantPhotoUpload] Upload failed:', message);
    return NextResponse.json({ error: 'Could not upload the participant photo. Please retry.' }, { status: 500 });
  }
}
