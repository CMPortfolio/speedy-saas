/**
 * In-memory fixed-window limit: `limit` plans per key per window. One process, so it resets on
 * deploy; fine for an MVP with no database.
 */
export interface RateLimiterOptions {
  limit: number;
  windowMs: number;
  now?: () => number;
}

export interface RateLimiter {
  /** Counts one use. False when the key is over its limit for this window. */
  take(key: string): boolean;
}

const PRUNE_AT = 5000;

export function createRateLimiter(options: RateLimiterOptions): RateLimiter {
  const now = options.now ?? Date.now;
  const windows = new Map<string, { count: number; resetAt: number }>();

  const prune = (t: number) => {
    for (const [key, w] of windows) if (w.resetAt <= t) windows.delete(key);
  };

  return {
    take(key) {
      const t = now();
      if (windows.size > PRUNE_AT) prune(t);
      const w = windows.get(key);
      if (!w || w.resetAt <= t) {
        windows.set(key, { count: 1, resetAt: t + options.windowMs });
        return true;
      }
      if (w.count >= options.limit) return false;
      w.count += 1;
      return true;
    },
  };
}
