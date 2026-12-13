/**
 * Lightweight bounded in-memory TTL cache with single-flight in-progress deduplication.
 * Automatically bypasses caching in automated test environments unless opted in
 * so Vitest integration tests never read stale state across mutations.
 */

export function isTestCacheBypassed(): boolean {
  return process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export class TtlCache<T> {
  private readonly entries = new Map<string, CacheEntry<T>>();
  private readonly inflight = new Map<string, Promise<T>>();

  constructor(private readonly maxEntries: number = 256) {}

  async getOrLoad(
    key: string,
    loader: () => Promise<T>,
    ttlMs: number,
    options?: { allowInTests?: boolean }
  ): Promise<T> {
    if (ttlMs <= 0 || (!options?.allowInTests && isTestCacheBypassed())) {
      return loader();
    }

    const now = Date.now();
    const cached = this.entries.get(key);
    if (cached && cached.expiresAt > now) {
      return cached.value;
    }

    const pending = this.inflight.get(key);
    if (pending) {
      return pending;
    }

    const promise = loader()
      .then((value) => {
        if (this.entries.size >= this.maxEntries) {
          const oldestKey = this.entries.keys().next().value;
          if (oldestKey !== undefined) {
            this.entries.delete(oldestKey);
          }
        }
        this.entries.set(key, {
          value,
          expiresAt: Date.now() + ttlMs,
        });
        return value;
      })
      .finally(() => {
        this.inflight.delete(key);
      });

    this.inflight.set(key, promise);
    return promise;
  }

  invalidate(key: string): void {
    this.entries.delete(key);
  }

  invalidatePrefix(prefix: string): void {
    for (const key of this.entries.keys()) {
      if (key.startsWith(prefix)) {
        this.entries.delete(key);
      }
    }
  }

  clear(): void {
    this.entries.clear();
  }
}
