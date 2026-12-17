import { appError, err, ok } from '@speedy/lib/result';
import { describe, expect, it, vi } from 'vitest';

import { planInputSchema, planRoute, type PlanDeps } from '@/features/route/plan';
import { createFakeGeocoder, createFakeMatrix } from '@/features/route/providers/fake';
import type { MatrixProvider } from '@/features/route/providers/types';

const fakeDeps = (over: Partial<PlanDeps> = {}): PlanDeps => ({
  geocoder: createFakeGeocoder(),
  matrix: createFakeMatrix(),
  fallback: createFakeMatrix(),
  ...over,
});

describe('planInputSchema', () => {
  it('trims, treats a blank start as none, defaults returnToStart', () => {
    const parsed = planInputSchema.parse({ start: '  ', stops: [' a '] });
    expect(parsed).toEqual({ start: undefined, stops: ['a'], returnToStart: false });
  });

  it('rejects 0 or 11 stops, blank stops and addresses over 200 characters', () => {
    expect(planInputSchema.safeParse({ stops: [] }).success).toBe(false);
    expect(planInputSchema.safeParse({ stops: Array(11).fill('a') }).success).toBe(false);
    expect(planInputSchema.safeParse({ stops: ['a', ' '] }).success).toBe(false);
    expect(planInputSchema.safeParse({ stops: ['x'.repeat(201)] }).success).toBe(false);
    expect(planInputSchema.safeParse({ start: 'x'.repeat(201), stops: ['a'] }).success).toBe(false);
  });
});

describe('planRoute', () => {
  it('reorders a zig-zag typed order and reports savings data', async () => {
    // Typed: Naples -> Fort Myers -> Bonita -> Cape Coral -> Estero (zig-zag).
    const r = await planRoute(
      {
        stops: [
          'Naples shop',
          'Fort Myers job',
          'Bonita Springs job',
          'Cape Coral job',
          'Estero job',
        ],
        returnToStart: false,
      },
      fakeDeps(),
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const d = r.value;
    expect(d.order[0]).toBe(0);
    // Fastest from Naples heads north: Bonita, Estero, then Cape Coral before Fort Myers
    // (Estero -> Cape Coral -> Fort Myers is ~32 km straight line, the other way ~35 km).
    expect(d.order.map((i) => d.resolved[i]!.stopIndex)).toEqual([0, 2, 4, 3, 1]);
    expect(d.legs).toHaveLength(4);
    expect(d.totals.seconds).toBeLessThan(d.typedTotals.seconds);
    expect(d.totals.seconds).toBeCloseTo(
      d.legs.reduce((s, l) => s + l.seconds, 0),
      6,
    );
    expect(d.estimated).toBe(false);
  });

  it('a typed start is point 0 and is not a stop', async () => {
    const r = await planRoute(
      { start: 'Naples shop', stops: ['Fort Myers job', 'Estero job'], returnToStart: true },
      fakeDeps(),
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.resolved[0]!.stopIndex).toBeNull();
    // A round trip costs the same either way on this symmetric matrix, so the typed order stays.
    expect(r.value.order).toEqual([0, 1, 2, 0]);
    expect(r.value.legs).toHaveLength(3);
  });

  it('one stop and no start: no legs, no matrix call', async () => {
    const table = vi.fn();
    const r = await planRoute(
      { stops: ['Naples shop'], returnToStart: false },
      fakeDeps({ matrix: { table } as unknown as MatrixProvider }),
    );
    expect(r.ok && r.value.order).toEqual([0]);
    expect(r.ok && r.value.legs).toEqual([]);
    expect(table).not.toHaveBeenCalled();
  });

  it('names every address it could not find, start included, and makes no plan', async () => {
    const r = await planRoute(
      {
        start: 'nowhere 1',
        stops: ['Naples shop', 'nowhere 2', 'Estero job', 'nowhere 3'],
        returnToStart: false,
      },
      fakeDeps(),
    );
    expect(r).toEqual({
      ok: false,
      error: {
        code: 'not_found',
        message: "We couldn't find this address. Check it and try again.",
        badIndexes: [1, 3],
        badStart: true,
      },
    });
  });

  it('falls back to the straight-line estimate when the matrix provider fails', async () => {
    const failing: MatrixProvider = { table: async () => err(appError('network', 'down')) };
    const r = await planRoute(
      { stops: ['Naples shop', 'Fort Myers job', 'Estero job'], returnToStart: false },
      fakeDeps({ matrix: failing }),
    );
    expect(r.ok && r.value.estimated).toBe(true);
  });

  it('a geocoder outage or busy queue is an error, not a "not found"', async () => {
    const busy = { geocode: async () => err(appError('busy', 'busy')) };
    const r = await planRoute(
      { stops: ['a', 'b'], returnToStart: false },
      fakeDeps({ geocoder: busy }),
    );
    expect(!r.ok && r.error.code).toBe('busy');
    const down = { geocode: async () => err(appError('geocoder_failed', 'x')) };
    const r2 = await planRoute(
      { stops: ['a'], returnToStart: false },
      fakeDeps({ geocoder: down }),
    );
    expect(!r2.ok && r2.error.code).toBe('provider_failed');
  });

  it('resolved points carry the provider address for the Maps link', async () => {
    const geocoder = {
      geocode: async (q: string) => ok({ lat: 26, lon: -81.8, address: `R:${q}` }),
    };
    const r = await planRoute({ stops: ['a', 'b'], returnToStart: false }, fakeDeps({ geocoder }));
    expect(r.ok && r.value.resolved.map((p) => p.address)).toEqual(['R:a', 'R:b']);
  });
});

describe('planRoute: wrong matches and near-ties', () => {
  it('flags a stop more than 150 miles from the start as not found (a wrong match)', async () => {
    const spots: Record<string, { lat: number; lon: number }> = {
      home: { lat: 26.142, lon: -81.795 }, // Naples
      near: { lat: 26.64, lon: -81.872 }, // Fort Myers, ~35 mi
      far: { lat: 30.332, lon: -81.656 }, // Jacksonville, ~290 mi
    };
    const geocoder = {
      geocode: async (q: string) => ok({ ...spots[q]!, address: q }),
    };
    const r = await planRoute(
      { start: 'home', stops: ['near', 'far'], returnToStart: false },
      fakeDeps({ geocoder }),
    );
    expect(r).toEqual({
      ok: false,
      error: {
        code: 'not_found',
        message: "We couldn't find this address. Check it and try again.",
        badIndexes: [1],
      },
    });
  });

  it('a far-off start is the wrong match when the stops agree with each other', async () => {
    const spots: Record<string, { lat: number; lon: number }> = {
      jax: { lat: 30.332, lon: -81.656 }, // Jacksonville
      naples: { lat: 26.142, lon: -81.795 },
      fortmyers: { lat: 26.64, lon: -81.872 },
    };
    const geocoder = { geocode: async (q: string) => ok({ ...spots[q]!, address: q }) };
    const r = await planRoute(
      { start: 'jax', stops: ['naples', 'fortmyers'], returnToStart: false },
      fakeDeps({ geocoder }),
    );
    expect(r).toEqual({
      ok: false,
      error: {
        code: 'not_found',
        message: "We couldn't find this address. Check it and try again.",
        badIndexes: [],
        badStart: true,
      },
    });
  });

  it('with no typed start, a far first stop is flagged instead of the rest', async () => {
    const spots: Record<string, { lat: number; lon: number }> = {
      jax: { lat: 30.332, lon: -81.656 },
      naples: { lat: 26.142, lon: -81.795 },
      fortmyers: { lat: 26.64, lon: -81.872 },
    };
    const geocoder = { geocode: async (q: string) => ok({ ...spots[q]!, address: q }) };
    const r = await planRoute(
      { stops: ['jax', 'naples', 'fortmyers'], returnToStart: false },
      fakeDeps({ geocoder }),
    );
    expect(!r.ok && r.error.badIndexes).toEqual([0]);
  });

  it('keeps the typed order when it is within a minute of the best', async () => {
    // Typed 0 -> 1 -> 2 costs 30 s more than the best, 0 -> 2 -> 1.
    const seconds = [
      [0, 100, 100],
      [100, 0, 30],
      [100, 0, 0],
    ];
    const matrix: MatrixProvider = { table: async () => ok({ seconds, meters: seconds }) };
    const r = await planRoute(
      { stops: ['Naples shop', 'Estero job', 'Fort Myers job'], returnToStart: false },
      fakeDeps({ matrix }),
    );
    expect(r.ok && r.value.order).toEqual([0, 1, 2]);
    expect(r.ok && r.value.totals).toEqual(r.ok && r.value.typedTotals);
  });

  it('still reorders when the typed order is a minute or more slower', async () => {
    const seconds = [
      [0, 100, 100],
      [100, 0, 60],
      [100, 0, 0],
    ];
    const matrix: MatrixProvider = { table: async () => ok({ seconds, meters: seconds }) };
    const r = await planRoute(
      { stops: ['Naples shop', 'Estero job', 'Fort Myers job'], returnToStart: false },
      fakeDeps({ matrix }),
    );
    expect(r.ok && r.value.order).toEqual([0, 2, 1]);
  });
});
