import { NextRequest, NextResponse } from 'next/server';
import { AuthService } from '@/services/authService';
import { DemoFestivalService } from '@/services/demoFestivalService';
import { resolveRequestOrigin } from '@/lib/requestOrigin';
import { buildAiAgentDemoReplyTemplates, buildDemoShowcaseLinks } from '@/lib/demoConfig';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function extractBearerToken(req: NextRequest): string {
  const authHeader = req.headers.get('authorization') || '';
  return authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
}

export async function GET(req: NextRequest) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized: Missing authentication token.' }, { status: 401 });
    }
    await AuthService.assertSuperAdmin(token);

    const status = await DemoFestivalService.getDemoStatus();
    const origin = resolveRequestOrigin(req);
    return NextResponse.json({
      ...status,
      links: buildDemoShowcaseLinks(origin),
      aiTemplates: buildAiAgentDemoReplyTemplates(origin),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to inspect demo sandbox.';
    const status = message.toLowerCase().includes('unauthorized') ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(req: NextRequest) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized: Missing authentication token.' }, { status: 401 });
    }
    const superAdmin = await AuthService.assertSuperAdmin(token);
    const summary = await DemoFestivalService.provisionOrResetDemoFestival({
      uid: superAdmin.uid,
      email: superAdmin.email,
    });
    const origin = resolveRequestOrigin(req);

    return NextResponse.json({
      ...summary,
      links: buildDemoShowcaseLinks(origin),
      aiTemplates: buildAiAgentDemoReplyTemplates(origin),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to provision demo sandbox.';
    const status = message.toLowerCase().includes('unauthorized') ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
