import { ok } from '@speedy/lib/result';

import type { LatLon, MatrixProvider } from './types';

/** Fallback when OSRM fails: straight-line × 1.35 for roads, driven at 35 mph. */
export const ROAD_FACTOR = 1.35;
export const FALLBACK_MPH = 35;
const EARTH_RADIUS_M = 6_371_008.8;
const METERS_PER_SECOND = (FALLBACK_MPH * 1609.344) / 3600;

const rad = (deg: number) => (deg * Math.PI) / 180;

export function haversineMeters(a: LatLon, b: LatLon): number {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function haversineMatrix(): MatrixProvider {
  return {
    async table(points) {
      const meters = points.map((a) => points.map((b) => haversineMeters(a, b) * ROAD_FACTOR));
      const seconds = meters.map((row) => row.map((m) => m / METERS_PER_SECOND));
      return ok({ seconds, meters });
    },
  };
}
