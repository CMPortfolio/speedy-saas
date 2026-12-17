import { BUSY_MESSAGE } from './messages';
import { planInputSchema, planRoute, type PlanData, type PlanDeps, type PlanError } from './plan';
import type { RateLimiter } from './rate-limit';

/**
 * POST /api/plan. Zod-validated, 20 valid plans per IP per hour, a 16 KB body cap and a 40 s
 * deadline. Logs carry counts and codes, never an address.
 */
export const MAX_BODY_BYTES = 16 * 1024;
export const DEADLINE_MS = 40_000;
export const RATE_LIMIT_MESSAGE = 'Too many routes for now. Try again in a few minutes.';

type LogFn = (message: string, fields?: Record<string, unknown>) => void;

export interface HandlerDeps {
  plan: PlanDeps;
  limiter: RateLimiter;
  logger: { info: LogFn; warn: LogFn; error: LogFn };
  /** Give up and answer busy after this long. Default 40 s. */
  deadlineMs?: number;
}

const STATUS: Record<PlanError['code'], number> = {
  not_found: 422,
  busy: 503,
  provider_failed: 503,
};

const reply = (status: number, body: unknown) => Response.json(body, { status });

const failure = (status: number, code: string, message: string) =>
  reply(status, { ok: false, error: { code, message } });

/**
 * The caller's IP as the proxy saw it. `x-real-ip` is set by the proxy; otherwise the last
 * `x-forwarded-for` hop is the one our proxy appended. The first entries are whatever the
 * client sent, so they are never trusted.
 */
export function clientIp(headers: Headers): string {
  const real = headers.get('x-real-ip')?.trim();
  if (real) return real;
  const hops = (headers.get('x-forwarded-for') ?? '')
    .split(',')
    .map((h) => h.trim())
    .filter(Boolean);
  return hops.at(-1) ?? 'unknown';
}

type Body = { ok: true; value: unknown } | { ok: false };

/** The body as text, or null once it passes `limit` bytes (the rest is never read). */
async function readCapped(request: Request, limit: number): Promise<string | null> {
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

async function readBody(request: Request): Promise<Body> {
  const declared = Number(request.headers.get('content-length') ?? '0');
  if (declared > MAX_BODY_BYTES) return { ok: false };
  const text = await readCapped(request, MAX_BODY_BYTES);
  if (text === null) return { ok: false };
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: true, value: undefined };
  }
}

type Outcome = Awaited<ReturnType<typeof planRoute>>;

function withDeadline(work: Promise<Outcome>, ms: number): Promise<Outcome> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<Outcome>((resolve) => {
    timer = setTimeout(
      () => resolve({ ok: false, error: { code: 'busy', message: BUSY_MESSAGE } }),
      ms,
    );
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

const success = (data: PlanData) => reply(200, { ok: true, data });

export async function handlePlan(request: Request, deps: HandlerDeps): Promise<Response> {
  const started = Date.now();
  const body = await readBody(request);
  if (!body.ok) {
    deps.logger.info('plan body too large');
    return failure(400, 'too_large', 'That list is too long. Use up to 10 stops.');
  }
  const parsed = planInputSchema.safeParse(body.value);
  if (!parsed.success) {
    deps.logger.info('plan invalid input', { issues: parsed.error.issues.length });
    return failure(400, 'invalid_input', 'Check your stops and try again.');
  }
  // Only valid requests count, so a typo or a bad client doesn't use up an owner's hour.
  if (!deps.limiter.take(clientIp(request.headers))) {
    deps.logger.warn('plan rate limited');
    return failure(429, 'rate_limited', RATE_LIMIT_MESSAGE);
  }

  const input = parsed.data;
  const fields = {
    stops: input.stops.length,
    hasStart: Boolean(input.start),
    returnToStart: input.returnToStart,
  };
  try {
    const result = await withDeadline(planRoute(input, deps.plan), deps.deadlineMs ?? DEADLINE_MS);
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
    return success(result.value);
  } catch (e) {
    deps.logger.error('plan crashed', {
      ...fields,
      error: e instanceof Error ? e.name : 'unknown',
    });
    return failure(500, 'unexpected', 'Something went wrong. Try again.');
  }
}
