import { createHash, createHmac } from 'node:crypto';

export interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicBaseUrl: string | null;
}

export function getR2Config(): R2Config | null {
  const accountId = (process.env.R2_ACCOUNT_ID || '').trim();
  const accessKeyId = (process.env.R2_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY || '').trim();
  const bucketName = (process.env.R2_BUCKET_NAME || '').trim();
  const rawPublicUrl = (process.env.R2_PUBLIC_URL || '').trim().replace(/\/+$/, '');

  if (!accountId || !accessKeyId || !secretAccessKey || !bucketName) {
    return null;
  }

  let publicBaseUrl: string | null = null;
  if (rawPublicUrl) {
    try {
      const parsed = new URL(rawPublicUrl);
      if (parsed.protocol === 'https:') {
        publicBaseUrl = rawPublicUrl;
      }
    } catch {
      publicBaseUrl = null;
    }
  }

  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketName,
    publicBaseUrl,
  };
}

export function isR2Configured(): boolean {
  return getR2Config() !== null;
}

export function encodeS3KeyPath(key: string): string {
  return key
    .replace(/^\/+/, '')
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

function sha256Hex(data: Buffer | string): string {
  return createHash('sha256').update(data).digest('hex');
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return createHmac('sha256', key).update(data).digest();
}

export function signR2Request(params: {
  method: 'PUT' | 'GET' | 'DELETE';
  config: R2Config;
  key: string;
  body?: Buffer;
  contentType?: string;
  cacheControl?: string;
  now?: Date;
}): { url: string; headers: Record<string, string> } {
  const { method, config, key, body, contentType, cacheControl, now = new Date() } = params;
  const host = `${config.accountId}.r2.cloudflarestorage.com`;
  const encodedKey = encodeS3KeyPath(key);
  const canonicalUri = `/${encodeURIComponent(config.bucketName)}/${encodedKey}`;
  const url = `https://${host}${canonicalUri}`;

  const iso = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const amzDate = `${iso.slice(0, 8)}T${iso.slice(9, 15)}Z`;
  const dateStamp = iso.slice(0, 8);
  const region = 'auto';
  const service = 's3';

  const payloadHash = sha256Hex(body ?? Buffer.alloc(0));

  const canonicalHeaderMap: Record<string, string> = {
    host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  if (cacheControl) {
    canonicalHeaderMap['cache-control'] = cacheControl;
  }
  if (contentType) {
    canonicalHeaderMap['content-type'] = contentType;
  }

  const sortedKeys = Object.keys(canonicalHeaderMap).sort();
  const canonicalHeaders = sortedKeys.map((k) => `${k}:${canonicalHeaderMap[k]}\n`).join('');
  const signedHeaders = sortedKeys.join(';');

  const canonicalRequest = [
    method,
    canonicalUri,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmacSha256(`AWS4${config.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = createHmac('sha256', kSigning).update(stringToSign).digest('hex');

  const authorization =
    `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const headers: Record<string, string> = {
    Authorization: authorization,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  if (cacheControl) headers['Cache-Control'] = cacheControl;
  if (contentType) headers['Content-Type'] = contentType;

  return { url, headers };
}

export async function r2PutObject(params: {
  key: string;
  body: Buffer;
  contentType: string;
  cacheControl?: string;
}): Promise<void> {
  const config = getR2Config();
  if (!config) {
    throw new Error('Cloudflare R2 is not configured.');
  }
  const signed = signR2Request({
    method: 'PUT',
    config,
    key: params.key,
    body: params.body,
    contentType: params.contentType,
    cacheControl: params.cacheControl,
  });
  const res = await fetch(signed.url, {
    method: 'PUT',
    headers: signed.headers,
    body: new Uint8Array(params.body),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Cloudflare R2 upload failed (${res.status}): ${errText.slice(0, 200)}`);
  }
}

export async function r2GetObject(key: string): Promise<{ bytes: Buffer; contentType: string } | null> {
  const config = getR2Config();
  if (!config) {
    throw new Error('Cloudflare R2 is not configured.');
  }
  const signed = signR2Request({
    method: 'GET',
    config,
    key,
  });
  const res = await fetch(signed.url, {
    method: 'GET',
    headers: signed.headers,
    cache: 'no-store',
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Cloudflare R2 read failed (${res.status}).`);
  }
  const arrayBuffer = await res.arrayBuffer();
  const contentType = res.headers.get('content-type') || 'application/octet-stream';
  return { bytes: Buffer.from(arrayBuffer), contentType };
}

export async function r2DeleteObject(key: string): Promise<void> {
  const config = getR2Config();
  if (!config) return;
  const signed = signR2Request({
    method: 'DELETE',
    config,
    key,
  });
  const res = await fetch(signed.url, {
    method: 'DELETE',
    headers: signed.headers,
  });
  if (!res.ok && res.status !== 404) {
    throw new Error(`Cloudflare R2 delete failed (${res.status}).`);
  }
}
