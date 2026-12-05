import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb, syncWorkloadIdentityToken } from '@/lib/firebase/admin';
import { getAdminFestivalDoc, resolveApiFestivalScope } from '@/lib/firebase/festivalApiScope';
import { loadParticipantPhotoForExport } from '@/services/participantPhotoExportService';

/** Public same-origin copy of the authoritative festival logo for clean canvas exports.
 * It accepts no user supplied URL, and reuses SSRF-hardened pinned HTTPS fetching.
 */
export async function GET(req: NextRequest) {
  try {
    await syncWorkloadIdentityToken();
    const scope = resolveApiFestivalScope(req);
    const db = getAdminDb();
    if (!db) throw new Error('Database unavailable');
    const snapshot = await getAdminFestivalDoc(db, scope, 'settings', 'publicTheme').get();
    const logoUrl = snapshot.data()?.logoUrl;
    if (!logoUrl || typeof logoUrl !== 'string') {
      return NextResponse.json({ error: 'Festival logo not configured.' }, { status: 404 });
    }
    const logo = await loadParticipantPhotoForExport(logoUrl);
    return new NextResponse(new Uint8Array(logo.bytes), {
      headers: { 'Content-Type': logo.contentType, 'Content-Disposition': 'inline',
        'Cache-Control': 'public, max-age=30', Vary: 'x-festival-id', 'X-Content-Type-Options': 'nosniff' }
    });
  } catch {
    return NextResponse.json({ error: 'Festival logo is unavailable for export.' }, { status: 503 });
  }
}
