import { NextRequest, NextResponse } from 'next/server';
import { ObjectStorageService, isValidStorageObjectPath } from '@/services/objectStorageService';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const key = (req.nextUrl.searchParams.get('key') || '').trim();
    if (!isValidStorageObjectPath(key)) {
      return NextResponse.json({ error: 'Invalid storage object key.' }, { status: 400 });
    }

    const obj = await ObjectStorageService.readObject(key);
    if (!obj) {
      return NextResponse.json({ error: 'Object not found.' }, { status: 404 });
    }

    return new NextResponse(new Uint8Array(obj.bytes), {
      status: 200,
      headers: {
        'Content-Type': obj.contentType,
        'Content-Disposition': 'inline',
        'Cache-Control': 'public, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to load storage object.';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
