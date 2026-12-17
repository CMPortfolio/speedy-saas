import { planInputSchema, planRoute, type PlanDeps, type PlanError } from './plan';
import type { RateLimiter } from './rate-limit';

/**
 * POST /api/plan. Zod-validated, 20 plans per IP per hour. Logs carry counts and codes, never
 * an address.
 */
export const RATE_LIMIT_MESSAGE = 'Too many routes for now. Try again in a few minutes.';

type LogFn = (message: string, fields?: Record<string, unknown>) => void;

export interface HandlerDeps {
  plan: PlanDeps;
  limiter: RateLimiter;
  logger: { info: LogFn; warn: LogFn; error: LogFn };
}

const STATUS: Record<PlanError['code'], number> = {
  not_found: 422,
  busy: 503,
  provider_failed: 503,
};

const reply = (status: number, body: unknown) => Response.json(body, { status });

const failure = (status: number, code: string, message: string) =>
  reply(status, { ok: false, error: { code, message } });

export function clientIp(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || headers.get('x-real-ip')?.trim() || 'unknown';
}

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

export async function handlePlan(request: Request, deps: HandlerDeps): Promise<Response> {
  const started = Date.now();
  if (!deps.limiter.take(clientIp(request.headers))) {
    deps.logger.warn('plan rate limited');
    return failure(429, 'rate_limited', RATE_LIMIT_MESSAGE);
  }

  const parsed = planInputSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    deps.logger.info('plan invalid input', { issues: parsed.error.issues.length });
    return failure(400, 'invalid_input', 'Check your stops and try again.');
  }

  const input = parsed.data;
  const fields = {
    stops: input.stops.length,
    hasStart: Boolean(input.start),
    returnToStart: input.returnToStart,
  };
  try {
    const result = await planRoute(input, deps.plan);
    if (!result.ok) {
      deps.logger.info('plan failed', {
        ...fields,
        code: result.error.code,
        bad: result.error.badIndexes?.length ?? 0,
      });
      return reply(STATUS[result.error.code], { ok: false, error: result.error });
    }
    deps.logger.info('plan ok', {
      ...fields,
      estimated: result.value.estimated,
      ms: Date.now() - started,
    });
    return reply(200, { ok: true, data: result.value });
  } catch (e) {
    deps.logger.error('plan crashed', {
      ...fields,
      error: e instanceof Error ? e.name : 'unknown',
    });
    return failure(500, 'unexpected', 'Something went wrong. Try again.');
  }
}
