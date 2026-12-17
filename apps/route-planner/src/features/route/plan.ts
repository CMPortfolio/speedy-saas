import { err, ok, type AppError, type Result } from '@speedy/lib/result';
import { z } from 'zod';

import { cell, routeCost, solveRoute } from './held-karp';
import { MAX_ADDRESS_LENGTH, MAX_STOPS } from './parse-stops';
import { haversineMeters } from './providers/haversine';
import type { Geocoder, LatLon, Matrix, MatrixProvider, Place } from './providers/types';
import type { Totals } from './savings';

/**
 * The plan: geocode every address, measure the drives, find the fastest order. Pure apart from
 * the injected providers, so tests never touch OpenStreetMap or OSRM.
 */
export const NOT_FOUND_MESSAGE = "We couldn't find this address. Check it and try again.";
/** A point farther than this from the main group of points is treated as a wrong match. */
export const MAX_DISTANCE_METERS = 150 * 1609.344;
/** Keep the typed order unless the best saves at least this much. */
export const KEEP_TYPED_SECONDS = 60;
export const BUSY_MESSAGE = 'Lots of routes are being planned right now. Try again in a minute.';

const address = z.string().trim().min(1).max(MAX_ADDRESS_LENGTH);

export const planInputSchema = z.object({
  start: z
    .string()
    .trim()
    .max(MAX_ADDRESS_LENGTH)
    .optional()
    .transform((v) => (v ? v : undefined)),
  stops: z.array(address).min(1).max(MAX_STOPS),
  returnToStart: z.boolean().default(false),
});
export interface PlanInput {
  start?: string | undefined;
  stops: string[];
  returnToStart: boolean;
}

export interface PlanDeps {
  geocoder: Geocoder;
  matrix: MatrixProvider;
  /** Used when `matrix` fails; its numbers are shown as "estimated". */
  fallback: MatrixProvider;
}

export interface ResolvedPoint extends Place {
  /** Index into the typed stops, or null for a typed "Starting from" address. */
  stopIndex: number | null;
}

export interface Leg extends Totals {
  from: number;
  to: number;
}

export interface PlanData {
  /** Indexes into `resolved`, starting at 0 (the start); ends at 0 for a round trip. */
  order: number[];
  legs: Leg[];
  totals: Totals;
  /** The same trip in the order the owner typed it. */
  typedTotals: Totals;
  /** True when drive times are the straight-line estimate, not real roads. */
  estimated: boolean;
  /** Point 0 is the start (typed start, or the first stop), then the other stops as typed. */
  resolved: ResolvedPoint[];
}

export interface PlanError {
  code: 'not_found' | 'busy' | 'provider_failed';
  message: string;
  /** Stops (typed indexes) that could not be found. */
  badIndexes?: number[];
  /** The "Starting from" address could not be found. */
  badStart?: boolean;
}

interface Wanted {
  query: string;
  stopIndex: number | null;
}

function wantedPoints(input: PlanInput): Wanted[] {
  const stops = input.stops.map((query, stopIndex) => ({ query, stopIndex }));
  return input.start ? [{ query: input.start, stopIndex: null }, ...stops] : stops;
}

async function geocodeAll(
  wanted: Wanted[],
  geocoder: Geocoder,
): Promise<Result<ResolvedPoint[], PlanError>> {
  const results = await Promise.all(wanted.map((w) => geocoder.geocode(w.query)));
  const failure = results.find((r): r is { ok: false; error: AppError } => !r.ok);
  if (failure) {
    return failure.error.code === 'busy'
      ? err({ code: 'busy', message: BUSY_MESSAGE })
      : err({ code: 'provider_failed', message: 'We could not look up addresses right now.' });
  }
  const places = results.map((r) => (r.ok ? r.value : null));
  const missing = wanted.filter((_, i) => places[i] === null);
  if (missing.length) return err(notFound(missing));
  const points = wanted.flatMap((w, i) => {
    const place = places[i];
    return place ? [{ ...place, stopIndex: w.stopIndex }] : [];
  });
  const far = outliers(points);
  return far.length ? err(notFound(far)) : ok(points);
}

const near = (a: LatLon, b: LatLon) => haversineMeters(a, b) <= MAX_DISTANCE_METERS;

/**
 * A match far from the others is almost always the wrong place with the same street name.
 * The reference is the point with the most others within 150 miles (the earliest on a tie),
 * so a wrong start is flagged instead of every correct stop.
 */
function outliers<P extends LatLon>(points: P[]): P[] {
  let reference = points[0];
  let best = -1;
  for (const p of points) {
    const count = points.filter((q) => near(p, q)).length;
    if (count > best) {
      best = count;
      reference = p;
    }
  }
  return reference ? points.filter((p) => !near(reference, p)) : [];
}

function notFound(points: { stopIndex: number | null }[]): PlanError {
  const badIndexes = points.flatMap((p) => (p.stopIndex === null ? [] : [p.stopIndex]));
  const badStart = points.some((p) => p.stopIndex === null);
  return {
    code: 'not_found',
    message: NOT_FOUND_MESSAGE,
    badIndexes,
    ...(badStart ? { badStart } : {}),
  };
}

async function measure(
  points: ResolvedPoint[],
  deps: PlanDeps,
): Promise<{ matrix: Matrix; estimated: boolean }> {
  if (points.length === 1) return { matrix: { seconds: [[0]], meters: [[0]] }, estimated: false };
  const real = await deps.matrix.table(points);
  if (real.ok) return { matrix: real.value, estimated: false };
  const guess = await deps.fallback.table(points);
  if (!guess.ok) throw new Error('fallback matrix failed');
  return { matrix: guess.value, estimated: true };
}

function totalsOf(matrix: Matrix, order: number[]): Totals {
  return { seconds: routeCost(matrix.seconds, order), meters: routeCost(matrix.meters, order) };
}

export async function planRoute(
  input: PlanInput,
  deps: PlanDeps,
): Promise<Result<PlanData, PlanError>> {
  const resolved = await geocodeAll(wantedPoints(input), deps.geocoder);
  if (!resolved.ok) return resolved;
  const points = resolved.value;
  const { matrix, estimated } = await measure(points, deps);

  const best = solveRoute(matrix.seconds, { returnToStart: input.returnToStart });
  const typed = points.map((_, i) => i);
  if (input.returnToStart && points.length > 1) typed.push(0);
  // Under a minute better isn't worth reshuffling the owner's day: keep the order they typed.
  const keepTyped = routeCost(matrix.seconds, typed) - best.cost < KEEP_TYPED_SECONDS;
  const order = keepTyped ? typed : best.order;

  const legs = order.slice(1).map((to, i) => {
    const from = order[i] ?? 0;
    return {
      from,
      to,
      seconds: cell(matrix.seconds, from, to),
      meters: cell(matrix.meters, from, to),
    };
  });
  return ok({
    order,
    legs,
    totals: totalsOf(matrix, order),
    typedTotals: totalsOf(matrix, typed),
    estimated,
    resolved: points,
  });
}
