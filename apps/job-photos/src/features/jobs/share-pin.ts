import { createHash, timingSafeEqual } from 'node:crypto';

/** Wrong tries allowed before a share link locks for a while. */
export const MAX_PIN_FAILURES = 10;
export const PIN_LOCK_MINUTES = 15;
/** How long a customer stays unlocked on their phone. Matches the 30-day anonymous expiry. */
export const PIN_COOKIE_MAX_AGE = 30 * 24 * 60 * 60;

export function pinCookieName(slug: string): string {
  return `jp_pin_${slug}`;
}

/** What the unlock cookie holds: a hash of the slug and PIN, never the PIN itself. */
export function pinToken(slug: string, pin: string): string {
  return createHash('sha256').update(`${slug}:${pin}`).digest('hex');
}

/** Constant-time check that a cookie value unlocks this job. */
export function tokenMatches(cookieValue: string | undefined, slug: string, pin: string): boolean {
  if (!cookieValue) return false;
  const expected = Buffer.from(pinToken(slug, pin));
  const given = Buffer.from(cookieValue);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export interface PinState {
  pin: string;
  failures: number;
  lockedUntil: string | null;
}

export type PinTry =
  | { result: 'ok' }
  | { result: 'locked'; until: string }
  | { result: 'wrong'; failures: number; lockedUntil: string | null };

/**
 * One typed PIN against the job's PIN. Pure, so the lockout rules are unit-tested. A locked job
 * refuses every try until the lock passes; the 10th wrong try locks it for 15 minutes and resets
 * the count.
 */
export function tryPin(state: PinState, typed: string, now: Date = new Date()): PinTry {
  if (state.lockedUntil && new Date(state.lockedUntil) > now) {
    return { result: 'locked', until: state.lockedUntil };
  }
  const clean = typed.replace(/\D/g, '');
  const given = Buffer.from(clean.padEnd(4, 'x').slice(0, 8));
  const expected = Buffer.from(state.pin.padEnd(4, 'x'));
  const ok =
    clean.length === 4 && given.length === expected.length && timingSafeEqual(given, expected);
  if (ok) return { result: 'ok' };
  const failures = state.failures + 1;
  if (failures >= MAX_PIN_FAILURES) {
    const until = new Date(now.getTime() + PIN_LOCK_MINUTES * 60_000).toISOString();
    return { result: 'wrong', failures: 0, lockedUntil: until };
  }
  return { result: 'wrong', failures, lockedUntil: null };
}
