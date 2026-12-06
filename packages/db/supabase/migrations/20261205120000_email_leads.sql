-- email_leads: the marketing email an owner leaves after using a tool for free ("tell me when you
-- build the next free tool"). Not an account and never turned into one. Ticket: CU-1dfc7p9y9j6.
--
-- NEW TABLE IN public: needs the engineer's approval before it ships (CLAUDE.md rule 6).
--
-- Only the tool servers write here, with the service-role client from POST /api/leads. Nobody
-- reads it through the API: no select for anon or authenticated, and every grant Supabase gives
-- anon and authenticated on new public tables by default is revoked below.

create table public.email_leads (
  id uuid primary key default gen_random_uuid(),
  email text not null check (char_length(email) between 3 and 254 and email like '%_@_%'),
  tool_slug text not null check (tool_slug ~ '^[a-z][a-z0-9-]{1,40}$'),
  source text not null default 'after-first-use' check (source ~ '^[a-z][a-z0-9-]{0,39}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.email_leads is
  'Marketing emails left in a tool after first use. Server-only (service role). Not accounts.';

-- One row per address per tool, whatever the letter case.
create unique index email_leads_email_tool_key
  on public.email_leads (lower(email), tool_slug);

create index email_leads_created_at_idx
  on public.email_leads (created_at desc);

create trigger email_leads_set_updated_at
  before update on public.email_leads
  for each row execute function public.set_updated_at();

alter table public.email_leads enable row level security;

-- One policy per operation, all closed: only the service role (which bypasses RLS) touches rows.
create policy "email_leads: no select"
  on public.email_leads for select to anon, authenticated
  using (false);

create policy "email_leads: no insert"
  on public.email_leads for insert to anon, authenticated
  with check (false);

create policy "email_leads: no update"
  on public.email_leads for update to anon, authenticated
  using (false) with check (false);

create policy "email_leads: no delete"
  on public.email_leads for delete to anon, authenticated
  using (false);

-- Supabase's default privileges grant anon and authenticated everything on new tables in public.
revoke all on public.email_leads from public, anon, authenticated;
grant select, insert, update, delete on public.email_leads to service_role;
