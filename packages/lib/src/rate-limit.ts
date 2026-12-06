export type RateLimiterOptions = {
  /** How many tries one key gets in a window. */
  limit: number;
  windowMs: number;
  /** The most keys tracked at once. A new key past this is refused. Default 10,000. */
  maxKeys?: number;
  /** Clock, for tests. Defaults to Date.now. */
  now?: () => number;
};

export type RateLimiter = {
  /** Count one try for `key`. False when the key is over its limit for this window. */
  take: (key: string) => boolean;
  /** How many keys are being tracked. For tests. */
  size: () => number;
};

type Window = { startedAt: number; count: number };

const DEFAULT_MAX_KEYS = 10_000;

/**
 * A fixed-window limiter kept in this server process. Each tool runs as one Railway service, so
 * this is enough to stop one address hammering a public form. It is not shared between
 * processes and resets on deploy; anything that needs a hard limit belongs in the database.
 */
export const createRateLimiter = ({
  limit,
  windowMs,
  maxKeys = DEFAULT_MAX_KEYS,
  now = Date.now,
}: RateLimiterOptions): RateLimiter => {
  const windows = new Map<string, Window>();

  const forgetExpired = (at: number): void => {
    for (const [key, window] of windows) {
      if (at - window.startedAt >= windowMs) windows.delete(key);
    }
  };

  const take = (key: string): boolean => {
    const at = now();
    forgetExpired(at);
    const current = windows.get(key);
    if (!current) {
      // Full of live keys: refuse rather than grow, so made-up keys cannot use up memory.
      if (windows.size >= maxKeys) return false;
      windows.set(key, { startedAt: at, count: 1 });
      return true;
    }
    if (current.count >= limit) return false;
    windows.set(key, { startedAt: current.startedAt, count: current.count + 1 });
    return true;
  };

  return { take, size: () => windows.size };
};
