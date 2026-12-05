import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb } from '@/lib/firebase/admin';
import { resolveFestivalScope } from '@/lib/firebase/festivalScope';
import { AuthService } from '@/services/authService';
import { FestivalService } from '@/services/festivalService';
import { ScopedBackupService, type ScopedFestivalBackupPackage } from '@/services/scopedBackupService';

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!idToken) {
      return NextResponse.json({ error: 'Unauthorized: Missing Super Admin token.' }, { status: 401 });
    }

    const superAdmin = await AuthService.assertSuperAdmin(idToken);
    const body = await req.json().catch(() => ({}));
    const festivalId = typeof body?.festivalId === 'string' ? body.festivalId.trim() : '';
    const confirmFestivalId = typeof body?.confirmFestivalId === 'string' ? body.confirmFestivalId.trim() : '';
    const backup = body?.backup as ScopedFestivalBackupPackage | undefined;

    if (!festivalId) {
      return NextResponse.json({ error: 'Target festivalId is required.' }, { status: 400 });
    }

    const festival = await FestivalService.getFestivalById(festivalId);
    if (!festival) {
      return NextResponse.json({ error: `Festival "${festivalId}" not found.` }, { status: 404 });
    }

    const scope = resolveFestivalScope(festival);
    const result = await ScopedBackupService.restoreFestivalBackup({
      scope,
      backup: backup as ScopedFestivalBackupPackage,
      confirmFestivalId,
      restoredBy: superAdmin.uid,
    });

    const db = getAdminDb();
    if (db) {
      await db.collection('auditLogs').doc().set({
        action: 'RESTORE_FESTIVAL_BACKUP',
        actorId: superAdmin.uid,
        actorEmail: superAdmin.email,
        actorRole: superAdmin.role,
        targetCollection: 'festivals',
        targetDocId: festivalId,
        details: {
          festivalSlug: festival.slug,
          restoredCounts: result.restoredCounts,
        },
        timestamp: new Date().toISOString(),
      });
    }

    return NextResponse.json(result, { status: 200 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to restore festival backup.';
    const lower = message.toLowerCase();
    const status = lower.includes('unauthorized') || lower.includes('security') ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
