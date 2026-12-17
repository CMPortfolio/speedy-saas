import { appError, err, ok, type Result } from '@speedy/lib/result';
import { z } from 'zod';

import { LruCache } from './lru';
import type { RateQueue } from './rate-queue';
import type { Geocoder, Place } from './types';

/**
 * OpenStreetMap Nominatim, server side only. Follows the usage policy: a descriptive
 * User-Agent, at most 1 request per second (the shared queue) and a cache so repeats never hit
 * the service. US only, biased to the SWFL viewbox but not bounded to it.
 */
export const NOMINATIM_USER_AGENT =
  'NaplesAI-RoutePlanner/1.0 (+https://route-planner.naplesaiagency.com)';
export const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
export const SWFL_VIEWBOX = '-82.4,27.1,-81.2,25.8';

const hitSchema = z.object({
  lat: z.coerce.number(),
  lon: z.coerce.number(),
  display_name: z.string(),
  address: z.record(z.string(), z.string()).optional(),
});
const responseSchema = z.array(hitSchema);
type Hit = z.infer<typeof hitSchema>;

export interface NominatimOptions {
  fetch: typeof fetch;
  queue: RateQueue;
  cacheSize?: number;
  timeoutMs?: number;
}

/** "1200 5th Avenue South, Naples, FL 34102" from the address parts, else the display name. */
export function formatAddress(hit: Hit): string {
  const a = hit.address ?? {};
  if (!a.road) return hit.display_name;
  const street = [a.house_number, a.road].filter(Boolean).join(' ');
  const city = a.city ?? a.town ?? a.village ?? a.hamlet ?? a.suburb;
  const state = a['ISO3166-2-lvl4']?.replace(/^US-/, '') ?? a.state;
  const statePostal = [state, a.postcode].filter(Boolean).join(' ');
  return [street, city, statePostal].filter(Boolean).join(', ');
}

/**
 * The address the Maps link uses. When OSM only matched the street (no house number) but the
 * owner typed one, the typed address is more precise for Google, so keep it.
 */
function linkAddress(hit: Hit, query: string): string {
  const a = hit.address;
  const typedNumber = /^\s*\d/.test(query);
  if (!typedNumber || !a?.road || a.house_number) return formatAddress(hit);
  if (/\b\d{5}\b/.test(query.replace(/^\s*\d+/, ''))) return query;
  return completeAddress(query.trim(), a);
}

/** The typed street plus OSM's city, state and ZIP, each added only if it isn't typed already. */
function completeAddress(typed: string, a: Record<string, string>): string {
  const has = (part: string) => new RegExp(`\\b${escapeRegExp(part)}\\b`, 'i').test(typed);
  const city = a.city ?? a.town ?? a.village ?? a.hamlet;
  const state = a['ISO3166-2-lvl4']?.replace(/^US-/, '') ?? a.state;
  const parts = [typed];
  if (city && !has(city)) parts.push(city);
  if (state && !has(state)) parts.push(state);
  const out = parts.join(', ');
  if (!a.postcode) return out;
  // The ZIP follows the state with a space, the way an address is written.
  return state ? `${out} ${a.postcode}` : `${out}, ${a.postcode}`;
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const normalise = (q: string) => q.trim().toLowerCase().replace(/\s+/g, ' ');

function searchUrl(query: string): string {
  const params = new URLSearchParams({
    q: query,
    format: 'jsonv2',
    addressdetails: '1',
    limit: '1',
    countrycodes: 'us',
    viewbox: SWFL_VIEWBOX,
    bounded: '0',
  });
  return `${NOMINATIM_URL}?${params.toString()}`;
}

export function createNominatimGeocoder(options: NominatimOptions): Geocoder {
  const cache = new LruCache<string, Place | null>(options.cacheSize ?? 1000);
  const timeoutMs = options.timeoutMs ?? 8000;

  const lookup = async (query: string): Promise<Place | null> => {
    const res = await options.fetch(searchUrl(query), {
      headers: { 'User-Agent': NOMINATIM_USER_AGENT, Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) throw new Error(`nominatim http ${res.status}`);
    const hits = responseSchema.parse(await res.json());
    const hit = hits[0];
    if (!hit) return null;
    return { lat: hit.lat, lon: hit.lon, address: linkAddress(hit, query) };
  };

  const fresh = async (key: string, query: string): Promise<Result<Place | null>> => {
    const result = await options.queue.run(() => lookup(query.trim()));
    if (!result.ok) {
      return err(
        result.error.code === 'busy'
          ? result.error
          : appError('geocoder_failed', 'The address lookup failed.', result.error.cause),
      );
    }
    cache.set(key, result.value);
    return ok(result.value);
  };

  // Identical lookups already on their way share one request instead of queueing twice.
  const inFlight = new Map<string, Promise<Result<Place | null>>>();

  return {
    geocode(query) {
      const key = normalise(query);
      if (cache.has(key)) return Promise.resolve(ok(cache.get(key) ?? null));
      const pending = inFlight.get(key);
      if (pending) return pending;
      const request = fresh(key, query).finally(() => inFlight.delete(key));
      inFlight.set(key, request);
      return request;
    },
  };
}
