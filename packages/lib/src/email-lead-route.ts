import { EMAIL_LEAD_MESSAGES, isHoneypotFilled, parseEmailLead } from './email-lead';
import { logger } from './logger';
import { createRateLimiter, type RateLimiter } from './rate-limit';

import type { EmailLeadSource } from './email-lead';

export type EmailLeadRecord = { email: string; toolSlug: string; source: EmailLeadSource };

export type SaveEmailLeadOutcome =
  { status: 'saved' } | { status: 'duplicate' } | { status: 'error'; code: string };

/** Store one lead. `duplicate` when this email is already on this tool's list. */
export type SaveEmailLead = (lead: EmailLeadRecord) => Promise<SaveEmailLeadOutcome>;

export type EmailLeadHandlerOptions = {
  toolSlug: string;
  save: SaveEmailLead;
  /** Per address. Defaults to 5 tries per 10 minutes, in this process. */
  limiter?: RateLimiter;
  /** For everyone together, a backstop. Defaults to 200 per 10 minutes, in this process. */
  globalLimiter?: RateLimiter;
};

type ErrorCode =
  | 'invalid'
  | 'rate_limited'
  | 'server_error'
  | 'unsupported_media_type'
  | 'forbidden'
  | 'too_large';

type Rejection = { status: number; code: ErrorCode; message: string };

const WINDOW_MS = 10 * 60_000;
const PER_ADDRESS_LIMIT = 5;
const GLOBAL_LIMIT = 200;
const GLOBAL_KEY = 'all';
const UNKNOWN_CLIENT = 'unknown';
/** One email and a source fit in a few hundred bytes; anything far bigger is not the prompt. */
export const MAX_LEAD_BODY_BYTES = 2_048;

const BAD_REQUEST = 'Send the form again from the page.';

/**
 * POST handler for a tool's `/api/leads` route. Only takes small JSON bodies from its own site,
 * validates with Zod, drops honeypot hits and repeat addresses as if they worked (so nobody can
 * probe who is on the list), limits tries per address and overall, and never throws. The app
 * wires `save` to the service-role client on the server.
 */
export const createEmailLeadHandler = ({
  toolSlug,
  save,
  limiter = createRateLimiter({ limit: PER_ADDRESS_LIMIT, windowMs: WINDOW_MS }),
  globalLimiter = createRateLimiter({ limit: GLOBAL_LIMIT, windowMs: WINDOW_MS }),
}: EmailLeadHandlerOptions): ((request: Request) => Promise<Response>) => {
  return async (request: Request): Promise<Response> => {
    const refused = checkRequest(request);
    if (refused) return failure(refused);
    if (!limiter.take(clientKey(request)) || !globalLimiter.take(GLOBAL_KEY)) {
      return failure({
        status: 429,
        code: 'rate_limited',
        message: EMAIL_LEAD_MESSAGES.rateLimited,
      });
    }
    const body = await readCappedJson(request);
    if (body.tooLarge) return failure({ status: 413, code: 'too_large', message: BAD_REQUEST });
    if (isHoneypotFilled(body.value)) return success();
    const parsed = parseEmailLead(body.value);
    if (!parsed.ok) return failure({ status: 400, code: 'invalid', message: parsed.error });
    return saveLead(() => save({ ...parsed.value, toolSlug }), toolSlug);
  };
};

const saveLead = async (
  run: () => Promise<SaveEmailLeadOutcome>,
  toolSlug: string,
): Promise<Response> => {
  const serverError: Rejection = {
    status: 500,
    code: 'server_error',
    message: EMAIL_LEAD_MESSAGES.serverError,
  };
  try {
    const outcome = await run();
    if (outcome.status !== 'error') return success();
    logger.error('email_lead.save.failed', { toolSlug, code: outcome.code });
    return failure(serverError);
  } catch (error) {
    // The message only: a database error's details can carry the row, and so the email.
    const message = error instanceof Error ? error.message : 'unknown';
    logger.error('email_lead.save.failed', { toolSlug, message });
    return failure(serverError);
  }
};

/** Same-site JSON only: a cross-site form can neither send JSON without a preflight nor fake Origin. */
const checkRequest = (request: Request): Rejection | null => {
  const contentType = request.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().startsWith('application/json')) {
    return { status: 415, code: 'unsupported_media_type', message: BAD_REQUEST };
  }
  const origin = request.headers.get('origin');
  if (origin && hostOf(origin) !== requestHost(request)) {
    return { status: 403, code: 'forbidden', message: BAD_REQUEST };
  }
  const length = Number(request.headers.get('content-length') ?? '0');
  if (length > MAX_LEAD_BODY_BYTES) return { status: 413, code: 'too_large', message: BAD_REQUEST };
  return null;
};

const success = (): Response => Response.json({ ok: true }, { status: 201 });

const failure = ({ status, code, message }: Rejection): Response =>
  Response.json({ ok: false, error: { code, message } }, { status });

/** Read at most MAX_LEAD_BODY_BYTES, whatever content-length claims, then parse. */
const readCappedJson = async (
  request: Request,
): Promise<{ tooLarge: true } | { tooLarge: false; value: unknown }> => {
  const reader = request.body?.getReader();
  if (!reader) return { tooLarge: false, value: null };
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_LEAD_BODY_BYTES) {
      await reader.cancel();
      return { tooLarge: true };
    }
    chunks.push(value);
  }
  return { tooLarge: false, value: parseJson(new TextDecoder().decode(concat(chunks, size))) };
};

const concat = (chunks: readonly Uint8Array[], size: number): Uint8Array => {
  const out = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
};

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

const hostOf = (url: string): string | null => {
  try {
    return new URL(url).host;
  } catch {
    return null;
  }
};

/** The public host: the proxy's x-forwarded-host, then Host, then the URL Next built. */
const requestHost = (request: Request): string =>
  request.headers.get('x-forwarded-host') ??
  request.headers.get('host') ??
  new URL(request.url).host;

/**
 * The rightmost x-forwarded-for address: the one Railway's proxy appended. Entries to its left
 * come from the client and can be anything, so keying on them would let anyone dodge the limit.
 */
const clientKey = (request: Request): string => {
  const forwarded = request.headers.get('x-forwarded-for') ?? '';
  const last = forwarded.split(',').at(-1)?.trim();
  return last || UNKNOWN_CLIENT;
};
