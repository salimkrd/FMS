export type GalleryCompressionPreset = '200kb' | '250kb' | 'off';

export const MAX_RAW_GALLERY_IMAGE_BYTES = 4 * 1024 * 1024;
export const MAX_COMPRESSIBLE_GALLERY_IMAGE_BYTES = 25 * 1024 * 1024;
export const DEFAULT_GALLERY_MAX_DIMENSION_PX = 1600;

export const COMPRESSION_PRESETS: Record<
  Exclude<GalleryCompressionPreset, 'off'>,
  { targetBytes: number; label: string; shortLabel: string; maxDimensionPx: number }
> = {
  '200kb': {
    targetBytes: 200 * 1024,
    label: 'Under 200 KB (Recommended)',
    shortLabel: '< 200 KB',
    maxDimensionPx: 1600,
  },
  '250kb': {
    targetBytes: 250 * 1024,
    label: 'Under 250 KB (Higher Detail)',
    shortLabel: '< 250 KB',
    maxDimensionPx: 1920,
  },
};

export interface CompressedImageResult {
  file: File;
  originalSize: number;
  compressedSize: number;
  width: number;
  height: number;
  wasCompressed: boolean;
}

export interface CompressImageOptions {
  targetBytes?: number;
  maxDimensionPx?: number;
  minQuality?: number;
  maxQuality?: number;
  preferredMimeType?: 'image/webp' | 'image/jpeg';
}

export function computeScaledDimensions(
  srcWidth: number,
  srcHeight: number,
  maxDimensionPx: number
): { width: number; height: number } {
  const safeW = Math.max(1, Math.round(srcWidth));
  const safeH = Math.max(1, Math.round(srcHeight));
  const longest = Math.max(safeW, safeH);
  if (longest <= maxDimensionPx || maxDimensionPx <= 0) {
    return { width: safeW, height: safeH };
  }
  const scale = maxDimensionPx / longest;
  return {
    width: Math.max(1, Math.round(safeW * scale)),
    height: Math.max(1, Math.round(safeH * scale)),
  };
}

export function buildDimensionSteps(
  srcWidth: number,
  srcHeight: number,
  initialMaxDimensionPx: number
): number[] {
  const longest = Math.max(1, Math.round(Math.max(srcWidth, srcHeight)));
  const startCap = Math.min(longest, Math.max(320, Math.round(initialMaxDimensionPx)));
  const candidates = [startCap, 1280, 1024, 800, 640, 480].filter((cap) => cap <= startCap);
  return Array.from(new Set(candidates)).sort((a, b) => b - a);
}

export function replaceFilenameExtension(filename: string, nextExtension: 'webp' | 'jpg'): string {
  const cleanName = (filename || 'photo').trim() || 'photo';
  const dotIndex = cleanName.lastIndexOf('.');
  const base = dotIndex > 0 ? cleanName.slice(0, dotIndex) : cleanName;
  return `${base}.${nextExtension}`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function encodeCanvas(
  canvas: HTMLCanvasElement,
  mimeType: 'image/webp' | 'image/jpeg',
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

async function decodeImageSource(
  file: File
): Promise<{
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, targetWidth: number, targetHeight: number) => void;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        cleanup: () => {
          try {
            bitmap.close();
          } catch {
            // ignore close failures
          }
        },
      };
    } catch {
      // Fallback to HTMLImageElement if imageOrientation option or bitmap fails
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Unable to read image "${file.name}".`));
      el.src = objectUrl;
    });
    return {
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

function renderToCanvas(
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  width: number,
  height: number,
  fillBackgroundForJpeg: boolean
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser canvas context is unavailable.');
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if (fillBackgroundForJpeg) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
  }
  draw(ctx, width, height);
  return canvas;
}

/**
 * Compresses an image file in the browser so its byte size stays under `targetBytes`
 * using progressive resolution scaling paired with binary search on encoder quality.
 */
export async function compressImageFile(
  file: File,
  options: CompressImageOptions = {}
): Promise<CompressedImageResult> {
  const targetBytes = Math.max(32 * 1024, options.targetBytes ?? COMPRESSION_PRESETS['200kb'].targetBytes);
  const maxDimensionPx = Math.max(320, options.maxDimensionPx ?? DEFAULT_GALLERY_MAX_DIMENSION_PX);
  const minQuality = Math.max(0.25, Math.min(0.8, options.minQuality ?? 0.42));
  const maxQuality = Math.max(minQuality, Math.min(0.95, options.maxQuality ?? 0.88));
  const preferredMime = options.preferredMimeType ?? 'image/webp';

  const source = await decodeImageSource(file);
  let activeCanvas: HTMLCanvasElement | null = null;

  try {
    const srcWidth = source.width;
    const srcHeight = source.height;

    if (file.size <= targetBytes && Math.max(srcWidth, srcHeight) <= maxDimensionPx) {
      return {
        file,
        originalSize: file.size,
        compressedSize: file.size,
        width: srcWidth,
        height: srcHeight,
        wasCompressed: false,
      };
    }

    const dimensionSteps = buildDimensionSteps(srcWidth, srcHeight, maxDimensionPx);
    let outputMime: 'image/webp' | 'image/jpeg' = preferredMime;
    let bestBlob: Blob | null = null;
    let bestWidth = srcWidth;
    let bestHeight = srcHeight;
    let smallestFallbackBlob: Blob | null = null;
    let smallestFallbackWidth = srcWidth;
    let smallestFallbackHeight = srcHeight;

    for (let stepIdx = 0; stepIdx < dimensionSteps.length; stepIdx += 1) {
      const cap = dimensionSteps[stepIdx];
      const { width, height } = computeScaledDimensions(srcWidth, srcHeight, cap);

      if (activeCanvas) {
        activeCanvas.width = 0;
        activeCanvas.height = 0;
      }

      const canvas = renderToCanvas(source.draw, width, height, outputMime === 'image/jpeg');
      activeCanvas = canvas;

      // Probe highest quality first; also verify browser WebP support on the first encode.
      let highBlob = await encodeCanvas(canvas, outputMime, maxQuality);
      if (stepIdx === 0 && outputMime === 'image/webp' && (!highBlob || highBlob.type !== 'image/webp')) {
        outputMime = 'image/jpeg';
        canvas.width = 0;
        canvas.height = 0;
        activeCanvas = renderToCanvas(source.draw, width, height, true);
        highBlob = await encodeCanvas(activeCanvas, 'image/jpeg', maxQuality);
      }

      if (highBlob && (!smallestFallbackBlob || highBlob.size < smallestFallbackBlob.size)) {
        smallestFallbackBlob = highBlob;
        smallestFallbackWidth = width;
        smallestFallbackHeight = height;
      }

      if (highBlob && highBlob.size <= targetBytes) {
        bestBlob = highBlob;
        bestWidth = width;
        bestHeight = height;
        break;
      }

      // Check minimum quality for this dimension step before spending iterations.
      const lowBlob = await encodeCanvas(activeCanvas, outputMime, minQuality);
      if (lowBlob && (!smallestFallbackBlob || lowBlob.size < smallestFallbackBlob.size)) {
        smallestFallbackBlob = lowBlob;
        smallestFallbackWidth = width;
        smallestFallbackHeight = height;
      }

      if (!lowBlob || lowBlob.size > targetBytes) {
        // Still over target at minQuality — continue to next smaller dimension step.
        continue;
      }

      // Binary search for highest quality that fits within targetBytes.
      let lo = minQuality;
      let hi = maxQuality;
      let stepBest: Blob = lowBlob;

      for (let iter = 0; iter < 5; iter += 1) {
        const mid = Number(((lo + hi) / 2).toFixed(3));
        const candidate = await encodeCanvas(activeCanvas, outputMime, mid);
        if (!candidate) break;
        if (candidate.size <= targetBytes) {
          stepBest = candidate;
          lo = mid;
        } else {
          hi = mid;
        }
      }

      bestBlob = stepBest;
      bestWidth = width;
      bestHeight = height;
      break;
    }

    const chosenBlob = bestBlob ?? smallestFallbackBlob;
    if (!chosenBlob) {
      throw new Error(`Could not compress "${file.name}".`);
    }

    // If re-encoding did not shrink a file that is already under targetBytes, keep the original.
    if (file.size <= targetBytes && chosenBlob.size >= file.size) {
      return {
        file,
        originalSize: file.size,
        compressedSize: file.size,
        width: srcWidth,
        height: srcHeight,
        wasCompressed: false,
      };
    }

    const finalMime = chosenBlob.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
    const finalExt = finalMime === 'image/jpeg' ? 'jpg' : 'webp';
    const nextFile = new File([chosenBlob], replaceFilenameExtension(file.name, finalExt), {
      type: finalMime,
      lastModified: file.lastModified || Date.now(),
    });

    return {
      file: nextFile,
      originalSize: file.size,
      compressedSize: nextFile.size,
      width: bestBlob ? bestWidth : smallestFallbackWidth,
      height: bestBlob ? bestHeight : smallestFallbackHeight,
      wasCompressed: true,
    };
  } finally {
    if (activeCanvas) {
      activeCanvas.width = 0;
      activeCanvas.height = 0;
    }
    source.cleanup();
  }
}
