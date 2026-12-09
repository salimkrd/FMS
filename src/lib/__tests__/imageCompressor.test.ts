import { describe, expect, it } from 'vitest';
import {
  buildDimensionSteps,
  COMPRESSION_PRESETS,
  computeScaledDimensions,
  formatFileSize,
  replaceFilenameExtension,
} from '@/lib/imageCompressor';

describe('imageCompressor helpers', () => {
  it('defines gallery compression presets below 200 KB and 250 KB', () => {
    expect(COMPRESSION_PRESETS['200kb'].targetBytes).toBe(200 * 1024);
    expect(COMPRESSION_PRESETS['250kb'].targetBytes).toBe(250 * 1024);
  });

  it('scales oversized dimensions preserving aspect ratio without upscaling small images', () => {
    expect(computeScaledDimensions(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(computeScaledDimensions(3000, 4500, 1600)).toEqual({ width: 1067, height: 1600 });
    expect(computeScaledDimensions(1200, 800, 1600)).toEqual({ width: 1200, height: 800 });
  });

  it('builds strictly descending dimension fallback steps capped to image size', () => {
    expect(buildDimensionSteps(5000, 3500, 1600)).toEqual([1600, 1280, 1024, 800, 640, 480]);
    expect(buildDimensionSteps(1100, 900, 1600)).toEqual([1100, 1024, 800, 640, 480]);
  });

  it('replaces filename extensions cleanly when converting format', () => {
    expect(replaceFilenameExtension('IMG_2026.JPG', 'webp')).toBe('IMG_2026.webp');
    expect(replaceFilenameExtension('stage.banner.png', 'jpg')).toBe('stage.banner.jpg');
    expect(replaceFilenameExtension('photo', 'webp')).toBe('photo.webp');
  });

  it('formats byte sizes cleanly for admin UI badges', () => {
    expect(formatFileSize(184 * 1024)).toBe('184 KB');
    expect(formatFileSize(8.4 * 1024 * 1024)).toBe('8.4 MB');
    expect(formatFileSize(0)).toBe('0 KB');
  });
});
