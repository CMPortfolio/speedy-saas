import { describe, expect, it, vi } from 'vitest';

import { EMAIL_LEAD_MESSAGES } from './email-lead';
import { createEmailLeadHandler, type SaveEmailLead } from './email-lead-route';
import { createRateLimiter } from './rate-limit';

const URL = 'http://localhost/api/leads';

const post = (body: unknown, headers: Record<string, string> = {}): Request =>
  new Request(URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.7', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

const setup = (save: SaveEmailLead = vi.fn(async () => 'saved' as const), limit = 5) => {
  const limiter = createRateLimiter({ limit, windowMs: 60_000, now: () => 0 });
  const handler = createEmailLeadHandler({ toolSlug: 'missed-call', save, limiter });
  return { handler, save };
};

describe('POST /api/leads (createEmailLeadHandler)', () => {
  it('stores a valid email with the tool slug and answers 201', async () => {
    const { handler, save } = setup();

    const res = await handler(post({ email: 'Owner@Resend.dev', company: '' }));

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ ok: true });
    expect(save).toHaveBeenCalledWith({
      email: 'owner@resend.dev',
      toolSlug: 'missed-call',
      source: 'after-first-use',
    });
  });

  it('answers 400 with a plain message for an invalid email and stores nothing', async () => {
    const { handler, save } = setup();

    const res = await handler(post({ email: 'not an email' }));

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      ok: false,
      error: { code: 'invalid', message: EMAIL_LEAD_MESSAGES.invalidEmail },
    });
    expect(save).not.toHaveBeenCalled();
  });

  it('answers 400 for a body that is not JSON', async () => {
    const { handler, save } = setup();

    const res = await handler(post('{nope'));

    expect(res.status).toBe(400);
    expect(save).not.toHaveBeenCalled();
  });

  it('treats an email already on the list as a success, without saying so', async () => {
    const { handler } = setup(vi.fn(async () => 'duplicate' as const));

    const res = await handler(post({ email: 'owner@resend.dev' }));

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ ok: true });
  });

  it('answers a filled honeypot like a success and stores nothing', async () => {
    const { handler, save } = setup();

    const res = await handler(post({ email: 'bot@resend.dev', company: 'Spam Co' }));

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ ok: true });
    expect(save).not.toHaveBeenCalled();
  });

  it('answers 429 once one address sends too many', async () => {
    const { handler, save } = setup(undefined, 1);
    await handler(post({ email: 'one@resend.dev' }));

    const res = await handler(post({ email: 'two@resend.dev' }));

    expect(res.status).toBe(429);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('answers 500 with a plain message when saving fails', async () => {
    const { handler } = setup(vi.fn(async () => 'error' as const));

    const res = await handler(post({ email: 'owner@resend.dev' }));

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({
      ok: false,
      error: { code: 'server_error', message: EMAIL_LEAD_MESSAGES.serverError },
    });
  });

  it('answers 500 when saving throws', async () => {
    const { handler } = setup(
      vi.fn(async () => {
        throw new Error('db down');
      }),
    );

    const res = await handler(post({ email: 'owner@resend.dev' }));

    expect(res.status).toBe(500);
  });
});
