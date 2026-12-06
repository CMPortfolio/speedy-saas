import { describe, expect, it, vi } from 'vitest';

import { saveEmailLead, type LeadsClient } from './leads';

const LEAD = { email: 'owner@resend.dev', toolSlug: 'missed-call', source: 'after-first-use' };

const fakeClient = (error: { code: string; message: string } | null) => {
  const insert = vi.fn(async () => ({ error }));
  const from = vi.fn(() => ({ insert }));
  return { client: { from } as unknown as LeadsClient, from, insert };
};

describe('saveEmailLead', () => {
  it('inserts the lead into public.email_leads with snake_case columns', async () => {
    const { client, from, insert } = fakeClient(null);

    const outcome = await saveEmailLead(client, LEAD);

    expect(outcome).toEqual({ status: 'saved' });
    expect(from).toHaveBeenCalledWith('email_leads');
    expect(insert).toHaveBeenCalledWith({
      email: 'owner@resend.dev',
      tool_slug: 'missed-call',
      source: 'after-first-use',
    });
  });

  it('reports a duplicate when the email is already on this tool list', async () => {
    const { client } = fakeClient({ code: '23505', message: 'duplicate key' });

    expect(await saveEmailLead(client, LEAD)).toEqual({ status: 'duplicate' });
  });

  it('reports an error for anything else', async () => {
    const { client } = fakeClient({ code: '42501', message: 'permission denied' });

    expect(await saveEmailLead(client, LEAD)).toEqual({ status: 'error', code: '42501' });
  });
});
