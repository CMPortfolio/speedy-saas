import { describe, expect, it } from 'vitest';

import { createRateLimiter } from './rate-limit';

const WINDOW_MS = 60_000;

describe('createRateLimiter', () => {
  it('allows up to the limit in one window, then refuses', () => {
    const now = 1_000;
    const limiter = createRateLimiter({ limit: 2, windowMs: WINDOW_MS, now: () => now });

    const results = [limiter.take('a'), limiter.take('a'), limiter.take('a')];

    expect(results).toEqual([true, true, false]);
  });

  it('counts each key on its own', () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: WINDOW_MS, now: () => 0 });

    expect(limiter.take('a')).toBe(true);
    expect(limiter.take('b')).toBe(true);
    expect(limiter.take('a')).toBe(false);
  });

  it('allows the key again once the window has passed', () => {
    let now = 0;
    const limiter = createRateLimiter({ limit: 1, windowMs: WINDOW_MS, now: () => now });
    limiter.take('a');

    now = WINDOW_MS;

    expect(limiter.take('a')).toBe(true);
  });

  it('forgets old keys so memory stays small', () => {
    let now = 0;
    const limiter = createRateLimiter({ limit: 1, windowMs: WINDOW_MS, now: () => now });
    for (let i = 0; i < 50; i += 1) limiter.take(`key-${i}`);

    now = WINDOW_MS * 2;
    limiter.take('fresh');

    expect(limiter.size()).toBe(1);
  });

  it('refuses new keys once it tracks the most it may, so memory stays bounded', () => {
    const limiter = createRateLimiter({ limit: 5, windowMs: WINDOW_MS, maxKeys: 2, now: () => 0 });
    limiter.take('a');
    limiter.take('b');

    const results = [limiter.take('c'), limiter.take('a')];

    expect(results).toEqual([false, true]);
    expect(limiter.size()).toBe(2);
  });
});
