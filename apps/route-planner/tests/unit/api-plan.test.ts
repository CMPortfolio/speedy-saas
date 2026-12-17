import { describe, expect, it, vi } from 'vitest';

import { clientIp, handlePlan, type HandlerDeps } from '@/features/route/api-handler';
import { createFakeGeocoder, createFakeMatrix } from '@/features/route/providers/fake';
import { chooseProviders } from '@/features/route/providers/select';
import { createRateLimiter } from '@/features/route/rate-limit';

function deps(over: Partial<HandlerDeps> = {}): HandlerDeps & { lines: string[] } {
  const lines: string[] = [];
  const log = (msg: string, fields?: Record<string, unknown>) =>
    lines.push(`${msg} ${JSON.stringify(fields ?? {})}`);
  return {
    plan: {
      geocoder: createFakeGeocoder(),
      matrix: createFakeMatrix(),
      fallback: createFakeMatrix(),
    },
    limiter: createRateLimiter({ limit: 20, windowMs: 3_600_000 }),
    logger: { info: log, warn: log, error: log },
    lines,
    ...over,
  };
}

const post = (body: unknown, ip = '203.0.113.9') =>
  new Request('http://localhost/api/plan', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': `${ip}, 10.0.0.1` },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

describe('createRateLimiter', () => {
  it('allows 20 per window per key, then blocks until the window ends', () => {
    let t = 0;
    const limiter = createRateLimiter({ limit: 20, windowMs: 3_600_000, now: () => t });
    for (let i = 0; i < 20; i += 1) expect(limiter.take('a')).toBe(true);
    expect(limiter.take('a')).toBe(false);
    expect(limiter.take('b')).toBe(true);
    t = 3_600_001;
    expect(limiter.take('a')).toBe(true);
  });
});

describe('clientIp', () => {
  it('takes the first x-forwarded-for entry, then x-real-ip, then "unknown"', () => {
    expect(clientIp(new Headers({ 'x-forwarded-for': '1.2.3.4, 5.6.7.8' }))).toBe('1.2.3.4');
    expect(clientIp(new Headers({ 'x-real-ip': '9.9.9.9' }))).toBe('9.9.9.9');
    expect(clientIp(new Headers())).toBe('unknown');
  });
});

describe('handlePlan', () => {
  it('returns { ok, data } for a valid request', async () => {
    const res = await handlePlan(
      post({ stops: ['Naples shop', 'Estero job'], returnToStart: false }),
      deps(),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(Object.keys(body.data).sort()).toEqual(
      ['estimated', 'legs', 'order', 'resolved', 'totals', 'typedTotals'].sort(),
    );
  });

  it('400 on bad JSON or a body that fails validation', async () => {
    expect((await handlePlan(post('{nope'), deps())).status).toBe(400);
    const res = await handlePlan(post({ stops: [] }), deps());
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('invalid_input');
  });

  it('422 with badIndexes when an address is not found', async () => {
    const res = await handlePlan(post({ stops: ['Naples shop', '1 Nowhere Ln'] }), deps());
    expect(res.status).toBe(422);
    expect((await res.json()).error).toMatchObject({ code: 'not_found', badIndexes: [1] });
  });

  it('429 with the owner-facing message after 20 plans an hour from one IP', async () => {
    const d = deps();
    for (let i = 0; i < 20; i += 1) {
      expect((await handlePlan(post({ stops: ['Naples shop'] }), d)).status).toBe(200);
    }
    const res = await handlePlan(post({ stops: ['Naples shop'] }), d);
    expect(res.status).toBe(429);
    expect((await res.json()).error.message).toBe(
      'Too many routes for now. Try again in a few minutes.',
    );
    expect((await handlePlan(post({ stops: ['Naples shop'] }, '198.51.100.1'), d)).status).toBe(
      200,
    );
  });

  it('503 when the address lookup is busy or down', async () => {
    const busy = {
      geocode: async () => ({ ok: false as const, error: { code: 'busy', message: 'x' } }),
    };
    const d = deps();
    const res = await handlePlan(post({ stops: ['a'] }), {
      ...d,
      plan: { ...d.plan, geocoder: busy },
    });
    expect(res.status).toBe(503);
  });

  it('never writes an address to the logs', async () => {
    const d = deps();
    await handlePlan(
      post({ start: 'Secret Start Rd', stops: ['Naples shop', '7 Hidden Nowhere Ct'] }),
      d,
    );
    await handlePlan(post({ stops: ['Naples shop', 'Estero job'] }), d);
    const all = d.lines.join('\n');
    expect(d.lines.length).toBeGreaterThan(0);
    for (const word of ['Secret', 'Hidden', 'Naples shop', 'Estero'])
      expect(all).not.toContain(word);
  });
});

describe('chooseProviders', () => {
  it('fake when asked, never on Railway', () => {
    expect(chooseProviders({ ROUTE_PROVIDERS: 'fake' }).kind).toBe('fake');
    expect(() =>
      chooseProviders({ ROUTE_PROVIDERS: 'fake', RAILWAY_ENVIRONMENT: 'production' }),
    ).toThrow(/fake/);
  });

  it('osm by default, without calling the network to build it', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    expect(chooseProviders({}).kind).toBe('osm');
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
