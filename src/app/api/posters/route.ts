import { NextRequest, NextResponse } from 'next/server';
import { syncWorkloadIdentityToken } from '@/lib/firebase/admin';
import { resolveApiFestivalScope } from '@/lib/firebase/festivalApiScope';
import { AuthService } from '@/services/authService';
import { PosterService } from '@/services/posterService';
import { adminToken, posterError, privateHeaders, publicPosterHeaders } from './_helpers';

export async function GET(request: NextRequest) {
  try {
    await syncWorkloadIdentityToken();
    if (request.nextUrl.searchParams.get('view') === 'admin') {
      const token = adminToken(request);
      const admin = await AuthService.assertAdmin(token);
      const scope = resolveApiFestivalScope(request, admin);
      const posters = await PosterService.listAdmin(token, scope);
      return NextResponse.json({ posters }, { headers: privateHeaders });
    }
    const scope = resolveApiFestivalScope(request);
    const posters = await PosterService.listReleased(scope);
    return NextResponse.json({ posters }, { headers: publicPosterHeaders });
  } catch (error) { return posterError(error); }
}
