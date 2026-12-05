import { randomUUID } from 'node:crypto';
import { getAdminStorage } from '@/lib/firebase/admin';
import {
  encodeS3KeyPath,
  getR2Config,
  isR2Configured,
  r2DeleteObject,
  r2GetObject,
  r2PutObject,
} from '@/lib/storage/r2Client';

export interface UploadedObjectResult {
  url: string;
  storagePath: string;
  provider: 'r2' | 'firebase';
}

export function isValidStorageObjectPath(pathValue: string): boolean {
  if (!pathValue || pathValue.length > 512) return false;
  const clean = pathValue.replace(/^\/+/, '');
  if (!clean || clean.includes('..') || clean.includes('\\')) return false;
  return /^(?:branding|gallery|participants|festivals)\/[a-zA-Z0-9._/-]+$/.test(clean);
}

export class ObjectStorageService {
  static isAvailable(): boolean {
    if (isR2Configured()) return true;
    const storage = getAdminStorage();
    return Boolean(storage && storage.bucket().name);
  }

  static async uploadObject(params: {
    storagePath: string;
    bytes: Buffer;
    contentType: string;
    cacheControl?: string;
    requestOrigin?: string | null;
  }): Promise<UploadedObjectResult> {
    const cleanPath = params.storagePath.replace(/^\/+/, '');
    if (!isValidStorageObjectPath(cleanPath)) {
      throw new Error(`Invalid storage path "${params.storagePath}".`);
    }

    const r2Config = getR2Config();
    if (r2Config) {
      await r2PutObject({
        key: cleanPath,
        body: params.bytes,
        contentType: params.contentType,
        cacheControl: params.cacheControl || 'public, max-age=31536000, immutable',
      });

      let url: string;
      if (r2Config.publicBaseUrl) {
        url = `${r2Config.publicBaseUrl}/${encodeS3KeyPath(cleanPath)}`;
      } else if (params.requestOrigin && params.requestOrigin.startsWith('https://')) {
        url = `${params.requestOrigin.replace(/\/+$/, '')}/api/storage/object?key=${encodeURIComponent(cleanPath)}`;
      } else {
        url = `/api/storage/object?key=${encodeURIComponent(cleanPath)}`;
      }

      return {
        url,
        storagePath: cleanPath,
        provider: 'r2',
      };
    }

    const storage = getAdminStorage();
    if (!storage) {
      throw new Error('Object storage is currently unavailable.');
    }
    const bucket = storage.bucket();
    if (!bucket.name) {
      throw new Error('Object storage bucket is not configured.');
    }

    const downloadToken = randomUUID();
    const object = bucket.file(cleanPath);
    await object.save(params.bytes, {
      resumable: false,
      metadata: {
        contentType: params.contentType,
        cacheControl: params.cacheControl || 'public, max-age=31536000, immutable',
        metadata: { firebaseStorageDownloadTokens: downloadToken },
      },
    });

    const url = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(cleanPath)}?alt=media&token=${downloadToken}`;
    return {
      url,
      storagePath: cleanPath,
      provider: 'firebase',
    };
  }

  static async readObject(
    storagePath: string
  ): Promise<{ bytes: Buffer; contentType: string } | null> {
    const cleanPath = storagePath.replace(/^\/+/, '');
    if (!isValidStorageObjectPath(cleanPath)) {
      throw new Error('Invalid storage path.');
    }

    if (isR2Configured()) {
      return r2GetObject(cleanPath);
    }

    const storage = getAdminStorage();
    if (!storage) return null;
    const bucket = storage.bucket();
    if (!bucket.name) return null;
    const file = bucket.file(cleanPath);
    const [exists] = await file.exists().catch(() => [false]);
    if (!exists) return null;
    const [bytes] = await file.download();
    const [meta] = await file.getMetadata().catch(() => [{ contentType: 'application/octet-stream' }]);
    return {
      bytes,
      contentType: String(meta?.contentType || 'application/octet-stream'),
    };
  }

  static async deleteObject(storagePath: string): Promise<void> {
    const cleanPath = storagePath.replace(/^\/+/, '');
    if (!isValidStorageObjectPath(cleanPath)) return;

    if (isR2Configured()) {
      await r2DeleteObject(cleanPath);
      return;
    }

    const storage = getAdminStorage();
    if (!storage) return;
    await storage.bucket().file(cleanPath).delete({ ignoreNotFound: true }).catch(() => {});
  }
}
