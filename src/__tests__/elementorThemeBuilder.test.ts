/**
 * Elementor-Style Super-Admin-Only Theme Builder Verification Suite:
 * - Domain schema validation & sanitization (builderSections, animations, safe URLs/colors)
 * - Localization & animation style helpers
 * - Static boundary verification (removed from Admin UI, isolated full-screen Super Admin route)
 * - Emulator E2E RBAC & festival isolation (/api/super-admin/festivals/[id]/theme & /api/admin/theme)
 */

import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { NextRequest } from 'next/server';
import { initializeApp, deleteApp, type FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { getAdminAuth, getAdminDb } from '@/lib/firebase/admin';
import { FestivalService } from '@/services/festivalService';
import { ThemeService } from '@/services/themeService';
import { resolveFestivalScope } from '@/lib/firebase/festivalScope';
import {
  WIDGET_ANIMATION_PRESETS,
  validateThemeBuilderSections,
  validatePublicThemePatch,
} from '@/domain/platformConfig';
import {
  ANIMATION_PRESET_OPTIONS,
  CURATED_COLOR_PRESETS,
  buildThemeCssVariables,
  buildWidgetAnimationStyle,
  deriveSurfaceFromPrimary,
  isPublicPageVisible,
  isPublicSectionVisible,
  resolveParticipantCtaAppearance,
  resolveWidgetLocalizedText,
} from '@/domain/publicI18n';
import { resolveActiveSocialLinks } from '@/components/layout/SocialMediaIcons';
import { FESTIVAL_NAME_FONTS, resolveGoogleFontFamily } from '@/domain/festivalFonts';
import {
  GET as getSuperAdminFestivalTheme,
  POST as postSuperAdminFestivalTheme,
} from '@/app/api/super-admin/festivals/[id]/theme/route';
import { PATCH as patchSuperAdminFestival } from '@/app/api/super-admin/festivals/[id]/route';
import {
  GET as getAdminTheme,
  POST as postAdminTheme,
} from '@/app/api/admin/theme/route';
import type { ThemeBuilderSection } from '@/types/fest';

const SAMPLE_SECTIONS: ThemeBuilderSection[] = [
  {
    id: 'sec-hero-art',
    title: 'Stage Art & Welcome',
    placement: 'hero-right',
    columns: 2,
    visible: true,
    backgroundColor: '#1B090B',
    borderRadius: 'xl',
    padding: 'md',
    gap: 'md',
    widgets: [
      {
        id: 'w-img-lamp',
        type: 'image',
        visible: true,
        align: 'center',
        imageUrl: 'https://firebasestorage.googleapis.com/v0/b/demo/o/lamp.png',
        imageAlt: 'Festival Lamp',
        imageWidthPct: 80,
        imageMaxHeightPx: 320,
        objectFit: 'contain',
        borderRadius: 'xl',
        dropShadow: true,
        animation: {
          preset: 'float-slow',
          durationMs: 3200,
          delayMs: 150,
          iteration: 'infinite',
        },
      },
      {
        id: 'w-extra-text',
        type: 'text',
        visible: true,
        align: 'left',
        text: 'Celebrating young artists on 6 live stages.',
        localizedText: {
          en: 'Celebrating young artists on 6 live stages.',
          ml: '6 വേദികളിലായി യുവപ്രതിഭകളുടെ കലാമേള.',
          ar: 'مهرجان المبدعين الشباب على 6 منصات.',
        },
        fontSize: 'lg',
        fontWeight: '600',
        textColor: '#FDE68A',
        padding: 'sm',
        animation: {
          preset: 'slide-up',
          durationMs: 900,
          delayMs: 250,
          iteration: 'once',
        },
      },
    ],
  },
];

describe('Elementor Theme Builder Domain & UI Boundaries', () => {
  it('validates and clamps builderSections, widgets, and CSS animation configs', () => {
    const validated = validateThemeBuilderSections([
      {
        ...SAMPLE_SECTIONS[0],
        widgets: [
          {
            ...SAMPLE_SECTIONS[0].widgets[0],
            imageWidthPct: 500, // clamped to 100
            animation: { preset: 'float-slow', durationMs: 99999, delayMs: -50, iteration: 'infinite' },
          },
          SAMPLE_SECTIONS[0].widgets[1],
        ],
      },
    ]);

    expect(validated).toHaveLength(1);
    expect(validated[0].widgets[0].imageWidthPct).toBe(100);
    expect(validated[0].widgets[0].animation?.durationMs).toBe(8000);
    expect(validated[0].widgets[0].animation?.delayMs).toBe(0);
    expect(validated[0].widgets[1].localizedText?.ml).toContain('കലാമേള');
  });

  it('rejects unsafe javascript: URLs, invalid hex colors, and oversized section/widget counts', () => {
    expect(() =>
      validateThemeBuilderSections([
        {
          id: 'bad-url',
          title: 'Bad URL',
          placement: 'after-hero',
          columns: 1,
          visible: true,
          widgets: [
            { id: 'w1', type: 'image', visible: true, align: 'center', imageUrl: 'javascript:alert(1)' },
          ],
        },
      ])
    ).toThrow(/unsafe/i);

    expect(() =>
      validateThemeBuilderSections([
        {
          id: 'bad-color',
          title: 'Bad Color',
          placement: 'after-hero',
          columns: 1,
          visible: true,
          backgroundColor: 'red',
          widgets: [],
        },
      ])
    ).toThrow(/hex color/i);

    const tooManyWidgets = Array.from({ length: 31 }, (_, i) => ({
      id: `w-${i}`,
      type: 'text' as const,
      visible: true,
      align: 'left' as const,
      text: `Item ${i}`,
    }));
    expect(() =>
      validateThemeBuilderSections([
        {
          id: 'overflow',
          title: 'Overflow',
          placement: 'after-hero',
          columns: 1,
          visible: true,
          widgets: tooManyWidgets,
        },
      ])
    ).toThrow(/30 widgets/i);
  });

  it('computes widget animation CSS properties and resolves localized widget text', () => {
    expect(buildWidgetAnimationStyle()).toEqual({});
    expect(buildWidgetAnimationStyle({ preset: 'none', durationMs: 1000, delayMs: 0, iteration: 'once' })).toEqual({});

    const floatStyle = buildWidgetAnimationStyle({
      preset: 'float-slow',
      durationMs: 3000,
      delayMs: 200,
      iteration: 'infinite',
    });
    expect(floatStyle.animationName).toBe('fbFloatSlow');
    expect(floatStyle.animationDuration).toBe('3000ms');
    expect(floatStyle.animationDelay).toBe('200ms');
    expect(floatStyle.animationIterationCount).toBe('infinite');

    const spinStyle = buildWidgetAnimationStyle({
      preset: 'spin-360',
      durationMs: 5000,
      delayMs: 0,
      iteration: 'infinite',
    });
    expect(spinStyle.animationName).toBe('fbSpin360');
    expect(spinStyle.animationTimingFunction).toBe('linear');
    expect(spinStyle.animationIterationCount).toBe('infinite');

    expect(WIDGET_ANIMATION_PRESETS.length).toBeGreaterThanOrEqual(25);
    expect(ANIMATION_PRESET_OPTIONS.length).toBe(WIDGET_ANIMATION_PRESETS.length);
    const publicCss = fs.readFileSync(path.join(process.cwd(), 'src/app/public/public.css'), 'utf8');
    for (const preset of WIDGET_ANIMATION_PRESETS) {
      const opt = ANIMATION_PRESET_OPTIONS.find(o => o.id === preset);
      expect(opt).toBeDefined();
      if (preset !== 'none') {
        expect(opt?.keyframe).toBeTruthy();
        expect(publicCss).toContain(`@keyframes ${opt?.keyframe}`);
      }
    }

    const localized = resolveWidgetLocalizedText(SAMPLE_SECTIONS[0].widgets[1], 'ml');
    expect(localized).toBe('6 വേദികളിലായി യുവപ്രതിഭകളുടെ കലാമേള.');
    expect(resolveWidgetLocalizedText(SAMPLE_SECTIONS[0].widgets[1], 'en')).toBe(
      'Celebrating young artists on 6 live stages.'
    );
  });

  it('gates Fest Admin Theme Builder via Super Admin toggle and supports Fest Admin routes directly above Media', () => {
    const root = process.cwd();
    const adminLayout = fs.readFileSync(path.join(root, 'src/components/layout/AdminLayout.tsx'), 'utf8');
    const navGroupsSection = adminLayout.slice(adminLayout.indexOf('const navGroups'), adminLayout.indexOf('useEffect('));
    expect(navGroupsSection).not.toContain('/super-admin');
    expect(adminLayout).toContain("userRole === 'SUPER_ADMIN'");
    expect(adminLayout).toContain('Return to Super Admin');
    expect(adminLayout).toContain('themeBuilderEnabled');
    const themeBuilderIdx = adminLayout.indexOf('`${adminBase}/theme-builder`');
    const mediaIdx = adminLayout.indexOf('`${adminBase}/media`');
    expect(themeBuilderIdx).toBeGreaterThan(-1);
    expect(mediaIdx).toBeGreaterThan(themeBuilderIdx);

    const superAdminPage = fs.readFileSync(path.join(root, 'src/app/super-admin/page.tsx'), 'utf8');
    expect(superAdminPage).toContain('themeBuilderEnabled');
    expect(superAdminPage).toContain('Admin Builder:');

    const modalSrc = fs.readFileSync(path.join(root, 'src/components/domain/FestivalSettingsModal.tsx'), 'utf8');
    expect(modalSrc).not.toContain('ThemeCanvasBuilder');

    const studioPage = fs.readFileSync(
      path.join(root, 'src/app/super-admin/festivals/[id]/theme-builder/page.tsx'),
      'utf8'
    );
    expect(studioPage).toContain('ElementorThemeBuilder');
    expect(studioPage).not.toContain('AdminLayout');

    const adminBuilderPage = fs.readFileSync(path.join(root, 'src/app/admin/theme-builder/page.tsx'), 'utf8');
    expect(adminBuilderPage).toContain('ElementorThemeBuilder');
    expect(adminBuilderPage).toContain('mode="fest-admin"');

    const festAdminBuilderPage = fs.readFileSync(
      path.join(root, 'src/app/[festSlug]/admin/theme-builder/page.tsx'),
      'utf8'
    );
    expect(festAdminBuilderPage).toContain('ElementorThemeBuilder');
    expect(festAdminBuilderPage).toContain('mode="fest-admin"');

    const builderSource = fs.readFileSync(path.join(root, 'src/components/domain/ElementorThemeBuilder.tsx'), 'utf8');
    expect(builderSource).toContain('1. Hero');
    expect(builderSource).toContain('2. Content');
    expect(builderSource).toContain('+ Extra');
    expect(builderSource).toContain('Section 1 · Hero');
    expect(builderSource).toContain('Section 2 · Below-Hero Content');
    expect(builderSource).toContain('Add Optional Extra Section');
    expect(builderSource).toContain('Per-Ribbon Color');
    expect(builderSource).toContain('Ribbon 1 (Bottom)');
    expect(builderSource).toContain('Ribbon 2 (Middle)');
    expect(builderSource).toContain('Ribbon 3 (Top)');
    expect(builderSource).toContain('Add Text Container');
    expect(builderSource).toContain('scrollIntoView');
    expect(builderSource).toContain('Hero Fonts &amp; Responsive');
    expect(builderSource).toContain('Section 2 Fonts &amp; Responsive');
    expect(FESTIVAL_NAME_FONTS.length).toBeGreaterThanOrEqual(60);
    expect(resolveGoogleFontFamily('Plus Jakarta Sans')).toContain('Plus Jakarta Sans');
    expect(resolveGoogleFontFamily('Cairo')).toContain('Cairo');

    const ribbonSrc = fs.readFileSync(path.join(root, 'src/components/domain/DynamicHeroRibbon.tsx'), 'utf8');
    expect(ribbonSrc).toContain('HeroRibbonTrackSetting');
    expect(ribbonSrc).toContain('imageUrl');
    expect(ribbonSrc).toContain('backgroundColor');

    const publicLayout = fs.readFileSync(path.join(root, 'src/components/layout/PublicLayout.tsx'), 'utf8');
    expect(publicLayout).not.toContain('setActiveLocale');
    expect(publicLayout).not.toContain('customizeTheme');
    expect(publicLayout).not.toContain('/theme-builder');

    const publicHome = fs.readFileSync(path.join(root, 'src/app/public/page.tsx'), 'utf8');
    expect(publicHome).toContain('isLegacy && !theme.updatedAt');
    expect(publicHome).toContain('showDynamicRibbon');
    expect(publicHome).toContain('showLegacyBrandRibbon');
    expect(publicHome).toContain('buildWidgetAnimationStyle(theme.heroArtworkAnimation)');
    expect(publicHome).toContain('[overflow-wrap:anywhere]');
    expect(publicHome).toContain('data-mob-align');
    expect(publicHome).not.toContain('rgba(19, 8, 11, 0.72)');
    expect(builderSource).not.toContain('rgba(19, 8, 11, 0.72)');

    const publicLayoutFile = fs.readFileSync(path.join(root, 'src/app/public/layout.tsx'), 'utf8');
    expect(publicLayoutFile).toContain('ThemeService.getPublishedTheme');

    const themeApi = fs.readFileSync(
      path.join(root, 'src/app/api/super-admin/festivals/[id]/theme/route.ts'),
      'utf8'
    );
    expect(themeApi).toContain("revalidatePath('/public')");
    expect(themeApi).toContain("revalidatePath('/')");
  });

  it('validates builderSections, location, and /public showcase controls cleanly through validatePublicThemePatch', () => {
    const longCta = '  ' + 'X'.repeat(60) + '  ';
    const patch = validatePublicThemePatch({
      primaryColor: '#86152C',
      location: '  Vavoor, Malappuram  ',
      heroBackdropStyle: 'halftone',
      heroBackgroundImageUrl: 'https://firebasestorage.googleapis.com/v0/b/demo/o/hero.jpg',
      heroTitleImageUrl: '/images/theme.png',
      heroArtworkUrl: '/images/lamp.png',
      heroArtworkAnimation: {
        preset: 'swing-pendulum',
        durationMs: 12000,
        delayMs: -50,
        iteration: 'infinite',
      },
      heroPrimaryCtaLabel: longCta,
      heroSecondaryCtaLabel: '  Standings & Teams  ',
      heroShowHalo: true,
      heroRibbonEnabled: true,
      heroRibbonText: '  INSPIRAATH 25  ',
      heroRibbonTracks: [
        { backgroundColor: '#1E3A8A', textColor: '#FFF8EE', imageUrl: '/images/brand-ribbon-gold.png' },
        { backgroundColor: '#0F172A', imageUrl: 'https://firebasestorage.googleapis.com/v0/b/demo/o/r2.png' },
        { backgroundColor: '#F59E0B', textColor: '#111827' },
      ],
      themeExposition: {
        enabled: true,
        eyebrow: 'The Idea Behind the Theme',
        heading: 'Proactive Paradigms',
        body: 'Editorial story',
        backgroundColor: '#FDBF0F',
        textColor: '#1A080B',
        containerWidth: 'wide',
        textAlign: 'left',
        blocks: [
          {
            id: 'blk-1',
            heading: 'Container Heading',
            body: 'Container wrapped body',
            align: 'left',
            backgroundColor: '#FFFDF7',
            textColor: '#1A080B',
          },
        ],
      },
      responsive: {
        mobile: { heroTitleSizePx: 12, heroBodySizePx: 14, heroTextAlign: 'center', hideHeroArtwork: true },
        tablet: { heroTitleSizePx: 40, section2HeadingSizePx: 28 },
        desktop: { heroTitleSizePx: 60, section2TextAlign: 'left' },
      },
      localizedContent: {
        ml: { location: '  വാവൂർ, മലപ്പുറം  ' },
      },
      builderSections: SAMPLE_SECTIONS,
    });
    expect(patch.themeExposition?.containerWidth).toBe('wide');
    expect(patch.themeExposition?.blocks).toHaveLength(1);
    expect(patch.responsive?.mobile?.heroTitleSizePx).toBe(18);
    expect(patch.responsive?.mobile?.hideHeroArtwork).toBe(true);
    expect(patch.responsive?.tablet?.heroTitleSizePx).toBe(40);
    const vars = buildThemeCssVariables({
      festivalName: 'Test',
      institutionName: 'Inst',
      tagline: 'Tag',
      year: '2026',
      primaryColor: '#86152C',
      secondaryColor: '#BA1912',
      accentColor: '#FDBF0F',
      headingFont: 'Playfair Display',
      bodyFont: 'Outfit',
      fontFamily: 'Outfit',
      backgroundStyle: 'clean-white',
      cardStyle: 'elevated',
      heroBannerText: 'Hero',
      responsive: patch.responsive,
    });
    expect(vars['--fest-heading-font']).toContain('Playfair Display');
    expect(vars['--fest-body-font']).toContain('Outfit');
    expect(vars['--fest-mob-hero-title']).toBe('18px');
    expect(vars['--fest-desk-hero-title']).toBe('60px');
    expect(patch.location).toBe('Vavoor, Malappuram');
    expect(patch.heroBackdropStyle).toBe('halftone');
    expect(patch.heroBackgroundImageUrl).toBe('https://firebasestorage.googleapis.com/v0/b/demo/o/hero.jpg');
    expect(patch.heroArtworkUrl).toBe('/images/lamp.png');
    expect(patch.heroArtworkAnimation).toEqual({
      preset: 'swing-pendulum',
      durationMs: 8000,
      delayMs: 0,
      iteration: 'infinite',
    });
    expect(patch.heroPrimaryCtaLabel).toHaveLength(48);
    expect(patch.heroSecondaryCtaLabel).toBe('Standings & Teams');
    expect(patch.heroShowHalo).toBe(true);
    expect(patch.heroRibbonEnabled).toBe(true);
    expect(patch.heroRibbonText).toBe('INSPIRAATH 25');
    expect(patch.heroRibbonTracks).toHaveLength(3);
    expect(patch.heroRibbonTracks?.[0]).toEqual({
      backgroundColor: '#1E3A8A',
      textColor: '#FFF8EE',
      imageUrl: '/images/brand-ribbon-gold.png',
    });
    expect(patch.heroRibbonTracks?.[1]?.imageUrl).toBe(
      'https://firebasestorage.googleapis.com/v0/b/demo/o/r2.png'
    );
    expect(patch.themeExposition?.heading).toBe('Proactive Paradigms');
    expect(patch.localizedContent?.ml?.location).toBe('വാവൂർ, മലപ്പുറം');
    expect(patch.builderSections).toHaveLength(1);
    expect(patch.builderSections?.[0].widgets).toHaveLength(2);

    expect(() =>
      validatePublicThemePatch({ heroTitleImageUrl: 'javascript:alert(1)' })
    ).toThrow(/invalid or unsafe/i);
    expect(() =>
      validatePublicThemePatch({ heroArtworkUrl: 'javascript:alert(1)' })
    ).toThrow(/invalid or unsafe/i);
    expect(() =>
      validatePublicThemePatch({
        heroRibbonTracks: [{ imageUrl: 'javascript:alert(1)' }],
      })
    ).toThrow(/invalid or unsafe/i);
    expect(() =>
      validatePublicThemePatch({
        heroRibbonTracks: [{ backgroundColor: 'not-a-hex' }],
      })
    ).toThrow(/hex color/i);
  });
});

describe('Elementor Theme Builder RBAC & Multi-Festival Isolation (Emulator)', () => {
  const ts = Date.now();
  const slugA = `eb-alpha-${ts}`;
  const slugB = `eb-beta-${ts}`;
  const superEmail = `super.eb.${ts}@platform.test`;
  const adminAEmail = `admina.eb.${ts}@platform.test`;
  const adminBEmail = `adminb.eb.${ts}@platform.test`;
  const pass = 'ElementorPass123!';

  let app: FirebaseApp;
  let superUid = '';
  let adminAUid = '';
  let adminBUid = '';
  let festAId = '';
  let festBId = '';
  let superToken = '';
  let adminAToken = '';

  beforeAll(async () => {
    const auth = getAdminAuth()!;
    const db = getAdminDb()!;

    const superUser = await auth.createUser({ email: superEmail, password: pass, displayName: 'Elementor Super' });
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

    app = initializeApp({ apiKey: 'demo-api-key', projectId: 'demo-sahithyolsav-2025' }, `elementor-e2e-${ts}`);
    const clientAuth = getAuth(app);
    connectAuthEmulator(clientAuth, 'http://127.0.0.1:9099', { disableWarnings: true });

    const superCred = await signInWithEmailAndPassword(clientAuth, superEmail, pass);
    superToken = await superCred.user.getIdToken();
    await signOut(clientAuth);

    const festA = await FestivalService.createFestival(superToken, {
      name: 'Elementor Alpha Fest',
      slug: slugA,
      year: '2026',
      scoringPreset: 'sahithyolsav-v1',
      adminAccount: { email: adminAEmail, password: pass, displayName: 'Admin A' },
    });
    festAId = festA.festival.id;
    adminAUid = festA.admin?.uid || '';

    const festB = await FestivalService.createFestival(superToken, {
      name: 'Elementor Beta Fest',
      slug: slugB,
      year: '2026',
      scoringPreset: 'custom-blank',
      adminAccount: { email: adminBEmail, password: pass, displayName: 'Admin B' },
    });
    festBId = festB.festival.id;
    adminBUid = festB.admin?.uid || '';

    const aCred = await signInWithEmailAndPassword(clientAuth, adminAEmail, pass);
    adminAToken = await aCred.user.getIdToken();
    await signOut(clientAuth);
  });

  afterAll(async () => {
    const auth = getAdminAuth();
    const db = getAdminDb();
    if (db) {
      for (const fid of [festAId, festBId]) {
        if (!fid) continue;
        for (const sub of ['settings', 'scoringProfiles', 'auditLogs']) {
          const snap = await db.collection(`festivals/${fid}/${sub}`).get().catch(() => null);
          if (snap) await Promise.all(snap.docs.map(d => d.ref.delete().catch(() => {})));
        }
        await db.collection('festivals').doc(fid).delete().catch(() => {});
      }
      await db.collection('festivalSlugs').doc(slugA).delete().catch(() => {});
      await db.collection('festivalSlugs').doc(slugB).delete().catch(() => {});
      for (const uid of [superUid, adminAUid, adminBUid]) {
        if (uid) await db.collection('users').doc(uid).delete().catch(() => {});
      }
    }
    if (auth) {
      for (const uid of [superUid, adminAUid, adminBUid]) {
        if (uid) await auth.deleteUser(uid).catch(() => {});
      }
    }
    if (app) await deleteApp(app).catch(() => {});
  });

  it('blocks Festival Admin on Super Admin theme-builder API and isolates builderSections per festival', async () => {
    const forbiddenGet = await getSuperAdminFestivalTheme(
      new NextRequest(`http://localhost:3000/api/super-admin/festivals/${festAId}/theme`, {
        headers: { Authorization: `Bearer ${adminAToken}` },
      }),
      { params: Promise.resolve({ id: festAId }) }
    );
    expect(forbiddenGet.status).toBe(403);

    const forbiddenPost = await postSuperAdminFestivalTheme(
      new NextRequest(`http://localhost:3000/api/super-admin/festivals/${festAId}/theme`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminAToken}` },
        body: JSON.stringify({ builderSections: SAMPLE_SECTIONS }),
      }),
      { params: Promise.resolve({ id: festAId }) }
    );
    expect(forbiddenPost.status).toBe(403);

    // Super Admin loads and publishes Elementor sections to Festival A
    const superGet = await getSuperAdminFestivalTheme(
      new NextRequest(`http://localhost:3000/api/super-admin/festivals/${festAId}/theme`, {
        headers: { Authorization: `Bearer ${superToken}` },
      }),
      { params: Promise.resolve({ id: festAId }) }
    );
    expect(superGet.status).toBe(200);

    const superSave = await postSuperAdminFestivalTheme(
      new NextRequest(`http://localhost:3000/api/super-admin/festivals/${festAId}/theme`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superToken}` },
        body: JSON.stringify({ builderSections: SAMPLE_SECTIONS }),
      }),
      { params: Promise.resolve({ id: festAId }) }
    );
    expect(superSave.status).toBe(200);

    const festAObj = (await FestivalService.getFestivalById(festAId))!;
    const festBObj = (await FestivalService.getFestivalById(festBId))!;
    const themeA = await ThemeService.getPublishedTheme(resolveFestivalScope(festAObj));
    const themeB = await ThemeService.getPublishedTheme(resolveFestivalScope(festBObj));

    expect(themeA?.builderSections).toHaveLength(1);
    expect(themeA?.builderSections?.[0].widgets[0].animation?.preset).toBe('float-slow');
    expect(themeB?.builderSections || []).toHaveLength(0);

    // Non-Super-Admin POST /api/admin/theme cannot overwrite or clear builderSections while disabled
    const adminSave = await postAdminTheme(
      new NextRequest('http://localhost:3000/api/admin/theme', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminAToken}`,
          'x-festival-id': festAId,
        },
        body: JSON.stringify({
          tagline: 'Updated by Festival Admin',
          builderSections: [],
        }),
      })
    );
    expect(adminSave.status).toBe(200);
    const saveJson = await adminSave.json();
    expect(saveJson.patch.builderSections).toBeUndefined();

    const themeAAfterAdminSave = await ThemeService.getPublishedTheme(resolveFestivalScope(festAObj));
    expect(themeAAfterAdminSave?.tagline).toBe('Updated by Festival Admin');
    expect(themeAAfterAdminSave?.builderSections).toHaveLength(1);

    // Super Admin turns ON Theme Builder access for Festival A
    const enableRes = await patchSuperAdminFestival(
      new NextRequest(`http://localhost:3000/api/super-admin/festivals/${festAId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superToken}` },
        body: JSON.stringify({ themeBuilderEnabled: true }),
      }),
      { params: Promise.resolve({ id: festAId }) }
    );
    expect(enableRes.status).toBe(200);

    // Fest Admin A sees Super Admin's published builderSections via GET /api/admin/theme
    const adminGetEnabled = await getAdminTheme(
      new NextRequest('http://localhost:3000/api/admin/theme', {
        headers: { Authorization: `Bearer ${adminAToken}`, 'x-festival-id': festAId },
      })
    );
    expect(adminGetEnabled.status).toBe(200);
    const adminGetJson = await adminGetEnabled.json();
    expect(adminGetJson.themeBuilderEnabled).toBe(true);
    expect(adminGetJson.theme?.builderSections).toHaveLength(1);

    // Fest Admin A updates builderSections via POST /api/admin/theme
    const festAdminSections: ThemeBuilderSection[] = [
      ...SAMPLE_SECTIONS,
      {
        id: 'sec-admin-added',
        title: 'Fest Admin Highlight',
        placement: 'after-hero',
        columns: 1,
        visible: true,
        widgets: [
          {
            id: 'w-admin-heading',
            type: 'heading',
            visible: true,
            align: 'center',
            text: 'Added by Festival Admin',
          },
        ],
      },
    ];
    const adminBuilderSave = await postAdminTheme(
      new NextRequest('http://localhost:3000/api/admin/theme', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminAToken}`,
          'x-festival-id': festAId,
        },
        body: JSON.stringify({ builderSections: festAdminSections }),
      })
    );
    expect(adminBuilderSave.status).toBe(200);
    const adminBuilderSaveJson = await adminBuilderSave.json();
    expect(adminBuilderSaveJson.patch.builderSections).toHaveLength(2);

    // Super Admin sees Fest Admin A's edits immediately (2-way sync)
    const superGetSynced = await getSuperAdminFestivalTheme(
      new NextRequest(`http://localhost:3000/api/super-admin/festivals/${festAId}/theme`, {
        headers: { Authorization: `Bearer ${superToken}` },
      }),
      { params: Promise.resolve({ id: festAId }) }
    );
    expect(superGetSynced.status).toBe(200);
    const superGetSyncedJson = await superGetSynced.json();
    expect(superGetSyncedJson.theme?.builderSections).toHaveLength(2);
    expect(superGetSyncedJson.theme?.builderSections?.[1]?.widgets?.[0]?.text).toBe('Added by Festival Admin');

    // Festival B remains unaffected and Fest Admin A cannot access Festival B
    const crossFestAttempt = await getAdminTheme(
      new NextRequest('http://localhost:3000/api/admin/theme', {
        headers: { Authorization: `Bearer ${adminAToken}`, 'x-festival-id': festBId },
      })
    );
    expect(crossFestAttempt.status).toBe(403);
    const themeBAfter = await ThemeService.getPublishedTheme(resolveFestivalScope(festBObj));
    expect(themeBAfter?.builderSections || []).toHaveLength(0);

    // Super Admin turns OFF Theme Builder access again; builderSections becomes protected once more
    const disableRes = await patchSuperAdminFestival(
      new NextRequest(`http://localhost:3000/api/super-admin/festivals/${festAId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superToken}` },
        body: JSON.stringify({ themeBuilderEnabled: false }),
      }),
      { params: Promise.resolve({ id: festAId }) }
    );
    expect(disableRes.status).toBe(200);
    const adminGetDisabled = await getAdminTheme(
      new NextRequest('http://localhost:3000/api/admin/theme', {
        headers: { Authorization: `Bearer ${adminAToken}`, 'x-festival-id': festAId },
      })
    );
    expect((await adminGetDisabled.json()).themeBuilderEnabled).toBe(false);
  });
});

describe('Public Surface & Theme Color Propagation', () => {
  it('derives --fest-surface, --fest-card, --fest-footer, --fest-surface-rgb and contrast tokens', () => {
    const sapphireVars = buildThemeCssVariables({
      primaryColor: '#1E3A8A',
      secondaryColor: '#2563EB',
      accentColor: '#F59E0B',
      surfaceColor: '#0F172A',
    });

    expect(sapphireVars['--fest-surface']).toBe('#0F172A');
    expect(sapphireVars['--fest-surface-rgb']).toBe('15, 23, 42');
    expect(sapphireVars['--fest-card']).toMatch(/^#[0-9a-f]{6}$/i);
    expect(sapphireVars['--fest-card']).not.toBe('#230D0F');
    expect(sapphireVars['--fest-footer']).toMatch(/^#[0-9a-f]{6}$/i);
    expect(sapphireVars['--fest-footer']).not.toBe('#120507');
    expect(sapphireVars['--fest-on-accent']).toBe('#1A080B');
    expect(sapphireVars['--fest-on-primary']).toBe('#FFF8EE');

    const autoSurfaceVars = buildThemeCssVariables({
      primaryColor: '#064E3B',
      secondaryColor: '#059669',
      accentColor: '#FBBF24',
      surfaceColor: '',
    });
    expect(autoSurfaceVars['--fest-surface']).toBe(deriveSurfaceFromPrimary('#064E3B'));
    expect(autoSurfaceVars['--fest-surface']).not.toBe('#1B090B');

    expect(CURATED_COLOR_PRESETS.every(p => /^#[0-9A-Fa-f]{6}$/.test(p.surfaceColor))).toBe(true);
  });

  it('propagates --fest-* CSS variables across public header, footer, directory, gallery, championship & result pages', () => {
    const root = process.cwd();
    const layoutFiles = [
      'src/components/layout/PublicLayout.tsx',
      'src/components/layout/PublicFooter.tsx',
      'src/app/gallery/layout.tsx',
    ];
    for (const rel of layoutFiles) {
      const src = fs.readFileSync(path.join(root, rel), 'utf8');
      if (rel.endsWith('gallery/layout.tsx')) {
        expect(src).toContain('public.css');
      } else {
        expect(src).toContain('--fest-');
        expect(src).not.toMatch(/bg-\[#(?:1B090B|230D0F|120507)\]/);
      }
    }

    const themedSubpages = [
      'src/app/public/directory/page.tsx',
      'src/app/public/championship/page.tsx',
      'src/components/domain/ChampionshipPodium.tsx',
      'src/app/gallery/page.tsx',
      'src/app/public/competition/[id]/page.tsx',
      'src/components/domain/PosterDownloadDialog.tsx',
      'src/app/public/page.tsx',
    ];
    for (const rel of themedSubpages) {
      const src = fs.readFileSync(path.join(root, rel), 'utf8');
      expect(src).toContain('--fest-');
      expect(src).not.toMatch(/bg-\[#(?:1B090B|230D0F|120507|15080C|1C0B10|12060A|4A0A1C|BA1912)\]/);
    }

    const gallerySrc = fs.readFileSync(path.join(root, 'src/app/gallery/page.tsx'), 'utf8');
    expect(gallerySrc).not.toContain('INSPIRATH');
    expect(gallerySrc).not.toContain('Proactive Paradigms');
  });
});

describe('Header & Footer Festival Name PNG or Text+Font Mode', () => {
  it('validates and clamps brandWordmarkUrl, footerBrandWordmarkUrl, and brandWordmarkHeightPx', () => {
    const valid = validatePublicThemePatch({
      brandWordmarkUrl: 'https://cdn.example.com/sahithyolsav-wordmark.png',
      footerBrandWordmarkUrl: '',
      brandWordmarkHeightPx: 96,
    });
    expect(valid.brandWordmarkUrl).toBe('https://cdn.example.com/sahithyolsav-wordmark.png');
    expect(valid.footerBrandWordmarkUrl).toBe('');
    expect(valid.brandWordmarkHeightPx).toBe(64);

    const cleared = validatePublicThemePatch({
      brandWordmarkUrl: '',
      brandWordmarkHeightPx: 12,
    });
    expect(cleared.brandWordmarkUrl).toBe('');
    expect(cleared.brandWordmarkHeightPx).toBe(24);

    expect(() =>
      validatePublicThemePatch({ brandWordmarkUrl: 'javascript:alert(1)' })
    ).toThrow();
  });

  it('supports PNG replacement and Festival Settings text+font fallback in PublicLayout, PublicFooter, and Theme Builder', () => {
    const root = process.cwd();
    const headerSrc = fs.readFileSync(path.join(root, 'src/components/layout/PublicLayout.tsx'), 'utf8');
    const footerSrc = fs.readFileSync(path.join(root, 'src/components/layout/PublicFooter.tsx'), 'utf8');
    const builderSrc = fs.readFileSync(path.join(root, 'src/components/domain/ElementorThemeBuilder.tsx'), 'utf8');
    const settingsSrc = fs.readFileSync(path.join(root, 'src/components/domain/FestivalSettingsModal.tsx'), 'utf8');

    expect(headerSrc).toContain('brandWordmarkUrl');
    expect(headerSrc).toContain('festival-name');
    expect(footerSrc).toContain('footerBrandWordmarkUrl');
    expect(footerSrc).toContain('brandWordmarkUrl');
    expect(footerSrc).toContain('festival-name');
    expect(builderSrc).toContain('brandWordmarkUrl');
    expect(builderSrc).toContain('footerBrandWordmarkUrl');
    expect(builderSrc).toContain('brandWordmarkHeightPx');
    expect(settingsSrc).toContain('brandWordmarkUrl');
  });

  it('supports toggling individual hero ribbons ON and OFF via heroRibbonTracks[].enabled', () => {
    const validated = validatePublicThemePatch({
      heroRibbonEnabled: true,
      heroRibbonTracks: [
        { enabled: true, backgroundColor: '#BA1912' },
        { enabled: false, backgroundColor: '#2A0C0C' },
        { enabled: false },
      ],
    });

    expect(validated.heroRibbonTracks).toHaveLength(3);
    expect(validated.heroRibbonTracks?.[0].enabled).toBe(true);
    expect(validated.heroRibbonTracks?.[1].enabled).toBe(false);
    expect(validated.heroRibbonTracks?.[2].enabled).toBe(false);

    const root = process.cwd();
    const ribbonSrc = fs.readFileSync(path.join(root, 'src/components/domain/DynamicHeroRibbon.tsx'), 'utf8');
    const publicSrc = fs.readFileSync(path.join(root, 'src/app/public/page.tsx'), 'utf8');
    const builderSrc = fs.readFileSync(path.join(root, 'src/components/domain/ElementorThemeBuilder.tsx'), 'utf8');

    expect(ribbonSrc).toContain('override?.enabled !== false');
    expect(publicSrc).toContain('hasDisabledRibbonTrack');
    expect(builderSrc).toContain("updateRibbonTrack(strip.idx, { enabled: e.target.checked })");
  });

  it('validates and clamps global and per-ribbon scalePercent (50-220%)', () => {
    const scaled = validatePublicThemePatch({
      heroRibbonScalePercent: 300,
      heroRibbonTracks: [
        { enabled: true, scalePercent: 20 },
        { enabled: true, scalePercent: 145 },
      ],
    });

    expect(scaled.heroRibbonScalePercent).toBe(220);
    expect(scaled.heroRibbonTracks?.[0].scalePercent).toBe(50);
    expect(scaled.heroRibbonTracks?.[1].scalePercent).toBe(145);

    const root = process.cwd();
    const ribbonSrc = fs.readFileSync(path.join(root, 'src/components/domain/DynamicHeroRibbon.tsx'), 'utf8');
    const builderSrc = fs.readFileSync(path.join(root, 'src/components/domain/ElementorThemeBuilder.tsx'), 'utf8');
    expect(ribbonSrc).toContain('effectiveScale');
    expect(builderSrc).toContain('heroRibbonScalePercent');
    expect(builderSrc).toContain('Strip Zoom / Scale');
  });

  it('validates and resolves customizable Footer Social Icons (Instagram, YouTube, Facebook, X) with ON/OFF controls', () => {
    const validated = validatePublicThemePatch({
      socialLinks: {
        instagram: { enabled: false, url: 'https://instagram.com/customfest' },
        youtube: { enabled: true, url: 'https://youtube.com/@customfest' },
        facebook: { enabled: true, url: 'https://facebook.com/customfest' },
        x: { enabled: true, url: 'https://x.com/customfest' },
      },
    });
    expect(validated.socialLinks?.instagram?.enabled).toBe(false);
    expect(validated.socialLinks?.facebook?.url).toBe('https://facebook.com/customfest');
    expect(validated.socialLinks?.x?.url).toBe('https://x.com/customfest');

    expect(() =>
      validatePublicThemePatch({
        socialLinks: {
          facebook: { enabled: true, url: 'javascript:alert(1)' },
        },
      })
    ).toThrow();

    const activeCustom = resolveActiveSocialLinks(validated.socialLinks, false);
    expect(activeCustom.map(s => s.id)).toEqual(['youtube', 'facebook', 'x']);

    // Legacy root defaults to Instagram + YouTube unless disabled or extended
    const legacyDefaults = resolveActiveSocialLinks(undefined, true);
    expect(legacyDefaults.map(s => s.id)).toEqual(['instagram', 'youtube']);

    const legacyWithFbAndNoIg = resolveActiveSocialLinks(
      {
        instagram: { enabled: false },
        facebook: { enabled: true, url: 'https://facebook.com/suffavavoor' },
      },
      true
    );
    expect(legacyWithFbAndNoIg.map(s => s.id)).toEqual(['youtube', 'facebook']);
  });

  it('hydrates initialTheme from SSR layouts and prevents loading flash of legacy images or colors', () => {
    const root = process.cwd();
    const festLayout = fs.readFileSync(path.join(root, 'src/app/[festSlug]/layout.tsx'), 'utf8');
    const publicLayout = fs.readFileSync(path.join(root, 'src/app/public/layout.tsx'), 'utf8');
    const galleryLayout = fs.readFileSync(path.join(root, 'src/app/gallery/layout.tsx'), 'utf8');
    const contextSrc = fs.readFileSync(path.join(root, 'src/context/FestContext.tsx'), 'utf8');
    const publicPage = fs.readFileSync(path.join(root, 'src/app/public/page.tsx'), 'utf8');

    expect(festLayout).toContain('ThemeService.getPublishedTheme');
    expect(festLayout).toContain('initialTheme');
    expect(publicLayout).toContain('ThemeService.getPublishedTheme');
    expect(publicLayout).toContain('initialTheme');
    expect(galleryLayout).toContain('ThemeService.getPublishedTheme');
    expect(galleryLayout).toContain('initialTheme');
    expect(contextSrc).toContain('initialTheme = null');
    expect(contextSrc).toContain('hasInitialTheme');
    expect(publicPage).toContain('isThemeLoading');
  });

  it('applies global, section 2, and per-widget typography without public.css Sora !important lock', () => {
    const root = process.cwd();
    const cssSrc = fs.readFileSync(path.join(root, 'src/app/public/public.css'), 'utf8');
    const layoutSrc = fs.readFileSync(path.join(root, 'src/components/layout/PublicLayout.tsx'), 'utf8');
    const builderSrc = fs.readFileSync(path.join(root, 'src/components/domain/ElementorThemeBuilder.tsx'), 'utf8');
    const rendererSrc = fs.readFileSync(path.join(root, 'src/components/domain/ElementorSectionRenderer.tsx'), 'utf8');

    // Bug regression check: never force --public-body-font or blanket * Sora !important
    expect(cssSrc).not.toContain('--public-body-font');
    expect(cssSrc).not.toContain(".public-experience * { font-family:");
    expect(cssSrc).toContain('font-family: var(--fest-body-font');
    expect(cssSrc).toContain('font-family: var(--fest-heading-font');
    expect(layoutSrc).toContain('collectThemeFontNames');
    expect(builderSrc).toContain('global-font-picker');
    expect(builderSrc).toContain('widget-font-picker');
    expect(rendererSrc).toContain('resolveGoogleFontFamily');

    const validated = validatePublicThemePatch({
      fontFamily: 'Poppins',
      headingFont: 'Cinzel',
      bodyFont: 'Poppins',
      themeExposition: {
        enabled: true,
        headingFont: 'Playfair Display',
        bodyFont: 'Lora',
      },
      builderSections: [
        {
          id: 'sec-fonts',
          title: 'Fonts Test',
          placement: 'after-hero',
          columns: 1,
          widgets: [
            { id: 'w-font-1', type: 'heading', text: 'Stage Title', fontFamily: 'Orbitron' },
          ],
        },
      ],
    });

    expect(validated.fontFamily).toBe('Poppins');
    expect(validated.themeExposition?.headingFont).toBe('Playfair Display');
    expect(validated.themeExposition?.bodyFont).toBe('Lora');
    expect(validated.builderSections?.[0].widgets[0].fontFamily).toBe('Orbitron');
  });

  it('validates and applies per-ribbon tilt rotationDeg (-15 to +15 deg)', () => {
    const tilted = validatePublicThemePatch({
      heroRibbonTracks: [
        { enabled: true, rotationDeg: 25 },
        { enabled: true, rotationDeg: -3.5 },
        { enabled: true, rotationDeg: -30 },
      ],
    });
    expect(tilted.heroRibbonTracks?.[0].rotationDeg).toBe(15);
    expect(tilted.heroRibbonTracks?.[1].rotationDeg).toBe(-3.5);
    expect(tilted.heroRibbonTracks?.[2].rotationDeg).toBe(-15);

    const root = process.cwd();
    const ribbonSrc = fs.readFileSync(path.join(root, 'src/components/domain/DynamicHeroRibbon.tsx'), 'utf8');
    const builderSrc = fs.readFileSync(path.join(root, 'src/components/domain/ElementorThemeBuilder.tsx'), 'utf8');
    const publicSrc = fs.readFileSync(path.join(root, 'src/app/public/page.tsx'), 'utf8');

    expect(ribbonSrc).toContain('rotationDeg');
    expect(ribbonSrc).toContain('rotate(${angleDeg}deg)');
    expect(builderSrc).toContain('Strip Tilt / Angle');
    expect(publicSrc).toContain('hasCustomRibbonTilt');
  });

  it('validates independent publicPages switches, Header/Footer custom links, and Footer copyright text', () => {
    const validated = validatePublicThemePatch({
      footerCopyrightText: '  © 2026 Crescent Arts Festival. All rights reserved.  ',
      headerCustomLinks: [
        { id: 'h-1', label: '  Rules PDF  ', href: 'https://example.com/rules.pdf', openInNewTab: true },
        { id: 'h-empty', label: '   ', href: '   ' },
      ],
      footerCustomLinks: [
        { id: 'f-1', label: 'Venue Map', href: '/public/schedule', openInNewTab: false },
        { id: 'f-2', label: 'Stages', href: '#stages' },
      ],
      publicPages: {
        results: false,
        championship: true,
        schedule: false,
        gallery: true,
        participantLogin: false,
      },
      publicSections: {
        results: true,
        championship: false,
        schedule: true,
      },
    });

    expect(validated.footerCopyrightText).toBe('© 2026 Crescent Arts Festival. All rights reserved.');
    expect(validated.headerCustomLinks).toEqual([
      { id: 'h-1', label: 'Rules PDF', href: 'https://example.com/rules.pdf', openInNewTab: true },
    ]);
    expect(validated.footerCustomLinks).toEqual([
      { id: 'f-1', label: 'Venue Map', href: '/public/schedule' },
      { id: 'f-2', label: 'Stages', href: '#stages' },
    ]);
    expect(validated.publicPages).toEqual({
      results: false,
      championship: true,
      schedule: false,
      gallery: true,
      participantLogin: false,
    });

    expect(() =>
      validatePublicThemePatch({
        headerCustomLinks: [{ id: 'missing-label', label: '   ', href: '#schedule' }],
      })
    ).toThrow();
    expect(() =>
      validatePublicThemePatch({
        headerCustomLinks: [{ id: 'bad', label: 'XSS', href: 'javascript:alert(1)' }],
      })
    ).toThrow();
    const capped = validatePublicThemePatch({
      footerCustomLinks: [
        { id: '1', label: 'A', href: '#1' },
        { id: '2', label: 'B', href: '#2' },
        { id: '3', label: 'C', href: '#3' },
        { id: '4', label: 'D', href: '#4' },
        { id: '5', label: 'E', href: '#5' },
        { id: '6', label: 'F', href: '#6' },
        { id: '7', label: 'G', href: '#7' },
      ],
    });
    expect(capped.footerCustomLinks).toHaveLength(6);

    // Independence check: Home section vs dedicated Sub-Page
    expect(isPublicSectionVisible(validated, 'results')).toBe(true);
    expect(isPublicPageVisible(validated, 'results')).toBe(false);
    expect(isPublicSectionVisible(validated, 'schedule')).toBe(true);
    expect(isPublicPageVisible(validated, 'schedule')).toBe(false);
    expect(isPublicSectionVisible(validated, 'championship')).toBe(false);
    expect(isPublicPageVisible(validated, 'championship')).toBe(true);
    expect(isPublicPageVisible(validated, 'participantLogin')).toBe(false);
  });

  it('enforces sub-page ON/OFF states on every route and exposes separate Theme Builder toggles + Header/Footer controls', () => {
    const root = process.cwd();
    const builderSrc = fs.readFileSync(path.join(root, 'src/components/domain/ElementorThemeBuilder.tsx'), 'utf8');
    const layoutSrc = fs.readFileSync(path.join(root, 'src/components/layout/PublicLayout.tsx'), 'utf8');
    const footerSrc = fs.readFileSync(path.join(root, 'src/components/layout/PublicFooter.tsx'), 'utf8');
    const disabledStateSrc = fs.readFileSync(path.join(root, 'src/components/layout/PublicPageDisabledState.tsx'), 'utf8');

    expect(builderSrc).toContain('Public Sub-Pages &amp; Navigation (ON/OFF)');
    expect(builderSrc).toContain('Home Page Sections (ON/OFF)');
    expect(builderSrc).toContain('Footer-Only PNG Override');
    expect(builderSrc).toContain('Header Custom Navigation Links');
    expect(builderSrc).toContain('Footer Custom Links');
    expect(builderSrc).toContain('Footer Copyright Text');

    expect(layoutSrc).toContain("isPublicPageVisible(theme, 'results')");
    expect(layoutSrc).toContain("isPublicPageVisible(theme, 'participantLogin')");
    expect(layoutSrc).toContain('headerCustomLinks');

    expect(footerSrc).toContain("isPublicPageVisible(theme, 'results')");
    expect(footerSrc).toContain("isPublicPageVisible(theme, 'participantLogin')");
    expect(footerSrc).toContain('footerCustomLinks');
    expect(footerSrc).toContain('footerCopyrightText');

    expect(disabledStateSrc).toContain('Back to Festival Home');

    const routeChecks: Array<[string, string]> = [
      ['src/app/public/directory/page.tsx', "isPublicPageVisible(theme, 'results')"],
      ['src/app/public/competition/[id]/page.tsx', "isPublicPageVisible(theme, 'results')"],
      ['src/app/public/championship/page.tsx', "isPublicPageVisible(theme, 'championship')"],
      ['src/app/public/schedule/page.tsx', "isPublicPageVisible(theme, 'schedule')"],
      ['src/app/gallery/page.tsx', "isPublicPageVisible(theme, 'gallery')"],
      ['src/app/participant/login/page.tsx', "isPublicPageVisible(theme, 'participantLogin')"],
    ];

    for (const [relPath, check] of routeChecks) {
      const src = fs.readFileSync(path.join(root, relPath), 'utf8');
      expect(src).toContain(check);
      expect(src).toContain('PublicPageDisabledState');
    }
  });

  it('syncs Participant Login CTA colors and custom styles 1:1 across PublicLayout and Theme Builder', () => {
    const patch = validatePublicThemePatch({
      secondaryColor: '#059669',
      accentColor: '#FBBF24',
      navCtaStyle: 'outline',
      navCtaShape: 'pill',
      navCtaDisplay: 'icon-only',
      navCtaBorderColor: '#FBBF24',
    });

    expect(patch.navCtaStyle).toBe('outline');
    expect(patch.navCtaShape).toBe('pill');
    expect(patch.navCtaDisplay).toBe('icon-only');

    const outlineAppearance = resolveParticipantCtaAppearance(patch);
    expect(outlineAppearance.showDesktopLabel).toBe(false);
    expect(outlineAppearance.shapeClass).toBe('rounded-full');
    expect(outlineAppearance.inlineStyle.backgroundColor).toBe('transparent');
    expect(outlineAppearance.inlineStyle.borderColor).toBe('#FBBF24');
    expect(outlineAppearance.inlineStyle.color).toBe('#FBBF24');

    const autoSolid = resolveParticipantCtaAppearance({ secondaryColor: '#059669', accentColor: '#FBBF24' });
    expect(autoSolid.defaultFillHex).toBe('#059669');
    expect(autoSolid.inlineStyle.backgroundColor).toBe('#059669');
    expect(autoSolid.showDesktopLabel).toBe(true);

    expect(() => validatePublicThemePatch({ navCtaStyle: 'neon' as 'solid' })).toThrow();
    expect(() => validatePublicThemePatch({ navCtaShape: 'triangle' as 'pill' })).toThrow();
    expect(() => validatePublicThemePatch({ navCtaDisplay: 'hidden' as 'icon-only' })).toThrow();

    const root = process.cwd();
    const layoutSrc = fs.readFileSync(path.join(root, 'src/components/layout/PublicLayout.tsx'), 'utf8');
    const builderSrc = fs.readFileSync(path.join(root, 'src/components/domain/ElementorThemeBuilder.tsx'), 'utf8');
    expect(layoutSrc).toContain('resolveParticipantCtaAppearance(theme)');
    expect(builderSrc).toContain('resolveParticipantCtaAppearance(themeState)');
    expect(builderSrc).toContain('Participant Login Icon &amp; Button Style');
  });
});
