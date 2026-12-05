import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { isAllowedSameOrigin, resolveRequestOrigin } from '@/lib/requestOrigin';

describe('requestOrigin', () => {
  it('allows requests with no Origin header', () => {
    const req = new NextRequest('http://0.0.0.0:3000/api/admin/storage/upload', {
      method: 'POST',
      headers: { host: 'localhost:3000' },
    });
    expect(isAllowedSameOrigin(req)).toBe(true);
  });

  it('allows localhost Origin when dev server binds to 0.0.0.0', () => {
    const req = new NextRequest('http://0.0.0.0:3000/api/admin/storage/upload', {
      method: 'POST',
      headers: {
        host: 'localhost:3000',
        origin: 'http://localhost:3000',
      },
    });
    expect(isAllowedSameOrigin(req)).toBe(true);
    expect(resolveRequestOrigin(req)).toBe('http://localhost:3000');
  });

  it('allows reverse-proxied HTTPS Origin matching x-forwarded-host', () => {
    const req = new NextRequest('http://0.0.0.0:8080/api/admin/storage/upload', {
      method: 'POST',
      headers: {
        host: '0.0.0.0:8080',
        'x-forwarded-host': 'fest.example.com',
        'x-forwarded-proto': 'https',
        origin: 'https://fest.example.com',
      },
    });
    expect(isAllowedSameOrigin(req)).toBe(true);
    expect(resolveRequestOrigin(req)).toBe('https://fest.example.com');
  });

  it('rejects cross-origin requests even when server binds to 0.0.0.0', () => {
    const req = new NextRequest('http://0.0.0.0:3000/api/admin/storage/upload', {
      method: 'POST',
      headers: {
        host: 'localhost:3000',
        origin: 'https://attacker.example',
      },
    });
    expect(isAllowedSameOrigin(req)).toBe(false);
  });

  it('rejects malformed Origin headers', () => {
    const req = new NextRequest('https://inspirath.example/api/admin/storage/upload', {
      method: 'POST',
      headers: {
        origin: 'not-a-valid-origin',
      },
    });
    expect(isAllowedSameOrigin(req)).toBe(false);
  });
});
