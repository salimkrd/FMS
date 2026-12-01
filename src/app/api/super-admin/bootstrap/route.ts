import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb, syncWorkloadIdentityToken } from '@/lib/firebase/admin';
import { AuthService } from '@/services/authService';

export async function GET() {
  try {
    await syncWorkloadIdentityToken().catch(() => {});
    const db = getAdminDb();
    if (!db) {
      return NextResponse.json({ error: 'Database unavailable.' }, { status: 503 });
    }

    const existing = await db.collection('users').where('role', '==', 'SUPER_ADMIN').limit(1).get();
    const lockDoc = await db.collection('settings').doc('superAdminLock').get();
    const initialized = !existing.empty || (lockDoc.exists && lockDoc.data()?.status === 'COMMITTED');

    const isProduction = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
    const isEmulator = !isProduction && Boolean(
      process.env.FIRESTORE_EMULATOR_HOST ||
      process.env.FIREBASE_AUTH_EMULATOR_HOST ||
      process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === 'true'
    );
    const requiresSecret = !isEmulator || Boolean(process.env.SUPER_ADMIN_BOOTSTRAP_SECRET?.trim());

    return NextResponse.json({ initialized, requiresSecret });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Could not check Super Admin setup status.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await syncWorkloadIdentityToken().catch(() => {});
    const body = await req.json().catch(() => ({}));
    const result = await AuthService.bootstrapSuperAdmin({
      email: String(body?.email || ''),
      password: String(body?.password || ''),
      displayName: String(body?.displayName || 'Platform Super Admin'),
      bootstrapSecret: typeof body?.bootstrapSecret === 'string' ? body.bootstrapSecret : undefined,
    });
    return NextResponse.json({ success: true, ...result }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Super Admin setup failed.';
    const lower = message.toLowerCase();
    const status = lower.includes('unauthorized') || lower.includes('security lock')
      ? 403
      : lower.includes('conflict')
        ? 409
        : lower.includes('unavailable') || lower.includes('configuration')
          ? 503
          : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
