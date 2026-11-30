import { describe, expect, it } from 'vitest';

import {
  MAX_PIN_FAILURES,
  pinToken,
  tokenMatches,
  tryPin,
} from '../../src/features/jobs/share-pin';

const now = new Date('2026-11-30T12:00:00Z');

describe('tryPin', () => {
  it('opens with the right PIN, spaces and dashes ignored', () => {
    expect(tryPin({ pin: '0427', failures: 0, lockedUntil: null }, ' 04-27 ', now)).toEqual({
      result: 'ok',
    });
  });

  it('counts a wrong PIN', () => {
    expect(tryPin({ pin: '0427', failures: 2, lockedUntil: null }, '1111', now)).toEqual({
      result: 'wrong',
      failures: 3,
      lockedUntil: null,
    });
  });

  it('refuses a short or long PIN as wrong', () => {
    expect(tryPin({ pin: '0427', failures: 0, lockedUntil: null }, '042', now).result).toBe(
      'wrong',
    );
    expect(tryPin({ pin: '0427', failures: 0, lockedUntil: null }, '04270', now).result).toBe(
      'wrong',
    );
  });

  it('locks for 15 minutes on the 10th wrong try', () => {
    const r = tryPin({ pin: '0427', failures: MAX_PIN_FAILURES - 1, lockedUntil: null }, '1', now);
    expect(r).toEqual({ result: 'wrong', failures: 0, lockedUntil: '2026-11-30T12:15:00.000Z' });
  });

  it('refuses even the right PIN while locked, and opens after the lock', () => {
    const locked = { pin: '0427', failures: 0, lockedUntil: '2026-11-30T12:15:00.000Z' };
    expect(tryPin(locked, '0427', now).result).toBe('locked');
    expect(tryPin(locked, '0427', new Date('2026-11-30T12:16:00Z')).result).toBe('ok');
  });
});

describe('unlock cookie', () => {
  it('matches only the same slug and PIN', () => {
    const token = pinToken('abcDEF1234567890', '0427');
    expect(tokenMatches(token, 'abcDEF1234567890', '0427')).toBe(true);
    expect(tokenMatches(token, 'abcDEF1234567890', '0428')).toBe(false);
    expect(tokenMatches(token, 'zzzDEF1234567890', '0427')).toBe(false);
    expect(tokenMatches(undefined, 'abcDEF1234567890', '0427')).toBe(false);
    expect(token).not.toContain('0427');
  });
});
