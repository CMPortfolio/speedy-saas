import { appError, err, ok, type AppError, type Result } from '@speedy/lib/result';

/**
 * One queue per process: tasks run one at a time, at least `intervalMs` apart (Nominatim's
 * policy is at most 1 request per second). Past `maxPending` waiting tasks it answers "busy"
 * at once instead of making someone wait a minute.
 */
export interface RateQueueOptions {
  intervalMs: number;
  maxPending: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

export interface RateQueue {
  run<T>(task: () => Promise<T>): Promise<Result<T, AppError>>;
}

const realSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function createRateQueue(options: RateQueueOptions): RateQueue {
  const now = options.now ?? Date.now;
  const sleep = options.sleep ?? realSleep;
  let tail: Promise<unknown> = Promise.resolve();
  let lastStart = -Infinity;
  let pending = 0;

  return {
    run<T>(task: () => Promise<T>): Promise<Result<T, AppError>> {
      if (pending >= options.maxPending) {
        return Promise.resolve(
          err(
            appError('busy', 'Lots of routes are being planned right now. Try again in a minute.'),
          ),
        );
      }
      pending += 1;
      const result = tail.then(async (): Promise<Result<T, AppError>> => {
        const wait = lastStart + options.intervalMs - now();
        if (wait > 0) await sleep(wait);
        lastStart = now();
        try {
          return ok(await task());
        } catch (e) {
          return err(appError('provider_failed', 'The address lookup failed.', e));
        } finally {
          pending -= 1;
        }
      });
      tail = result;
      return result;
    },
  };
}
