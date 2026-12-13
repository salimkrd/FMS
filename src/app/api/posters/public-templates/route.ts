import { NextRequest, NextResponse } from 'next/server';
import { syncWorkloadIdentityToken } from '@/lib/firebase/admin';
import { resolveApiFestivalScope } from '@/lib/firebase/festivalApiScope';
import { PosterService } from '@/services/posterService';
import { posterError, publicPosterHeaders } from '../_helpers';

export const dynamic = 'force-dynamic';

/** Public read-only endpoint. The service returns explicitly released templates only. */
export async function GET(request: NextRequest) {
  try {
    await syncWorkloadIdentityToken();
    const scope = resolveApiFestivalScope(request);
    const templates = await PosterService.listReleasedTemplates(scope);
    return NextResponse.json({ templates }, { headers: publicPosterHeaders });
  } catch (error) {
    return posterError(error);
  }
}
