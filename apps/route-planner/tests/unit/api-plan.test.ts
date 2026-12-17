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
    headers: { 'content-type': 'application/json', 'x-forwarded-for': `10.0.0.1, ${ip}` },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

describe('createRateLimiter', () => {
  it('never holds more than maxKeys windows: expired ones go first, then the oldest', () => {
    let t = 0;
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000, now: () => t, maxKeys: 3 });
    limiter.take('a');
    limiter.take('b');
    limiter.take('c');
    limiter.take('d'); // evicts a (oldest), so a starts fresh
    expect(limiter.size()).toBe(3);
    expect(limiter.take('a')).toBe(true);
    expect(limiter.size()).toBe(3);
    t = 2000; // everything expired: pruned before evicting
    limiter.take('e');
    expect(limiter.size()).toBe(1);
  });

  it('caps at 10k keys by default', () => {
    const limiter = createRateLimiter({ limit: 20, windowMs: 3_600_000 });
    for (let i = 0; i < 10_050; i += 1) limiter.take(`ip-${i}`);
    expect(limiter.size()).toBe(10_000);
  });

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
  it('prefers x-real-ip (set by the proxy), then the last x-forwarded-for hop, then "unknown"', () => {
    expect(clientIp(new Headers({ 'x-real-ip': '9.9.9.9', 'x-forwarded-for': '1.1.1.1' }))).toBe(
      '9.9.9.9',
    );
    expect(clientIp(new Headers({ 'x-forwarded-for': '1.2.3.4, 5.6.7.8' }))).toBe('5.6.7.8');
    expect(clientIp(new Headers())).toBe('unknown');
  });

  it('a client cannot pick its own key by spoofing the first x-forwarded-for entry', () => {
    const spoofed = (fake: string) =>
      clientIp(new Headers({ 'x-forwarded-for': `${fake}, 203.0.113.9` }));
    expect(spoofed('1.1.1.1')).toBe('203.0.113.9');
    expect(spoofed('2.2.2.2')).toBe('203.0.113.9');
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

  it('invalid requests do not use up the hourly limit', async () => {
    const d = deps();
    for (let i = 0; i < 25; i += 1) {
      expect((await handlePlan(post({ stops: [] }), d)).status).toBe(400);
    }
    expect((await handlePlan(post({ stops: ['Naples shop'] }), d)).status).toBe(200);
  });

  it('400 for a body over 16 KB, before reading it', async () => {
    const big = new Request('http://localhost/api/plan', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'content-length': String(16 * 1024 + 1) },
      body: 'x',
    });
    const res = await handlePlan(big, deps());
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('too_large');
    const bigBody = post({ stops: ['a'], pad: 'x'.repeat(17_000) });
    expect((await handlePlan(bigBody, deps())).status).toBe(400);
  });

  it('stops reading a body with no content-length once it passes 16 KB', async () => {
    let pulled = 0;
    const endless = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled += 1;
        controller.enqueue(new Uint8Array(4096).fill(32));
      },
    });
    const req = new Request('http://localhost/api/plan', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: endless,
      duplex: 'half',
    } as RequestInit);
    const res = await handlePlan(req, deps());
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('too_large');
    expect(pulled).toBeLessThan(10);
  });

  it('503 busy when the plan runs past the server deadline', async () => {
    const slow = { geocode: () => new Promise<never>(() => undefined) };
    const d = deps();
    const res = await handlePlan(post({ stops: ['a'] }), {
      ...d,
      plan: { ...d.plan, geocoder: slow },
      deadlineMs: 20,
    });
    expect(res.status).toBe(503);
    expect((await res.json()).error).toMatchObject({
      code: 'busy',
      message: 'Lots of routes are being planned right now. Try again in a minute.',
    });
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
