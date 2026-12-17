import { createFakeGeocoder, createFakeMatrix } from './fake';
import { haversineMatrix } from './haversine';
import { createNominatimGeocoder } from './nominatim';
import { createOsrmMatrix } from './osrm';
import { createRateQueue } from './rate-queue';
import type { Geocoder, MatrixProvider } from './types';

export interface Providers {
  kind: 'osm' | 'fake';
  geocoder: Geocoder;
  matrix: MatrixProvider;
  fallback: MatrixProvider;
}

interface ProviderEnv {
  ROUTE_PROVIDERS?: string | undefined;
  RAILWAY_ENVIRONMENT?: string | undefined;
}

/**
 * `ROUTE_PROVIDERS=fake` for tests (never leaves the process); anything else is OSM. Fake is
 * refused on Railway so a deployed service can't hand out made-up routes.
 */
export function chooseProviders(env: ProviderEnv, fetchImpl: typeof fetch = fetch): Providers {
  if (env.ROUTE_PROVIDERS === 'fake') {
    if (env.RAILWAY_ENVIRONMENT) {
      throw new Error('ROUTE_PROVIDERS=fake is for tests only and is refused on Railway');
    }
    return {
      kind: 'fake',
      geocoder: createFakeGeocoder(),
      matrix: createFakeMatrix(),
      fallback: haversineMatrix(),
    };
  }
  // One queue per service per process: at most 1 request per second to each public server.
  const queue = createRateQueue({ intervalMs: 1000, maxPending: 30 });
  const osrmQueue = createRateQueue({ intervalMs: 1000, maxPending: 10 });
  return {
    kind: 'osm',
    geocoder: createNominatimGeocoder({ fetch: fetchImpl, queue, cacheSize: 2000 }),
    matrix: createOsrmMatrix({ fetch: fetchImpl, queue: osrmQueue }),
    fallback: haversineMatrix(),
  };
}
