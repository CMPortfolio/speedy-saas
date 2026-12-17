import { describe, expect, it, vi } from 'vitest';

import { BUSY_MESSAGE } from '@/features/route/messages';
import { createFakeGeocoder, createFakeMatrix } from '@/features/route/providers/fake';
import { haversineMatrix, haversineMeters } from '@/features/route/providers/haversine';
import { LruCache } from '@/features/route/providers/lru';
import {
  createNominatimGeocoder,
  NOMINATIM_USER_AGENT,
} from '@/features/route/providers/nominatim';
import { createOsrmMatrix } from '@/features/route/providers/osrm';
import { createRateQueue } from '@/features/route/providers/rate-queue';

/** A clock the queue can sleep on without real time passing. */
function fakeClock() {
  let t = 1_000_000;
  return {
    now: () => t,
    sleep: async (ms: number) => {
      t += ms;
    },
  };
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const naplesHit = [
  {
    lat: '26.1420',
    lon: '-81.7948',
    display_name: '1200, 5th Avenue South, Naples, Collier County, Florida, 34102, United States',
    address: {
      house_number: '1200',
      road: '5th Avenue South',
      city: 'Naples',
      state: 'Florida',
      'ISO3166-2-lvl4': 'US-FL',
      postcode: '34102',
    },
  },
];

describe('LruCache', () => {
  it('evicts the least recently used entry', () => {
    const c = new LruCache<string, number>(2);
    c.set('a', 1);
    c.set('b', 2);
    expect(c.get('a')).toBe(1); // a is now fresher than b
    c.set('c', 3);
    expect(c.has('b')).toBe(false);
    expect(c.get('a')).toBe(1);
    expect(c.get('c')).toBe(3);
  });
});

describe('createRateQueue', () => {
  it('runs tasks one at a time, at least intervalMs apart', async () => {
    const clock = fakeClock();
    const q = createRateQueue({ intervalMs: 1000, maxPending: 10, ...clock });
    const starts: number[] = [];
    const task = async () => {
      starts.push(clock.now());
      return starts.length;
    };
    const results = await Promise.all([q.run(task), q.run(task), q.run(task)]);
    expect(results.map((r) => r.ok && r.value)).toEqual([1, 2, 3]);
    expect(starts[1]! - starts[0]!).toBeGreaterThanOrEqual(1000);
    expect(starts[2]! - starts[1]!).toBeGreaterThanOrEqual(1000);
  });

  it('says busy instead of queueing past maxPending', async () => {
    const q = createRateQueue({ intervalMs: 1000, maxPending: 2, ...fakeClock() });
    const runs = await Promise.all([1, 2, 3].map(() => q.run(async () => 'x')));
    expect(runs.filter((r) => !r.ok).map((r) => !r.ok && r.error.code)).toEqual(['busy']);
    const busy = runs.find((r) => !r.ok);
    expect(busy && !busy.ok && busy.error.message).toBe(BUSY_MESSAGE);
  });

  it('keeps going after a task throws', async () => {
    const q = createRateQueue({ intervalMs: 10, maxPending: 5, ...fakeClock() });
    const first = await q.run(async () => {
      throw new Error('boom');
    });
    expect(first.ok).toBe(false);
    const second = await q.run(async () => 2);
    expect(second).toEqual({ ok: true, value: 2 });
  });
});

describe('createNominatimGeocoder', () => {
  function setup(fetchImpl: typeof fetch) {
    const clock = fakeClock();
    return createNominatimGeocoder({
      fetch: fetchImpl,
      queue: createRateQueue({ intervalMs: 1000, maxPending: 20, ...clock }),
      cacheSize: 50,
    });
  }

  it('asks Nominatim with the user agent, US only, biased (not bounded) to SWFL', async () => {
    const fetchImpl = vi.fn(async () => json(naplesHit));
    const geocoder = setup(fetchImpl as unknown as typeof fetch);
    const r = await geocoder.geocode('1200 5th Ave S, Naples, FL');
    expect(r).toEqual({
      ok: true,
      value: { lat: 26.142, lon: -81.7948, address: '1200 5th Avenue South, Naples, FL 34102' },
    });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    const u = new URL(url);
    expect(u.origin + u.pathname).toBe('https://nominatim.openstreetmap.org/search');
    expect(u.searchParams.get('q')).toBe('1200 5th Ave S, Naples, FL');
    expect(u.searchParams.get('countrycodes')).toBe('us');
    expect(u.searchParams.get('viewbox')).toBe('-82.4,27.1,-81.2,25.8');
    expect(u.searchParams.get('bounded')).toBe('0');
    expect(u.searchParams.get('limit')).toBe('1');
    expect(new Headers(init.headers).get('user-agent')).toBe(NOMINATIM_USER_AGENT);
    expect(NOMINATIM_USER_AGENT).toBe(
      'NaplesAI-RoutePlanner/1.0 (+https://route-planner.naplesaiagency.com)',
    );
  });

  it('caches by normalised address, so a repeat makes no request', async () => {
    const fetchImpl = vi.fn(async () => json(naplesHit));
    const geocoder = setup(fetchImpl as unknown as typeof fetch);
    await geocoder.geocode('1200 5th Ave S, Naples, FL');
    await geocoder.geocode('  1200 5TH AVE S,   naples, fl ');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('returns null when nothing matches, and caches that too', async () => {
    const fetchImpl = vi.fn(async () => json([]));
    const geocoder = setup(fetchImpl as unknown as typeof fetch);
    expect(await geocoder.geocode('zzz nowhere')).toEqual({ ok: true, value: null });
    await geocoder.geocode('zzz nowhere');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('is an error (not a miss) when Nominatim fails, and does not cache it', async () => {
    const fetchImpl = vi.fn(async () => json({ error: 'x' }, 503));
    const geocoder = setup(fetchImpl as unknown as typeof fetch);
    const r = await geocoder.geocode('1 Main St');
    expect(r.ok).toBe(false);
    await geocoder.geocode('1 Main St');
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('adds the OSM city, state and ZIP to a street-only match typed without a ZIP', async () => {
    const streetOnly = [
      {
        lat: '26.65',
        lon: '-81.98',
        display_name: 'Santa Barbara Boulevard North, Cape Coral, Florida, 33990, United States',
        address: {
          road: 'Santa Barbara Boulevard North',
          city: 'Cape Coral',
          'ISO3166-2-lvl4': 'US-FL',
          postcode: '33990',
        },
      },
    ];
    const geocoder = setup((async () => json(streetOnly)) as unknown as typeof fetch);
    const bare = await geocoder.geocode('400 Santa Barbara Blvd N');
    expect(bare.ok && bare.value?.address).toBe('400 Santa Barbara Blvd N, Cape Coral, FL 33990');
    const withCity = await geocoder.geocode('400 Santa Barbara Blvd N, Cape Coral');
    expect(withCity.ok && withCity.value?.address).toBe(
      '400 Santa Barbara Blvd N, Cape Coral, FL 33990',
    );
    // State typed, ZIP missing: only the ZIP is added.
    const withState = await geocoder.geocode('400 Santa Barbara Blvd N, Cape Coral, FL');
    expect(withState.ok && withState.value?.address).toBe(
      '400 Santa Barbara Blvd N, Cape Coral, FL 33990',
    );
    // A fresh geocoder: the same address in lower case would be a cache hit on the one above.
    const fresh = setup((async () => json(streetOnly)) as unknown as typeof fetch);
    const lowerState = await fresh.geocode('400 Santa Barbara Blvd N, cape coral, fl');
    expect(lowerState.ok && lowerState.value?.address).toBe(
      '400 Santa Barbara Blvd N, cape coral, fl 33990',
    );
  });

  it('shares one request between identical lookups already in flight', async () => {
    const fetchImpl = vi.fn(async () => json(naplesHit));
    const geocoder = setup(fetchImpl as unknown as typeof fetch);
    const [a, b] = await Promise.all([
      geocoder.geocode('1200 5th Ave S, Naples, FL'),
      geocoder.geocode('1200 5TH AVE S,  NAPLES, FL'),
    ]);
    expect(a).toEqual(b);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('keeps the typed address when the match lost the house number (street-only match)', async () => {
    const streetOnly = [
      {
        lat: '26.65',
        lon: '-81.98',
        display_name: 'Santa Barbara Boulevard North, Cape Coral, Florida, 33990, United States',
        address: {
          road: 'Santa Barbara Boulevard North',
          city: 'Cape Coral',
          'ISO3166-2-lvl4': 'US-FL',
          postcode: '33990',
        },
      },
    ];
    const geocoder = setup((async () => json(streetOnly)) as unknown as typeof fetch);
    const r = await geocoder.geocode('400 Santa Barbara Blvd N, Cape Coral, FL 33993');
    expect(r.ok && r.value?.address).toBe('400 Santa Barbara Blvd N, Cape Coral, FL 33993');
    expect(r.ok && r.value?.lat).toBe(26.65);
  });

  it('falls back to display_name when there is no street', async () => {
    const hit = [{ lat: '26.1', lon: '-81.8', display_name: 'Naples Pier, Naples, Florida' }];
    const geocoder = setup((async () => json(hit)) as unknown as typeof fetch);
    const r = await geocoder.geocode('naples pier');
    expect(r.ok && r.value?.address).toBe('Naples Pier, Naples, Florida');
  });
});

describe('createOsrmMatrix', () => {
  const points = [
    { lat: 26.14, lon: -81.79 },
    { lat: 26.64, lon: -81.87 },
  ];

  it('calls the table service with lon,lat pairs and returns seconds and meters', async () => {
    const fetchImpl = vi.fn(async () =>
      json({
        code: 'Ok',
        durations: [
          [0, 2400],
          [2450, 0],
        ],
        distances: [
          [0, 60000],
          [61000, 0],
        ],
      }),
    );
    const osrm = createOsrmMatrix({ fetch: fetchImpl as unknown as typeof fetch });
    const r = await osrm.table(points);
    expect(r).toEqual({
      ok: true,
      value: {
        seconds: [
          [0, 2400],
          [2450, 0],
        ],
        meters: [
          [0, 60000],
          [61000, 0],
        ],
      },
    });
    const [url] = fetchImpl.mock.calls[0] as unknown as [string];
    expect(url).toBe(
      'https://router.project-osrm.org/table/v1/driving/-81.79,26.14;-81.87,26.64?annotations=duration,distance',
    );
  });

  it('is an error on a bad status, a non-Ok code, or a missing cell', async () => {
    const cases = [
      json({}, 500),
      json({ code: 'InvalidQuery' }),
      json({
        code: 'Ok',
        durations: [
          [0, null],
          [1, 0],
        ],
        distances: [
          [0, 1],
          [1, 0],
        ],
      }),
    ];
    for (const res of cases) {
      const osrm = createOsrmMatrix({ fetch: (async () => res) as unknown as typeof fetch });
      expect((await osrm.table(points)).ok).toBe(false);
    }
  });

  it('goes through its own queue and is an error (so the plan estimates) when it is busy', async () => {
    const fetchImpl = vi.fn(async () => json({}, 500));
    const queue = createRateQueue({ intervalMs: 1000, maxPending: 1, ...fakeClock() });
    const osrm = createOsrmMatrix({ fetch: fetchImpl as unknown as typeof fetch, queue });
    const [first, second] = await Promise.all([osrm.table(points), osrm.table(points)]);
    expect(first.ok).toBe(false);
    expect(!second.ok && second.error.code).toBe('busy');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('is an error when the network fails', async () => {
    const osrm = createOsrmMatrix({
      fetch: (async () => {
        throw new TypeError('fetch failed');
      }) as unknown as typeof fetch,
    });
    expect((await osrm.table(points)).ok).toBe(false);
  });
});

describe('haversine fallback', () => {
  it('Naples to Fort Myers is about 34 straight-line miles', () => {
    const m = haversineMeters({ lat: 26.142, lon: -81.795 }, { lat: 26.6406, lon: -81.8723 });
    expect(m / 1609.344).toBeGreaterThan(33);
    expect(m / 1609.344).toBeLessThan(36);
  });

  it('scales by 1.35 for roads and drives it at 35 mph', async () => {
    const a = { lat: 26.142, lon: -81.795 };
    const b = { lat: 26.6406, lon: -81.8723 };
    const r = await haversineMatrix().table([a, b]);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const meters = haversineMeters(a, b) * 1.35;
    expect(r.value.meters[0]![1]).toBeCloseTo(meters, 3);
    expect(r.value.seconds[0]![1]).toBeCloseTo(meters / ((35 * 1609.344) / 3600), 3);
    expect(r.value.seconds[0]![0]).toBe(0);
  });
});

describe('fake providers', () => {
  it('are deterministic, stay in SWFL and never match "nowhere"', async () => {
    const g = createFakeGeocoder();
    const a = await g.geocode('12 Pine Rd');
    const b = await g.geocode('12 Pine Rd');
    expect(a).toEqual(b);
    expect(a.ok && a.value!.lat).toBeGreaterThan(25.8);
    expect(a.ok && a.value!.lat).toBeLessThan(27.1);
    expect(await g.geocode('1 Nowhere Lane')).toEqual({ ok: true, value: null });
  });

  it('fake matrix gives a full square matrix', async () => {
    const r = await createFakeMatrix().table([
      { lat: 26.1, lon: -81.8 },
      { lat: 26.5, lon: -81.9 },
      { lat: 26.3, lon: -81.7 },
    ]);
    expect(r.ok && r.value.seconds.length).toBe(3);
    expect(r.ok && r.value.seconds.every((row) => row.length === 3)).toBe(true);
  });
});
