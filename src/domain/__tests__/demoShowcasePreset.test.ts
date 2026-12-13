import { describe, expect, it } from 'vitest';
import {
  buildDemoReferencePosterConfig,
  buildDemoShowcaseThemePatch,
  DEMO_SHOWCASE_GALLERY_ITEMS,
} from '@/domain/demoShowcasePreset';
import { isGalleryAlbumId, isGalleryStatus } from '@/domain/gallery';
import { parseSafeVideoEmbedUrl, validatePublicThemePatch } from '@/domain/platformConfig';
import { renderPosterSvg, validatePosterConfig } from '@/domain/poster';
import type { CompetitionResult, PublicThemeSettings } from '@/types/fest';

describe('demo showcase preset & editorial assets', () => {
  it('validates the demo public theme preset including hero, theme exposition, stages, and YouTube embeds', () => {
    const patch = buildDemoShowcaseThemePatch({
      todayDate: '2026-12-12',
      tomorrowDate: '2026-12-13',
      updatedAt: '2026-12-12T10:00:00.000Z',
      updatedBy: 'demo-system',
    });

    const validated = validatePublicThemePatch(patch);
    expect(validated.publicSections?.stages).toBe(true);
    expect(validated.themeExposition?.enabled).toBe(true);
    expect(validated.themeExposition?.blocks).toHaveLength(2);
    expect(validated.heroArtworkUrl).toBe('/demo-assets/hero-emblem.jpg');
    expect(Object.keys(validated.stageDescriptions || {})).toEqual([
      'demo-stage-1',
      'demo-stage-2',
      'demo-stage-3',
    ]);
    expect(validated.builderSections).toHaveLength(2);
    for (const sec of validated.builderSections || []) {
      for (const widget of sec.widgets) {
        if (widget.type === 'video' && widget.videoUrl) {
          expect(parseSafeVideoEmbedUrl(widget.videoUrl)?.provider).toBe('youtube');
          expect(widget.videoUrl).toBe('https://youtu.be/ubPGJGuE8io');
        }
      }
    }
    expect(validated.socialLinks?.youtube?.enabled).toBe(true);
    expect(validated.socialLinks?.youtube?.url).toBe('https://youtu.be/ubPGJGuE8io');
  });

  it('validates the editable Media Page reference poster template and renders live festival winners', () => {
    const rawConfig = buildDemoReferencePosterConfig();
    const validatedConfig = validatePosterConfig(rawConfig);

    expect(validatedConfig.aspectRatio).toBe('4:5');
    expect(validatedConfig.winnerPositionFormat).toBe('number');
    expect(validatedConfig.backgroundImage?.startsWith('data:image/jpeg;base64,')).toBe(true);
    expect(validatedConfig.elements?.map(el => el.field)).toContain('competitionCode');
    expect(validatedConfig.elements?.map(el => el.field)).toContain('categoryName');
    expect(validatedConfig.elements?.map(el => el.field)).toContain('competitionName');

    const sampleResult: CompetitionResult = {
      id: 'res-demo-comp-elocution',
      competitionId: 'demo-comp-elocution',
      competitionCode: 'SR-01',
      competitionName: 'English Elocution',
      categoryName: 'Senior',
      type: 'SOLO',
      stageName: 'Main Auditorium',
      marksStatus: 'COMPLETE',
      resultStatus: 'PUBLISHED',
      posterReleased: true,
      ranks: [
        {
          registrationId: 'r1',
          bib: '1001',
          candidateName: 'Amina Rahman',
          teamId: 't1',
          teamCode: 'AUR',
          teamName: 'Aurora House',
          teamColor: '#4F46E5',
          rank: 1,
          grade: 'A+',
          score: 94,
          officialPoints: 24,
          totalEarnedPoints: 24,
        },
        {
          registrationId: 'r2',
          bib: '1011',
          candidateName: 'Hana Sherin',
          teamId: 't2',
          teamCode: 'ZEN',
          teamName: 'Zenith Guild',
          teamColor: '#0D9488',
          rank: 2,
          grade: 'A',
          score: 89,
          officialPoints: 18,
          totalEarnedPoints: 18,
        },
      ],
    };

    const theme = buildDemoShowcaseThemePatch({
      todayDate: '2026-12-12',
      tomorrowDate: '2026-12-13',
      updatedAt: '2026-12-12T10:00:00.000Z',
      updatedBy: 'demo-system',
    }) as unknown as PublicThemeSettings;

    const svg = renderPosterSvg(sampleResult, theme, validatedConfig);
    expect(svg).toContain('01');
    expect(svg).toContain('Senior');
    expect(svg).toContain('English');
    expect(svg).toContain('Elocution');
    expect(svg).toContain('Amina Rahman');
    expect(svg).toContain('Aurora House');
  });

  it('defines valid published gallery records referencing local static demo assets', () => {
    expect(DEMO_SHOWCASE_GALLERY_ITEMS).toHaveLength(4);
    for (const item of DEMO_SHOWCASE_GALLERY_ITEMS) {
      expect(isGalleryAlbumId(item.albumId)).toBe(true);
      expect(isGalleryStatus(item.status)).toBe(true);
      expect(item.imageUrl.startsWith('/demo-assets/gallery-')).toBe(true);
      expect(item.fileSize).toBeLessThanOrEqual(220_000);
    }
  });
});
