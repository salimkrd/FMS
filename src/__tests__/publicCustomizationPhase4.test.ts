/**
 * Phase 4 Verification Suite: Public Theme Customization, Section Toggles, Multi-Language (en/ml/ar RTL) & /api/admin/theme.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { NextRequest } from 'next/server';
import { initializeApp, deleteApp, type FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { getAdminAuth, getAdminDb } from '@/lib/firebase/admin';
import { FestivalService } from '@/services/festivalService';
import { ThemeService } from '@/services/themeService';
import { AuthService } from '@/services/authService';
import { POST as saveThemeRoute } from '@/app/api/admin/theme/route';
import { validatePublicThemePatch } from '@/domain/platformConfig';
import {
  EDITORIAL_2026_THEME_PATCH,
  PUBLIC_I18N,
  buildThemeCssVariables,
  getLocaleDirection,
  isPublicSectionVisible,
  normalizePublicSections,
  resolveInitialFestivalLocale,
  resolveLocalizedTheme,
} from '@/domain/publicI18n';
import type { PublicThemeSettings } from '@/types/fest';

const baseTheme: PublicThemeSettings = {
  festivalName: 'Kalotsavam 2026',
  institutionName: 'Crescent Arts Academy',
  tagline: 'Annual Arts Festival',
  year: '2026',
  primaryColor: '#1E3A8A',
  secondaryColor: '#2563EB',
  accentColor: '#F59E0B',
  headingFont: 'Montserrat',
  bodyFont: 'Montserrat',
  fontFamily: 'Montserrat',
  backgroundStyle: 'clean-white',
  cardStyle: 'elevated',
  heroBannerText: 'Celebrating talent across every stage.',
  showHouseChampionshipLeaderboard: true,
  defaultLocale: 'en',
  enabledLocales: ['en', 'ml', 'ar'],
  localizedContent: {
    ml: {
      festivalName: 'കലോത്സവം 2026',
      tagline: 'വാർഷിക കലാ-സാഹിത്യ മേള',
    },
    ar: {
      festivalName: 'مهرجان الفنون ٢٠٢٦',
      institutionName: 'أكاديمية الهلال للفنون',
    },
  },
  publicSections: {
    hero: true,
    championship: true,
    results: true,
    schedule: false,
    topScorers: true,
    posters: false,
    gallery: true,
    directory: true,
  },
};

describe('Phase 4: Public Theme Customization, Localization & Sections (Unit)', () => {
  it('computes RTL direction for Arabic and resolves localized theme fallbacks', () => {
    expect(getLocaleDirection('en')).toBe('ltr');
    expect(getLocaleDirection('ml')).toBe('ltr');
    expect(getLocaleDirection('ar')).toBe('rtl');

    const mlTheme = resolveLocalizedTheme(baseTheme, 'ml');
    expect(mlTheme.festivalName).toBe('കലോത്സവം 2026');
    expect(mlTheme.tagline).toBe('വാർഷിക കലാ-സാഹിത്യ മേള');
    expect(mlTheme.institutionName).toBe('Crescent Arts Academy');

    const arTheme = resolveLocalizedTheme(baseTheme, 'ar');
    expect(arTheme.festivalName).toBe('مهرجان الفنون ٢٠٢٦');
    expect(arTheme.institutionName).toBe('أكاديمية الهلال للفنون');
    expect(arTheme.heroBannerText).toBe('Celebrating talent across every stage.');

    expect(PUBLIC_I18N.en.customizeTheme).toBe('Customize Theme');
    expect(PUBLIC_I18N.ml.customizeTheme).toBeTruthy();
    expect(PUBLIC_I18N.ar.customizeTheme).toBeTruthy();
  });

  it('resolves initial locale respecting enabledLocales and resolves section visibility flags', () => {
    const restrictedTheme: PublicThemeSettings = {
      ...baseTheme,
      defaultLocale: 'ml',
      enabledLocales: ['ml', 'ar'],
    };

    expect(resolveInitialFestivalLocale(restrictedTheme, 'en')).toBe('ml');
    expect(resolveInitialFestivalLocale(restrictedTheme, 'ar')).toBe('ar');
    expect(resolveInitialFestivalLocale(restrictedTheme, null)).toBe('ml');

    expect(isPublicSectionVisible(baseTheme, 'hero')).toBe(true);
    expect(isPublicSectionVisible(baseTheme, 'schedule')).toBe(false);
    expect(isPublicSectionVisible(baseTheme, 'posters')).toBe(false);
    expect(normalizePublicSections({ ...baseTheme, showHouseChampionshipLeaderboard: false }).championship).toBe(false);
  });

  it('builds dynamic CSS custom properties and validates theme patches cleanly', () => {
    const vars = buildThemeCssVariables({ ...baseTheme, primaryColor: '#0f172a', accentColor: '#abc' });
    expect(vars['--fest-primary']).toBe('#0f172a');
    expect(vars['--fest-primary-rgb']).toBe('15, 23, 42');
    expect(vars['--fest-accent-rgb']).toBe('170, 187, 204');

    const validated = validatePublicThemePatch({
      primaryColor: '#064E3B',
      secondaryColor: '#059669',
      accentColor: '#FBBF24',
      surfaceColor: '#0F172A',
      containerMode: 'boxed',
      heroLayout: 'centered',
      containerRadius: 'pill',
      containerBorderStyle: 'subtle',
      showHeroBadge: false,
      showHeroStats: true,
      defaultLocale: 'ar',
      enabledLocales: ['ar', 'en'],
      publicSections: { schedule: false, championship: true },
    });
    expect(validated.primaryColor).toBe('#064E3B');
    expect(validated.containerMode).toBe('boxed');
    expect(validated.heroLayout).toBe('centered');
    expect(validated.containerRadius).toBe('pill');
    expect(validated.containerBorderStyle).toBe('subtle');
    expect(validated.showHeroBadge).toBe(false);
    expect(validated.publicSections?.schedule).toBe(false);
    expect(validated.showHouseChampionshipLeaderboard).toBe(true);

    expect(() => validatePublicThemePatch({ primaryColor: 'red' })).toThrow();
    expect(() => validatePublicThemePatch({ enabledLocales: [] })).toThrow();
    expect(() => validatePublicThemePatch({ containerMode: 'invalid' as 'boxed' })).toThrow();
  });

  it('keeps Fest Admin navigation isolated from Super Admin and gates Theme Builder by toggle', () => {
    const adminLayoutSrc = readFileSync(
      join(process.cwd(), 'src/components/layout/AdminLayout.tsx'),
      'utf8'
    );
    const navGroupsSection = adminLayoutSrc.slice(
      adminLayoutSrc.indexOf('const navGroups'),
      adminLayoutSrc.indexOf('useEffect(')
    );
    expect(navGroupsSection).not.toContain('/super-admin');
    expect(adminLayoutSrc).toContain("userRole === 'SUPER_ADMIN'");
    expect(adminLayoutSrc).toContain('Return to Super Admin');
    expect(adminLayoutSrc).toContain('themeBuilderEnabled');
    expect(adminLayoutSrc).toContain('`${adminBase}/theme-builder`');
  });
});

describe('Phase 4: /api/admin/theme Persistence & Cross-Festival Enforcement (Emulator)', () => {
  const ts = Date.now();
  const slugA = `p4-alpha-${ts}`;
  const slugB = `p4-beta-${ts}`;
  const superEmail = `super.phase4.${ts}@platform.test`;
  const adminAEmail = `admina.phase4.${ts}@platform.test`;
  const adminBEmail = `adminb.phase4.${ts}@platform.test`;
  const tmAEmail = `tma.phase4.${ts}@platform.test`;
  const pass = 'Phase4Password123!';

  let app: FirebaseApp;
  let superUid = '';
  let festAId = '';
  let festBId = '';
  let adminAUid = '';
  let adminBUid = '';
  let tmAUid = '';
  let superToken = '';
  let adminAToken = '';
  let adminBToken = '';
  let tmAToken = '';

  beforeAll(async () => {
    const auth = getAdminAuth()!;
    const db = getAdminDb()!;

    const superUser = await auth.createUser({ email: superEmail, password: pass, displayName: 'Phase 4 Super' });
    superUid = superUser.uid;
    await db.collection('users').doc(superUid).set({
      id: superUid,
      email: superEmail,
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
      disabled: false,
      createdAt: new Date().toISOString(),
    });
    await auth.setCustomUserClaims(superUid, { role: 'SUPER_ADMIN' });

    app = initializeApp(
      { apiKey: 'demo-api-key', projectId: 'demo-sahithyolsav-2025' },
      `phase4-theme-${ts}`
    );
    const clientAuth = getAuth(app);
    connectAuthEmulator(clientAuth, 'http://127.0.0.1:9099', { disableWarnings: true });

    const superCred = await signInWithEmailAndPassword(clientAuth, superEmail, pass);
    superToken = await superCred.user.getIdToken();
    await signOut(clientAuth);

    const festA = await FestivalService.createFestival(superToken, {
      name: 'Phase 4 Alpha Fest',
      slug: slugA,
      year: '2026',
      institutionName: 'Alpha Campus',
      adminAccount: {
        email: adminAEmail,
        password: pass,
        displayName: 'Alpha Admin',
      },
    });
    festAId = festA.festival.id;
    adminAUid = festA.admin?.uid || '';

    const festB = await FestivalService.createFestival(superToken, {
      name: 'Phase 4 Beta Fest',
      slug: slugB,
      year: '2026',
      institutionName: 'Beta Campus',
      adminAccount: {
        email: adminBEmail,
        password: pass,
        displayName: 'Beta Admin',
      },
    });
    festBId = festB.festival.id;
    adminBUid = festB.admin?.uid || '';

    const aCred = await signInWithEmailAndPassword(clientAuth, adminAEmail, pass);
    adminAToken = await aCred.user.getIdToken();
    await signOut(clientAuth);

    const bCred = await signInWithEmailAndPassword(clientAuth, adminBEmail, pass);
    adminBToken = await bCred.user.getIdToken();
    await signOut(clientAuth);

    const scopeA = { festivalId: festAId, slug: slugA, isLegacyRoot: false };
    await db.collection(`festivals/${festAId}/teams`).doc('team-a').set({
      id: 'team-a',
      name: 'Alpha Team',
      code: 'ALP',
      color: '#2563EB',
    });
    const tm = await AuthService.provisionTeamManager(adminAToken, {
      email: tmAEmail,
      password: pass,
      displayName: 'Team A Manager',
      teamId: 'team-a',
      scope: scopeA,
    });
    tmAUid = tm.uid;

    const tmCred = await signInWithEmailAndPassword(clientAuth, tmAEmail, pass);
    tmAToken = await tmCred.user.getIdToken();
    await signOut(clientAuth);
  });

  afterAll(async () => {
    const auth = getAdminAuth();
    const db = getAdminDb();
    if (db) {
      for (const fid of [festAId, festBId]) {
        if (!fid) continue;
        for (const sub of ['settings', 'teams', 'scoringProfiles']) {
          const snap = await db.collection(`festivals/${fid}/${sub}`).get().catch(() => null);
          if (snap) await Promise.all(snap.docs.map(d => d.ref.delete().catch(() => {})));
        }
        await db.collection('festivals').doc(fid).delete().catch(() => {});
      }
      await db.collection('festivalSlugs').doc(slugA).delete().catch(() => {});
      await db.collection('festivalSlugs').doc(slugB).delete().catch(() => {});
      for (const uid of [superUid, adminAUid, adminBUid, tmAUid]) {
        if (uid) await db.collection('users').doc(uid).delete().catch(() => {});
      }
    }
    if (auth) {
      for (const uid of [superUid, adminAUid, adminBUid, tmAUid]) {
        if (uid) await auth.deleteUser(uid).catch(() => {});
      }
    }
    if (app) await deleteApp(app).catch(() => {});
  });

  it('rejects non-admins and cross-festival admins, while allowing scoped admin and super admin theme updates', async () => {
    const tmReq = new NextRequest('http://localhost:3000/api/admin/theme', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tmAToken}`,
        'x-festival-id': festAId,
      },
      body: JSON.stringify({ primaryColor: '#111111' }),
    });
    const tmRes = await saveThemeRoute(tmReq);
    expect(tmRes.status).toBe(403);

    const crossReq = new NextRequest('http://localhost:3000/api/admin/theme', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminBToken}`,
        'x-festival-id': festAId,
      },
      body: JSON.stringify({ primaryColor: '#111111' }),
    });
    const crossRes = await saveThemeRoute(crossReq);
    expect(crossRes.status).toBe(403);

    const adminAReq = new NextRequest('http://localhost:3000/api/admin/theme', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminAToken}`,
        'x-festival-id': festAId,
      },
      body: JSON.stringify({
        primaryColor: '#064E3B',
        secondaryColor: '#059669',
        accentColor: '#FBBF24',
        defaultLocale: 'ml',
        enabledLocales: ['ml', 'ar', 'en'],
        publicSections: { schedule: false, topScorers: true, championship: true },
        localizedContent: {
          ml: { festivalName: 'ആൽഫ കലോത്സവം' },
          ar: { festivalName: 'مهرجان ألفا' },
        },
      }),
    });
    const adminARes = await saveThemeRoute(adminAReq);
    expect(adminARes.status).toBe(200);

    const savedA = await ThemeService.getPublishedTheme({ festivalId: festAId, slug: slugA, isLegacyRoot: false });
    const savedB = await ThemeService.getPublishedTheme({ festivalId: festBId, slug: slugB, isLegacyRoot: false });
    expect(savedA?.primaryColor).toBe('#064E3B');
    expect(savedA?.defaultLocale).toBe('ml');
    expect(savedA?.publicSections?.schedule).toBe(false);
    expect(savedA?.localizedContent?.ar?.festivalName).toBe('مهرجان ألفا');
    expect(savedB?.primaryColor).toBe(EDITORIAL_2026_THEME_PATCH.primaryColor);

    const superReq = new NextRequest('http://localhost:3000/api/admin/theme', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superToken}`,
        'x-festival-id': festAId,
      },
      body: JSON.stringify({ backgroundStyle: 'festive-aurora' }),
    });
    const superRes = await saveThemeRoute(superReq);
    expect(superRes.status).toBe(200);
    const savedAAfterSuper = await ThemeService.getPublishedTheme({ festivalId: festAId, slug: slugA, isLegacyRoot: false });
    expect(savedAAfterSuper?.backgroundStyle).toBe('festive-aurora');
  });
});
