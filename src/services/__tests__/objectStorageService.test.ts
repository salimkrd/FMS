import { describe, expect, it } from 'vitest';
import { getAdminApp, resolveStorageBucketName } from '@/lib/firebase/admin';
import { ObjectStorageService } from '@/services/objectStorageService';

const TINY_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89,
]);

describe('ObjectStorageService & Firebase Admin storageBucket', () => {
  it('resolves storageBucket in emulator mode', () => {
    const app = getAdminApp();
    expect(app).not.toBeNull();
    expect(app?.options.storageBucket).toBeTruthy();
    expect(resolveStorageBucketName('demo-sahithyolsav-2025')).toBe(
      process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || 'demo-sahithyolsav-2025.firebasestorage.app'
    );
  });

  it('reports object storage as available and round-trips a branding image in the emulator', async () => {
    expect(ObjectStorageService.isAvailable()).toBe(true);

    const storagePath = `branding/test-upload-${Date.now()}.png`;
    const uploaded = await ObjectStorageService.uploadObject({
      storagePath,
      bytes: TINY_PNG,
      contentType: 'image/png',
      requestOrigin: 'http://localhost:3000',
    });

    try {
      expect(uploaded.provider).toBe('firebase');
      expect(uploaded.storagePath).toBe(storagePath);
      expect(uploaded.url).toBe(`/api/storage/object?key=${encodeURIComponent(storagePath)}`);

      const loaded = await ObjectStorageService.readObject(storagePath);
      expect(loaded).not.toBeNull();
      expect(loaded?.bytes.equals(TINY_PNG)).toBe(true);
    } finally {
      await ObjectStorageService.deleteObject(storagePath);
    }
  });
});
