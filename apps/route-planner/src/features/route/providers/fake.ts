import { ok } from '@speedy/lib/result';

import { haversineMatrix } from './haversine';
import type { Geocoder, MatrixProvider, Place } from './types';

/**
 * Made-up places and drive times for tests and `ROUTE_PROVIDERS=fake`. Never leaves the
 * process. Known test addresses get fixed spots; anything else is hashed into the SWFL box.
 * Places come back as typed, except "HQ", which is found as "Naples shop" (to show
 * "Found as"). Any address containing "nowhere" is not found.
 */
const KNOWN: Record<string, { lat: number; lon: number }> = {
  'naples shop': { lat: 26.142, lon: -81.795 },
  hq: { lat: 26.142, lon: -81.795 },
  'fort myers job': { lat: 26.64, lon: -81.872 },
  'bonita springs job': { lat: 26.339, lon: -81.778 },
  'estero job': { lat: 26.438, lon: -81.807 },
  'cape coral job': { lat: 26.563, lon: -81.95 },
};

const ALIASES: Record<string, string> = { hq: 'Naples shop' };

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 2 ** 32;
}

export function createFakeGeocoder(): Geocoder {
  return {
    async geocode(query) {
      const key = query.trim().toLowerCase();
      if (key.includes('nowhere')) return ok(null);
      const known = KNOWN[key];
      const spot = known ?? { lat: 26.0 + hash(key) * 0.7, lon: -81.95 + hash(`${key}#`) * 0.3 };
      const place: Place = { ...spot, address: ALIASES[key] ?? query.trim() };
      return ok(place);
    },
  };
}

export function createFakeMatrix(): MatrixProvider {
  return haversineMatrix();
}
