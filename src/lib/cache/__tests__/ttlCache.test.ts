import { describe, expect, it, vi } from 'vitest';
import { TtlCache } from '@/lib/cache/ttlCache';

describe('TtlCache', () => {
  it('bypasses cache by default during automated tests unless allowInTests is enabled', async () => {
    const cache = new TtlCache<number>(10);
    const loader = vi.fn(async () => 42);

    await cache.getOrLoad('k', loader, 10_000);
    await cache.getOrLoad('k', loader, 10_000);
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it('caches values, deduplicates concurrent in-flight loads, and supports invalidation', async () => {
    const cache = new TtlCache<string>(2);
    let calls = 0;
    const loader = () =>
      new Promise<string>((resolve) => {
        calls += 1;
        setTimeout(() => resolve(`value-${calls}`), 15);
      });

    const [a, b] = await Promise.all([
      cache.getOrLoad('key-1', loader, 5_000, { allowInTests: true }),
      cache.getOrLoad('key-1', loader, 5_000, { allowInTests: true }),
    ]);
    expect(a).toBe('value-1');
    expect(b).toBe('value-1');
    expect(calls).toBe(1);

    const c = await cache.getOrLoad('key-1', loader, 5_000, { allowInTests: true });
    expect(c).toBe('value-1');
    expect(calls).toBe(1);

    cache.invalidate('key-1');
    const d = await cache.getOrLoad('key-1', loader, 5_000, { allowInTests: true });
    expect(d).toBe('value-2');
    expect(calls).toBe(2);
  });
});
