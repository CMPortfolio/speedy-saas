import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { buildMapsUrl, buildMapsUrls, MAX_WAYPOINTS } from '@/features/route/maps-url';
import { TEMPLATE_CSV } from '@/features/route/parse-stops';
import { computeSavings, DEFAULT_GAS } from '@/features/route/savings';

describe('buildMapsUrl', () => {
  it('builds origin, destination, waypoints and travel mode', () => {
    const { url, endsEarly } = buildMapsUrl(['A St, Naples', 'B & C Rd', 'D/E Ave', 'F Blvd']);
    expect(endsEarly).toBe(false);
    const u = new URL(url);
    expect(`${u.origin}${u.pathname}`).toBe('https://www.google.com/maps/dir/');
    expect(u.searchParams.get('api')).toBe('1');
    expect(u.searchParams.get('origin')).toBe('A St, Naples');
    expect(u.searchParams.get('destination')).toBe('F Blvd');
    expect(u.searchParams.get('waypoints')).toBe('B & C Rd|D/E Ave');
    expect(u.searchParams.get('travelmode')).toBe('driving');
    expect(url).toContain('waypoints=B%20%26%20C%20Rd%7CD%2FE%20Ave');
  });

  it('one point: destination only, Maps starts from where the phone is', () => {
    const u = new URL(buildMapsUrl(['A St']).url);
    expect(u.searchParams.has('origin')).toBe(false);
    expect(u.searchParams.get('destination')).toBe('A St');
  });

  it('two points: no waypoints parameter', () => {
    const u = new URL(buildMapsUrl(['A', 'B']).url);
    expect(u.searchParams.has('waypoints')).toBe(false);
  });

  it('start plus 10 stops fits: 9 waypoints', () => {
    const points = Array.from({ length: 11 }, (_, i) => `P${i}`);
    const { url, endsEarly } = buildMapsUrl(points);
    expect(endsEarly).toBe(false);
    expect(new URL(url).searchParams.get('waypoints')!.split('|')).toHaveLength(MAX_WAYPOINTS);
  });

  it('a round trip that needs 10 waypoints ends at the last stop instead', () => {
    const points = [...Array.from({ length: 11 }, (_, i) => `P${i}`), 'P0'];
    const { url, endsEarly } = buildMapsUrl(points);
    expect(endsEarly).toBe(true);
    const u = new URL(url);
    expect(u.searchParams.get('destination')).toBe('P10');
    expect(u.searchParams.get('waypoints')!.split('|')).toHaveLength(9);
  });

  it('a round trip that fits keeps the start as destination', () => {
    const u = new URL(buildMapsUrl(['S', 'A', 'B', 'S']).url);
    expect(u.searchParams.get('destination')).toBe('S');
    expect(u.searchParams.get('waypoints')).toBe('A|B');
  });
});

describe('buildMapsUrls (parts for phone browsers, 3 waypoints each)', () => {
  const parse = (url: string) => {
    const u = new URL(url);
    return {
      origin: u.searchParams.get('origin'),
      destination: u.searchParams.get('destination'),
      waypoints: u.searchParams.get('waypoints')?.split('|') ?? [],
    };
  };

  it('start plus 10 stops: 3 parts that chain end to start and cover every point once', () => {
    const points = Array.from({ length: 11 }, (_, i) => `P${i}`);
    const parts = buildMapsUrls(points).map(parse);
    expect(parts).toHaveLength(3);
    for (const part of parts) expect(part.waypoints.length).toBeLessThanOrEqual(3);
    for (let i = 1; i < parts.length; i += 1) {
      expect(parts[i]!.origin).toBe(parts[i - 1]!.destination);
    }
    const visited = parts.flatMap((p, i) => [
      ...(i === 0 ? [p.origin] : []),
      ...p.waypoints,
      p.destination,
    ]);
    expect(visited).toEqual(points);
  });

  it('a round trip ends the last part back at the start', () => {
    const points = [...Array.from({ length: 8 }, (_, i) => `P${i}`), 'P0'];
    const parts = buildMapsUrls(points).map(parse);
    expect(parts.at(-1)!.destination).toBe('P0');
  });

  it('a route that fits is one part, the same as the full link with that limit', () => {
    expect(buildMapsUrls(['A', 'B', 'C', 'D', 'E'])).toHaveLength(1);
    expect(buildMapsUrls(['A'])).toHaveLength(1);
    expect(buildMapsUrls(['A', 'B', 'C', 'D', 'E', 'F'], 4)).toHaveLength(1);
  });
});

describe('computeSavings', () => {
  it('uses 15 mpg and $3.20 a gallon by default', () => {
    expect(DEFAULT_GAS).toEqual({ mpg: 15, pricePerGallon: 3.2 });
    // 30 miles saved = 2 gallons = $6.40; 20 minutes saved.
    const s = computeSavings(
      { seconds: 3600, meters: 1609.344 * 2 },
      { seconds: 4800, meters: 1609.344 * 32 },
    );
    expect(s.minutesSaved).toBe(20);
    expect(s.milesSaved).toBe(30);
    expect(s.gasSavedUsd).toBe(6.4);
    expect(s.alreadyFastest).toBe(false);
  });

  it('takes edited gas math', () => {
    const s = computeSavings(
      { seconds: 0, meters: 0 },
      { seconds: 600, meters: 1609.344 * 20 },
      { mpg: 20, pricePerGallon: 4 },
    );
    expect(s.gasSavedUsd).toBe(4);
  });

  it('says the typed order was already fastest when under a minute is saved', () => {
    const s = computeSavings({ seconds: 1000, meters: 9000 }, { seconds: 1020, meters: 9100 });
    expect(s.alreadyFastest).toBe(true);
    expect(s.minutesSaved).toBe(0);
  });

  it('never goes negative and survives a zero or bad mpg', () => {
    const s = computeSavings(
      { seconds: 900, meters: 9000 },
      { seconds: 800, meters: 8000 },
      {
        mpg: 0,
        pricePerGallon: 3,
      },
    );
    expect(s.minutesSaved).toBe(0);
    expect(s.milesSaved).toBe(0);
    expect(s.gasSavedUsd).toBe(0);
  });
});

describe('template file', () => {
  it('public/route-planner-template.csv matches TEMPLATE_CSV', () => {
    const file = readFileSync(
      new URL('../../public/route-planner-template.csv', import.meta.url),
      'utf8',
    );
    expect(file).toBe(TEMPLATE_CSV);
  });
});
