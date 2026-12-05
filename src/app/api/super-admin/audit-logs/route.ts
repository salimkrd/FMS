import { NextRequest, NextResponse } from 'next/server';
import { FestivalService } from '@/services/festivalService';

export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!idToken) {
      return NextResponse.json({ error: 'Unauthorized: Missing Super Admin token.' }, { status: 401 });
    }

    const limitParam = Number(req.nextUrl.searchParams.get('limit') || '60');
    const logs = await FestivalService.listAuditLogs(
      idToken,
      Number.isFinite(limitParam) ? limitParam : 60
    );
    return NextResponse.json({ logs }, { status: 200 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to load audit logs.';
    const status = message.toLowerCase().includes('unauthorized') ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
