import { appError, err, ok } from '@speedy/lib/result';
import { z } from 'zod';

import type { MatrixProvider } from './types';

/** The public OSRM `table` service: drive seconds and meters between every pair of points. */
export const OSRM_URL = 'https://router.project-osrm.org';

const cells = z.array(z.array(z.number()));
const responseSchema = z.object({ code: z.literal('Ok'), durations: cells, distances: cells });

export interface OsrmOptions {
  fetch: typeof fetch;
  baseUrl?: string;
  timeoutMs?: number;
}

export function createOsrmMatrix(options: OsrmOptions): MatrixProvider {
  const base = options.baseUrl ?? OSRM_URL;
  return {
    async table(points) {
      const coords = points.map((p) => `${p.lon},${p.lat}`).join(';');
      const url = `${base}/table/v1/driving/${coords}?annotations=duration,distance`;
      try {
        const res = await options.fetch(url, {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(options.timeoutMs ?? 8000),
        });
        if (!res.ok) return err(appError(`http_${res.status}`, 'Drive times are unavailable.'));
        const parsed = responseSchema.safeParse(await res.json());
        if (!parsed.success) return err(appError('bad_response', 'Drive times are unavailable.'));
        return ok({ seconds: parsed.data.durations, meters: parsed.data.distances });
      } catch (e) {
        return err(appError('network', 'Drive times are unavailable.', e));
      }
    },
  };
}
