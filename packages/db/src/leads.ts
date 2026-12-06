import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from './database.types';

/** Only the service-role client can write leads (RLS and grants close the table to everyone else). */
export type LeadsClient = SupabaseClient<Database>;

export type EmailLeadRow = { email: string; toolSlug: string; source: string };

export type SaveEmailLeadOutcome = 'saved' | 'duplicate' | 'error';

const UNIQUE_VIOLATION = '23505';

/**
 * Store a marketing email for a tool in public.email_leads. An address already on that tool's
 * list (any letter case) is `duplicate`, not an error. Pass the service-role client.
 */
export const saveEmailLead = async (
  client: LeadsClient,
  lead: EmailLeadRow,
): Promise<SaveEmailLeadOutcome> => {
  const { error } = await client
    .from('email_leads')
    .insert({ email: lead.email, tool_slug: lead.toolSlug, source: lead.source });
  if (!error) return 'saved';
  return error.code === UNIQUE_VIOLATION ? 'duplicate' : 'error';
};
