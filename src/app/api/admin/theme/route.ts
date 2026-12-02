import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { AuthService } from '@/services/authService';
import { ThemeService } from '@/services/themeService';
import { resolveApiFestivalScope } from '@/lib/firebase/festivalApiScope';
import { validatePublicThemePatch } from '@/domain/platformConfig';
import type { PublicThemeSettings } from '@/types/fest';

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized: Missing or malformed Bearer token.' }, { status: 401 });
    }
    const idToken = authHeader.slice(7);

    const adminUser = await AuthService.assertAdmin(idToken);
    const scope = resolveApiFestivalScope(req, adminUser);

    const body = (await req.json().catch(() => null)) as Partial<PublicThemeSettings> | null;
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }

    // Visual Elementor page sections/widgets are strictly restricted to Super Admin.
    const { logoUrl: rawLogoUrl, ...restBody } = body;
    const sanitizedBody: Partial<PublicThemeSettings> =
      adminUser.role === 'SUPER_ADMIN'
        ? restBody
        : { ...restBody, builderSections: undefined };

    const validatedPatch = validatePublicThemePatch(sanitizedBody);

    if (rawLogoUrl !== undefined) {
      const cleanLogo = String(rawLogoUrl || '').trim();
      if (cleanLogo) {
        let parsed: URL;
        try {
          parsed = new URL(cleanLogo);
        } catch {
          return NextResponse.json({ error: 'Invalid logo URL.' }, { status: 400 });
        }
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
          return NextResponse.json({ error: 'Logo URL must use HTTP or HTTPS.' }, { status: 400 });
        }
      }
      validatedPatch.logoUrl = cleanLogo;
    }

    await ThemeService.updateTheme(validatedPatch, idToken, scope);
    try {
      revalidatePath('/');
      revalidatePath('/public');
      revalidatePath('/public', 'layout');
      revalidatePath('/gallery', 'layout');
      if (scope.slug) {
        revalidatePath(`/${scope.slug}`);
        revalidatePath(`/${scope.slug}`, 'layout');
      }
    } catch {
      // Ignore outside Next.js App Router runtime (e.g. direct route invocation in tests)
    }
    return NextResponse.json({ success: true, patch: validatedPatch });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to save theme settings.';
    const status = message.startsWith('Unauthorized')
      ? 403
      : message.includes('token')
        ? 401
        : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
