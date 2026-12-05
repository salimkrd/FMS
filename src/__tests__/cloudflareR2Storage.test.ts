import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  encodeS3KeyPath,
  getR2Config,
  isR2Configured,
  signR2Request,
} from '@/lib/storage/r2Client';
import {
  ObjectStorageService,
  isValidStorageObjectPath,
} from '@/services/objectStorageService';

describe('Cloudflare R2 Client & ObjectStorageService', () => {
  const envBackup = { ...process.env };

  beforeEach(() => {
    process.env = { ...envBackup };
  });

  afterEach(() => {
    process.env = envBackup;
    vi.restoreAllMocks();
  });

  it('detects R2 configuration state and enforces HTTPS publicBaseUrl', () => {
    delete process.env.R2_ACCOUNT_ID;
    expect(isR2Configured()).toBe(false);
    expect(getR2Config()).toBeNull();

    process.env.R2_ACCOUNT_ID = 'acct123';
    process.env.R2_ACCESS_KEY_ID = 'key123';
    process.env.R2_SECRET_ACCESS_KEY = 'secret123';
    process.env.R2_BUCKET_NAME = 'festio-media';
    process.env.R2_PUBLIC_URL = 'http://insecure.r2.dev';

    const cfg = getR2Config();
    expect(cfg).not.toBeNull();
    expect(cfg?.publicBaseUrl).toBeNull();

    process.env.R2_PUBLIC_URL = 'https://pub-demo.r2.dev/';
    const cfgHttps = getR2Config();
    expect(cfgHttps?.publicBaseUrl).toBe('https://pub-demo.r2.dev');
  });

  it('produces valid AWS4-HMAC-SHA256 SigV4 signatures and preserves slashes in S3 keys', () => {
    expect(encodeS3KeyPath('/festivals/fest-1/branding/my logo.png')).toBe(
      'festivals/fest-1/branding/my%20logo.png'
    );

    const signed = signR2Request({
      method: 'PUT',
      config: {
        accountId: 'acct123',
        accessKeyId: 'AKIA123',
        secretAccessKey: 'SECRET123',
        bucketName: 'festio-media',
        publicBaseUrl: 'https://pub-demo.r2.dev',
      },
      key: 'branding/logo.png',
      body: Buffer.from('hello'),
      contentType: 'image/png',
      cacheControl: 'public, max-age=3600',
      now: new Date('2026-12-05T10:00:00.000Z'),
    });

    expect(signed.url).toBe('https://acct123.r2.cloudflarestorage.com/festio-media/branding/logo.png');
    expect(signed.headers.Authorization).toContain(
      'AWS4-HMAC-SHA256 Credential=AKIA123/20261205/auto/s3/aws4_request'
    );
    expect(signed.headers['x-amz-date']).toBe('20261205T100000Z');
    expect(signed.headers['Content-Type']).toBe('image/png');
  });

  it('validates allowed object paths and blocks path traversal', () => {
    expect(isValidStorageObjectPath('branding/logo-1.png')).toBe(true);
    expect(isValidStorageObjectPath('festivals/fest-2026/gallery/stage/img.webp')).toBe(true);
    expect(isValidStorageObjectPath('participants/part-1/profile.jpg')).toBe(true);
    expect(isValidStorageObjectPath('../secret.json')).toBe(false);
    expect(isValidStorageObjectPath('festivals/../users/admin.json')).toBe(false);
    expect(isValidStorageObjectPath('private/secrets.json')).toBe(false);
    expect(isValidStorageObjectPath('branding\\logo.png')).toBe(false);
  });

  it('uploads, reads, and deletes objects through Cloudflare R2 when configured', async () => {
    process.env.R2_ACCOUNT_ID = 'acct123';
    process.env.R2_ACCESS_KEY_ID = 'key123';
    process.env.R2_SECRET_ACCESS_KEY = 'secret123';
    process.env.R2_BUCKET_NAME = 'festio-media';
    process.env.R2_PUBLIC_URL = 'https://pub-demo.r2.dev';

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      if (init?.method === 'PUT') {
        return new Response(null, { status: 200 });
      }
      if (init?.method === 'GET') {
        return new Response(Buffer.from('PNG_BYTES'), {
          status: 200,
          headers: { 'Content-Type': 'image/png' },
        });
      }
      if (init?.method === 'DELETE') {
        return new Response(null, { status: 204 });
      }
      return new Response(null, { status: 400 });
    });

    const uploaded = await ObjectStorageService.uploadObject({
      storagePath: 'festivals/fest-1/branding/logo.png',
      bytes: Buffer.from('PNG_BYTES'),
      contentType: 'image/png',
    });

    expect(uploaded.provider).toBe('r2');
    expect(uploaded.url).toBe('https://pub-demo.r2.dev/festivals/fest-1/branding/logo.png');

    const loaded = await ObjectStorageService.readObject('festivals/fest-1/branding/logo.png');
    expect(loaded?.contentType).toBe('image/png');
    expect(loaded?.bytes.toString()).toBe('PNG_BYTES');

    await ObjectStorageService.deleteObject('festivals/fest-1/branding/logo.png');
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
