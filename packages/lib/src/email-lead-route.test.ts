import { describe, expect, it, vi } from 'vitest';

import { EMAIL_LEAD_MESSAGES, HONEYPOT_FIELD } from './email-lead';
import { createEmailLeadHandler, type SaveEmailLead } from './email-lead-route';
import { logger } from './logger';
import { createRateLimiter } from './rate-limit';

const URL = 'http://localhost/api/leads';

const post = (body: unknown, headers: Record<string, string> = {}): Request =>
  new Request(URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.7', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

const setup = (
  save: SaveEmailLead = vi.fn(async () => ({ status: 'saved' as const })),
  limit = 5,
) => {
  const limiter = createRateLimiter({ limit, windowMs: 60_000, now: () => 0 });
  const globalLimiter = createRateLimiter({ limit: 100, windowMs: 60_000, now: () => 0 });
  const handler = createEmailLeadHandler({ toolSlug: 'missed-call', save, limiter, globalLimiter });
  return { handler, save };
};

describe('POST /api/leads (createEmailLeadHandler)', () => {
  it('stores a valid email with the tool slug and answers 201', async () => {
    const { handler, save } = setup();

    const res = await handler(post({ email: 'Owner@Resend.dev', [HONEYPOT_FIELD]: '' }));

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
    const { handler } = setup(vi.fn(async () => ({ status: 'duplicate' as const })));

    const res = await handler(post({ email: 'owner@resend.dev' }));

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ ok: true });
  });

  it('answers a filled honeypot like a success and stores nothing', async () => {
    const { handler, save } = setup();

    const res = await handler(post({ email: 'bot@resend.dev', [HONEYPOT_FIELD]: 'Spam Co' }));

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

  it('answers 500 with a plain message when saving fails, and logs the code but not the email', async () => {
    const logged = vi.spyOn(logger, 'error').mockImplementation(() => undefined);
    const { handler } = setup(vi.fn(async () => ({ status: 'error' as const, code: '42501' })));

    const res = await handler(post({ email: 'owner@resend.dev' }));

    expect(res.status).toBe(500);
    expect(logged).toHaveBeenCalledWith('email_lead.save.failed', {
      toolSlug: 'missed-call',
      code: '42501',
    });
    expect(JSON.stringify(logged.mock.calls)).not.toContain('owner@resend.dev');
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

  it('limits by the address the proxy added (rightmost), not one the client made up', async () => {
    const { handler, save } = setup(undefined, 1);
    await handler(post({ email: 'one@resend.dev' }, { 'x-forwarded-for': '1.1.1.1, 203.0.113.7' }));

    const res = await handler(
      post({ email: 'two@resend.dev' }, { 'x-forwarded-for': '9.9.9.9, 203.0.113.7' }),
    );

    expect(res.status).toBe(429);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('stops everyone for a while once this process has taken too many leads', async () => {
    const save: SaveEmailLead = vi.fn(async () => ({ status: 'saved' as const }));
    const handler = createEmailLeadHandler({
      toolSlug: 'missed-call',
      save,
      limiter: createRateLimiter({ limit: 5, windowMs: 60_000, now: () => 0 }),
      globalLimiter: createRateLimiter({ limit: 1, windowMs: 60_000, now: () => 0 }),
    });
    await handler(post({ email: 'one@resend.dev' }, { 'x-forwarded-for': '1.1.1.1' }));

    const res = await handler(post({ email: 'two@resend.dev' }, { 'x-forwarded-for': '2.2.2.2' }));

    expect(res.status).toBe(429);
  });

  it('answers 415 for anything that is not JSON, so a cross-site form cannot post', async () => {
    const { handler, save } = setup();

    const res = await handler(
      post('{"email":"owner@resend.dev"}', { 'content-type': 'text/plain;charset=UTF-8' }),
    );

    expect(res.status).toBe(415);
    expect(save).not.toHaveBeenCalled();
  });

  it('answers 403 when the browser says the form is on another site', async () => {
    const { handler, save } = setup();

    const res = await handler(
      post({ email: 'owner@resend.dev' }, { origin: 'https://evil.example' }),
    );

    expect(res.status).toBe(403);
    expect(save).not.toHaveBeenCalled();
  });

  it('accepts a post from its own site', async () => {
    const { handler } = setup();

    const res = await handler(post({ email: 'owner@resend.dev' }, { origin: 'http://localhost' }));

    expect(res.status).toBe(201);
  });

  it('answers 413 for a body far bigger than one email', async () => {
    const { handler, save } = setup();

    const res = await handler(post({ email: 'owner@resend.dev', padding: 'x'.repeat(5_000) }));

    expect(res.status).toBe(413);
    expect(save).not.toHaveBeenCalled();
  });
});
