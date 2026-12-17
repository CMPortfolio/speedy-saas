import { appError, err, ok, type AppError, type Result } from '@speedy/lib/result';
import { z } from 'zod';

import type { RateQueue } from './rate-queue';
import type { Matrix, MatrixProvider } from './types';

/**
 * The public OSRM `table` service: drive seconds and meters between every pair of points.
 * With a queue, calls are spaced like Nominatim's; when the queue is busy the call is an error
 * and the plan falls back to the straight-line estimate.
 */
export const OSRM_URL = 'https://router.project-osrm.org';

const cells = z.array(z.array(z.number()));
const responseSchema = z.object({ code: z.literal('Ok'), durations: cells, distances: cells });

export interface OsrmOptions {
  fetch: typeof fetch;
  queue?: RateQueue;
  baseUrl?: string;
  timeoutMs?: number;
}

const unavailable = (code: string, cause?: unknown) =>
  err(appError(code, 'Drive times are unavailable.', cause));

export function createOsrmMatrix(options: OsrmOptions): MatrixProvider {
  const base = options.baseUrl ?? OSRM_URL;

  const call = async (url: string): Promise<Result<Matrix, AppError>> => {
    try {
      const res = await options.fetch(url, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(options.timeoutMs ?? 8000),
      });
      if (!res.ok) return unavailable(`http_${res.status}`);
      const parsed = responseSchema.safeParse(await res.json());
      if (!parsed.success) return unavailable('bad_response');
      return ok({ seconds: parsed.data.durations, meters: parsed.data.distances });
    } catch (e) {
      return unavailable('network', e);
    }
  };

  return {
    async table(points) {
      const coords = points.map((p) => `${p.lon},${p.lat}`).join(';');
      const url = `${base}/table/v1/driving/${coords}?annotations=duration,distance`;
      if (!options.queue) return call(url);
      const queued = await options.queue.run(() => call(url));
      return queued.ok ? queued.value : queued;
    },
  };
}
