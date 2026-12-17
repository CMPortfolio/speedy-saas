/**
 * In-memory fixed-window limit: `limit` plans per key per window. One process, so it resets on
 * deploy; fine for an MVP with no database. Never holds more than `maxKeys` windows: expired
 * windows are pruned first, then the oldest are evicted, so a flood of keys can't grow memory.
 */
export interface RateLimiterOptions {
  limit: number;
  windowMs: number;
  now?: () => number;
  /** Default 10 000. */
  maxKeys?: number;
}

export interface RateLimiter {
  /** Counts one use. False when the key is over its limit for this window. */
  take(key: string): boolean;
  /** Keys currently held (for tests). */
  size(): number;
}

export function createRateLimiter(options: RateLimiterOptions): RateLimiter {
  const now = options.now ?? Date.now;
  const maxKeys = options.maxKeys ?? 10_000;
  // Map keeps insertion order, so the first key is the oldest window.
  const windows = new Map<string, { count: number; resetAt: number }>();

  const makeRoom = (t: number) => {
    for (const [key, w] of windows) if (w.resetAt <= t) windows.delete(key);
    while (windows.size >= maxKeys) {
      const oldest = windows.keys().next();
      if (oldest.done) break;
      windows.delete(oldest.value);
    }
  };

  return {
    take(key) {
      const t = now();
      const w = windows.get(key);
      if (w && w.resetAt > t) {
        if (w.count >= options.limit) return false;
        w.count += 1;
        return true;
      }
      windows.delete(key);
      if (windows.size >= maxKeys) makeRoom(t);
      windows.set(key, { count: 1, resetAt: t + options.windowMs });
      return true;
    },
    size: () => windows.size,
  };
}
