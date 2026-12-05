import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PUBLIC_SECTIONS,
  parseSafeVideoEmbedUrl,
  validatePublicThemePatch,
  validateThemeBuilderSections,
} from '@/domain/platformConfig';
import {
  CANVA_THEME_TEMPLATES,
  buildThemeCssVariables,
  isPublicSectionVisible,
} from '@/domain/publicI18n';

describe('Theme Builder Upgrade: Text Colors, Presets, Section Atmosphere & Rich Widgets', () => {
  it('validates global, hero, navbar, card, and footer hex text colors and rejects unsafe color inputs', () => {
    const validated = validatePublicThemePatch({
      textColor: '#F5EFE6',
      mutedTextColor: '#C5BBAE',
      navStyle: 'transparent-overlay',
      navBgColor: '#1E1B19',
      navTextColor: '#EFE7DA',
      navActiveColor: '#FDBC5C',
      navCtaBgColor: '#B93829',
      navCtaTextColor: '#FFF8EE',
      heroTitleColor: '#FFFDF8',
      heroTaglineColor: '#FDBC5C',
      heroBodyColor: '#E5DDD1',
      heroPrimaryCtaBgColor: '#B93829',
      heroPrimaryCtaTextColor: '#FFFDF8',
      heroPrimaryCtaHref: '#results-directory',
      heroSecondaryCtaTextColor: '#F5EFE6',
      heroSecondaryCtaHref: '#team-championship',
      heroSecondaryCtaVariant: 'hand-drawn',
      heroHeightMode: 'fullscreen',
      heroOverlayColor: '#1C1917',
      heroOverlayOpacity: 72,
      heroNoiseTexture: true,
      heroAccentLine: 'കോശം മുതൽ ആകാശം വരെ',
      heroAccentGradientFrom: '#6EC27C',
      heroAccentGradientTo: '#FDBC5C',
      sectionHeadingColor: '#FFFFFF',
      sectionBodyColor: '#D6CEC2',
      cardBgColor: '#231D1A',
      cardTextColor: '#FFF8EE',
      cardBorderColor: '#4E3E33',
      footerBgColor: '#141210',
      footerTextColor: '#EDE6DB',
      footerAccentColor: '#FDBC5C',
      footerOrganizerNote: 'Organized by SSF Kerala.',
      galleryLayout: 'masonry',
    });

    expect(validated.textColor).toBe('#F5EFE6');
    expect(validated.navStyle).toBe('transparent-overlay');
    expect(validated.heroHeightMode).toBe('fullscreen');
    expect(validated.heroOverlayOpacity).toBe(72);
    expect(validated.galleryLayout).toBe('masonry');

    expect(() => validatePublicThemePatch({ heroTitleColor: 'red;alert(1)' })).toThrow();
    expect(() => validatePublicThemePatch({ heroPrimaryCtaHref: 'javascript:alert(1)' })).toThrow();
  });

  it('builds contrast-aware CSS variables for dark and light surfaces and preserves explicit text overrides', () => {
    const darkVars = buildThemeCssVariables({
      primaryColor: '#86152C',
      secondaryColor: '#BA1912',
      accentColor: '#FDBF0F',
      surfaceColor: '#1B090B',
    });
    expect(darkVars['--fest-text']).toBe('#FFF8EE');
    expect(darkVars['--fest-footer-accent']).toBe('#FDBF0F');

    const lightVars = buildThemeCssVariables({
      primaryColor: '#1D4ED8',
      secondaryColor: '#E11D48',
      accentColor: '#F59E0B',
      surfaceColor: '#F8FAFC',
    });
    expect(lightVars['--fest-text']).toBe('#0F172A');
    expect(lightVars['--fest-card-text']).toBe('#1A080B');

    const customVars = buildThemeCssVariables({
      surfaceColor: '#F8FAFC',
      textColor: '#1E293B',
      heroTitleColor: '#FEF3C7',
      footerTextColor: '#E2E8F0',
    });
    expect(customVars['--fest-text']).toBe('#1E293B');
    expect(customVars['--fest-hero-title-color']).toBe('#FEF3C7');
    expect(customVars['--fest-footer-text']).toBe('#E2E8F0');
  });

  it('validates video, feature-card, countdown, badge, and divider widgets alongside section gradients', () => {
    const sections = validateThemeBuilderSections([
      {
        id: 'sec-1',
        title: 'Live & Stages',
        placement: 'after-results',
        columns: 2,
        backgroundColor: '#1B223C',
        gradientEndColor: '#111629',
        textColor: '#FFF8EE',
        borderColor: '#2E3B63',
        maxWidth: 'wide',
        widgets: [
          {
            id: 'w-vid',
            type: 'video',
            videoUrl: 'https://youtu.be/dQw4w9WgXcQ',
            videoTitle: 'Day 02 Stage 01',
            videoBadge: 'Stage 01',
            isLiveBadge: true,
          },
          {
            id: 'w-card',
            type: 'feature-card',
            eyebrow: '01 · STAGE',
            subtitle: 'Arish',
            text: 'The Origin — Main Literature Stage',
            cardLayout: 'horizontal',
            textColor: '#FFF8EE',
            backgroundColor: '#2E1213',
            borderColor: '#69342B',
            ctaLabel: 'Read More',
            href: '#stages',
          },
          {
            id: 'w-cd',
            type: 'countdown',
            countdownLabel: 'Inauguration Countdown',
            targetDate: '2026-07-20',
          },
          {
            id: 'w-badge',
            type: 'badge',
            text: '33rd Edition',
          },
          {
            id: 'w-div',
            type: 'divider',
            textColor: '#FDBC5C',
          },
        ],
      },
    ]);

    expect(sections[0].placement).toBe('after-results');
    expect(sections[0].gradientEndColor).toBe('#111629');
    expect(sections[0].widgets).toHaveLength(5);

    expect(() =>
      validateThemeBuilderSections([
        {
          id: 'sec-bad',
          title: 'Bad Video',
          placement: 'after-hero',
          columns: 1,
          widgets: [{ id: 'w-bad', type: 'video', videoUrl: 'https://evil.example/payload' }],
        },
      ])
    ).toThrow();
  });

  it('safely converts YouTube & Vimeo URLs and rejects unsupported embed hosts', () => {
    expect(parseSafeVideoEmbedUrl('https://www.youtube.com/watch?v=abcDEF12345')).toEqual({
      embedUrl: 'https://www.youtube-nocookie.com/embed/abcDEF12345',
      externalUrl: 'https://youtu.be/abcDEF12345',
      provider: 'youtube',
    });
    expect(parseSafeVideoEmbedUrl('https://youtu.be/abcDEF12345')).toEqual({
      embedUrl: 'https://www.youtube-nocookie.com/embed/abcDEF12345',
      externalUrl: 'https://youtu.be/abcDEF12345',
      provider: 'youtube',
    });
    expect(parseSafeVideoEmbedUrl('https://vimeo.com/123456789')).toEqual({
      embedUrl: 'https://player.vimeo.com/video/123456789',
      externalUrl: 'https://vimeo.com/123456789',
      provider: 'vimeo',
    });
    expect(parseSafeVideoEmbedUrl('javascript:alert(1)')).toBeNull();
    expect(parseSafeVideoEmbedUrl('https://attacker.example/embed')).toBeNull();
  });

  it('keeps stages section disabled by default and includes Editorial Dark Heritage preset', () => {
    expect(DEFAULT_PUBLIC_SECTIONS.stages).toBe(false);
    expect(isPublicSectionVisible({ publicSections: {} }, 'stages')).toBe(false);
    expect(isPublicSectionVisible({ publicSections: { stages: true } }, 'stages')).toBe(true);
    expect(CANVA_THEME_TEMPLATES.some(t => t.id === 'editorial-sahityotsav')).toBe(true);
    expect(CANVA_THEME_TEMPLATES.some(t => t.id === 'crisp-light-festival')).toBe(true);
  });

  it('validates sectionOrder, stageDescriptions, and animateOnScroll options', () => {
    const patch = validatePublicThemePatch({
      sectionOrder: ['stages', 'schedule', 'gallery', 'topScorers'],
      stageDescriptions: {
        'stg-1': { subtitle: 'The Origin', description: 'Opening literary stage.' },
      },
    });
    expect(patch.sectionOrder).toEqual(['stages', 'schedule', 'gallery', 'topScorers']);
    expect(patch.stageDescriptions?.['stg-1']).toEqual({
      subtitle: 'The Origin',
      description: 'Opening literary stage.',
    });

    const sec = validateThemeBuilderSections([
      {
        id: 'sec-reveal',
        title: 'Scroll Reveal',
        placement: 'after-hero',
        columns: 1,
        animateOnScroll: true,
        widgets: [{ id: 'w-1', type: 'text', text: 'Fades in cleanly' }],
      },
    ]);
    expect(sec[0].animateOnScroll).toBe(true);
  });
});
