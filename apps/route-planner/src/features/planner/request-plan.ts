import type { PlanData, PlanError } from '@/features/route/plan';

/** The browser call to /api/plan, with a 45 s ceiling (the server answers busy at 40 s). */
export const CLIENT_TIMEOUT_MS = 45_000;

export type ApiReply =
  { ok: true; data: PlanData } | { ok: false; error: Omit<PlanError, 'code'> & { code: string } };

export type RequestOutcome =
  { kind: 'reply'; reply: ApiReply } | { kind: 'timeout' } | { kind: 'network' };

export interface RequestOptions {
  fetch?: typeof fetch;
  timeoutMs?: number;
}

export async function requestPlan(
  body: unknown,
  options: RequestOptions = {},
): Promise<RequestOutcome> {
  const fetchImpl = options.fetch ?? fetch;
  const signal = AbortSignal.timeout(options.timeoutMs ?? CLIENT_TIMEOUT_MS);
  try {
    const res = await fetchImpl('/api/plan', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });
    return { kind: 'reply', reply: (await res.json()) as ApiReply };
  } catch {
    return signal.aborted ? { kind: 'timeout' } : { kind: 'network' };
  }
}
