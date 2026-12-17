import { describe, expect, it } from 'vitest';

import { CLIENT_TIMEOUT_MS, requestPlan } from '@/features/planner/request-plan';

const body = { stops: ['a'], returnToStart: false };

describe('requestPlan', () => {
  it('gives up after 45 s by default', () => {
    expect(CLIENT_TIMEOUT_MS).toBe(45_000);
  });

  it('returns the reply', async () => {
    const fetchImpl = (async () =>
      Response.json({ ok: true, data: { order: [0] } })) as unknown as typeof fetch;
    const out = await requestPlan(body, { fetch: fetchImpl });
    expect(out).toEqual({ kind: 'reply', reply: { ok: true, data: { order: [0] } } });
  });

  it('is a timeout (shown as busy) when the server takes too long', async () => {
    const hang = ((_url: string, init: RequestInit) =>
      new Promise((_, reject) => {
        init.signal?.addEventListener('abort', () => reject(init.signal?.reason));
      })) as unknown as typeof fetch;
    expect(await requestPlan(body, { fetch: hang, timeoutMs: 10 })).toEqual({ kind: 'timeout' });
  });

  it('is a network failure when fetch throws or the body is not JSON', async () => {
    const down = (async () => {
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof fetch;
    expect(await requestPlan(body, { fetch: down })).toEqual({ kind: 'network' });
    const html = (async () => new Response('<html>')) as unknown as typeof fetch;
    expect(await requestPlan(body, { fetch: html })).toEqual({ kind: 'network' });
  });
});
