import { EMAIL_LEAD_MESSAGES, isHoneypotFilled, parseEmailLead } from './email-lead';
import { logger } from './logger';
import { createRateLimiter, type RateLimiter } from './rate-limit';

import type { EmailLeadSource } from './email-lead';

export type EmailLeadRecord = { email: string; toolSlug: string; source: EmailLeadSource };

/** Store one lead. `duplicate` when this email is already on this tool's list. */
export type SaveEmailLead = (lead: EmailLeadRecord) => Promise<'saved' | 'duplicate' | 'error'>;

export type EmailLeadHandlerOptions = {
  toolSlug: string;
  save: SaveEmailLead;
  /** Defaults to 5 tries per address per 10 minutes, in this process. */
  limiter?: RateLimiter;
};

type ErrorCode = 'invalid' | 'rate_limited' | 'server_error';

const DEFAULT_LIMIT = 5;
const DEFAULT_WINDOW_MS = 10 * 60_000;
const UNKNOWN_CLIENT = 'unknown';

/**
 * POST handler for a tool's `/api/leads` route. Validates with Zod, drops honeypot hits and
 * repeat addresses as if they worked (so nobody can probe who is on the list), limits tries per
 * address and never throws. The app wires `save` to the service-role client on the server.
 */
export const createEmailLeadHandler = ({
  toolSlug,
  save,
  limiter = createRateLimiter({ limit: DEFAULT_LIMIT, windowMs: DEFAULT_WINDOW_MS }),
}: EmailLeadHandlerOptions): ((request: Request) => Promise<Response>) => {
  return async (request: Request): Promise<Response> => {
    if (!limiter.take(clientKey(request))) {
      return failure(429, 'rate_limited', EMAIL_LEAD_MESSAGES.rateLimited);
    }
    const raw = await readJson(request);
    if (isHoneypotFilled(raw)) return success();
    const parsed = parseEmailLead(raw);
    if (!parsed.ok) return failure(400, 'invalid', parsed.error);
    try {
      const outcome = await save({ ...parsed.value, toolSlug });
      if (outcome === 'error') return failure(500, 'server_error', EMAIL_LEAD_MESSAGES.serverError);
      return success();
    } catch (error) {
      logger.error('email_lead.save.failed', { toolSlug, error });
      return failure(500, 'server_error', EMAIL_LEAD_MESSAGES.serverError);
    }
  };
};

const success = (): Response => Response.json({ ok: true }, { status: 201 });

const failure = (status: number, code: ErrorCode, message: string): Response =>
  Response.json({ ok: false, error: { code, message } }, { status });

const readJson = async (request: Request): Promise<unknown> => {
  try {
    return await request.json();
  } catch {
    return null;
  }
};

/** The first address in x-forwarded-for (Railway's proxy sets it), or one shared bucket. */
const clientKey = (request: Request): string => {
  const forwarded = request.headers.get('x-forwarded-for');
  const first = forwarded?.split(',')[0]?.trim();
  return first || UNKNOWN_CLIENT;
};
