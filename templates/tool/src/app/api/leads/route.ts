import { createServiceSupabase } from '@speedy/auth/server';
import { saveEmailLead } from '@speedy/db/leads';
import { createEmailLeadHandler } from '@speedy/lib/email-lead-route';

import { tool } from '../../../../tool.config';

/**
 * POST /api/leads: the email prompt's "tell me about the next free tool". Stores email, tool
 * and time in public.email_leads with the service-role client. Never creates an account.
 */
export const POST = createEmailLeadHandler({
  toolSlug: tool.slug,
  save: (lead) => saveEmailLead(createServiceSupabase(), lead),
});
