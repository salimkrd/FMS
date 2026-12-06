import { NextRequest, NextResponse } from 'next/server';
import { resolveFestivalScope } from '@/lib/firebase/festivalScope';
import { FestivalCloneService, type CloneFestivalSelection } from '@/services/festivalCloneService';
import { FestivalService } from '@/services/festivalService';
import {
  RouteHttpError,
  mapSuperAdminRouteError,
  requireSuperAdminFestivalContext,
} from '../_helpers';

export const runtime = 'nodejs';

/**
 * POST: Previews or commits selective cloning of Categories, Teams, Competitions,
 * and Participants from a source festival into the target festival.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { superAdmin, scope: targetScope } = await requireSuperAdminFestivalContext(req, id);

    const body = await req.json().catch(() => ({}));
    const sourceFestivalId = typeof body?.sourceFestivalId === 'string' ? body.sourceFestivalId.trim() : '';
    if (!sourceFestivalId) {
      throw new RouteHttpError(400, 'Validation Error: sourceFestivalId is required.');
    }

    const sourceFestival = await FestivalService.getFestivalById(sourceFestivalId);
    if (!sourceFestival) {
      throw new RouteHttpError(404, `Source festival "${sourceFestivalId}" not found.`);
    }

    const selection: CloneFestivalSelection = {
      categories: Boolean(body?.selection?.categories),
      teams: Boolean(body?.selection?.teams),
      competitions: Boolean(body?.selection?.competitions),
      participants: Boolean(body?.selection?.participants),
    };

    const mode = body?.mode === 'commit' ? 'commit' : 'preview';
    const sourceScope = resolveFestivalScope(sourceFestival);

    if (mode === 'commit') {
      const result = await FestivalCloneService.commitClone({
        sourceScope,
        targetScope,
        selection,
        actor: { uid: superAdmin.uid, email: superAdmin.email },
      });
      return NextResponse.json(result, { status: 200 });
    }

    const preview = await FestivalCloneService.previewClone({
      sourceScope,
      targetScope,
      selection,
    });
    return NextResponse.json(preview, { status: 200 });
  } catch (err) {
    return mapSuperAdminRouteError(err, 'Failed to clone festival setup.');
  }
}
