import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { connectTestDb, isDenied, type TestDb, type TestUser } from './harness';

/**
 * SECURITY DEFINER helpers must not be callable by anon over /rest/v1/rpc. Postgres grants
 * EXECUTE to PUBLIC by default, so each one needs an explicit revoke. The RLS policies that call
 * the policy helpers are all `to authenticated`, so authenticated (and service_role) keep EXECUTE.
 * Guards migration 20261130170000_revoke_anon_definer_helpers.sql.
 */
const POLICY_HELPERS = [
  { signature: 'job_photos.owns_job(uuid)', call: 'job_photos.owns_job(gen_random_uuid())' },
  { signature: 'public.is_org_member(uuid)', call: 'public.is_org_member(gen_random_uuid())' },
  { signature: 'public.is_org_owner(uuid)', call: 'public.is_org_owner(gen_random_uuid())' },
  {
    signature: 'public.org_has_members(uuid)',
    call: 'public.org_has_members(gen_random_uuid())',
  },
] as const;

const TRIGGER_FUNCTION = 'public.handle_new_user()';

/**
 * Every SECURITY DEFINER function in an app schema that anon can execute. A definer function runs
 * with its owner's rights and bypasses RLS, so a signed-out caller must never reach one by
 * accident (core migration 20261125000000_core.sql and Supabase's default privileges both give
 * anon EXECUTE on new functions). Each entry is `p.oid::regprocedure::text` with an empty
 * search_path, and needs a comment saying why anon must call it.
 */
const ANON_DEFINER_ALLOWLIST: readonly string[] = [];

/** The same for signed-in users. Each entry needs a comment saying why users must call it. */
const AUTHENTICATED_DEFINER_ALLOWLIST: readonly string[] = [
  // RLS policy helpers, called from `to authenticated` policies (20261130170000).
  'job_photos.owns_job(uuid)',
  'public.is_org_member(uuid)',
  'public.is_org_owner(uuid)',
  'public.org_has_members(uuid)',
  // The only way an owner changes a call's status; checks ownership itself.
  'missed_call.mark_call(uuid,missed_call.call_status)',
];

/**
 * Schemas Postgres or Supabase manage. Every other schema is an app schema and is covered by the
 * guard automatically. Names that don't exist (the CI checks job runs plain Postgres with only the
 * shim's auth and extensions schemas) are simply never matched.
 */
const SYSTEM_SCHEMAS = [
  'information_schema',
  'auth',
  'storage',
  'realtime',
  'extensions',
  'graphql',
  'graphql_public',
  'vault',
  'net',
  'cron',
  'pgbouncer',
  'supabase_functions',
  'supabase_migrations',
  '_realtime',
  '_analytics',
] as const;
const SYSTEM_SCHEMA_PATTERNS = ['pg\\_%', 'pgsodium%', 'supabase\\_%'] as const;

const APP_SCHEMAS_SQL = `
  select n.oid, n.nspname
  from pg_namespace n
  where n.nspname <> all ($1::text[])
    and not n.nspname like any ($2::text[])`;

let db: TestDb | null = null;
let alice: TestUser;

const canExecute = async (role: string, signature: string): Promise<boolean> => {
  if (!db) throw new Error('no db');
  const { rows } = await db.pool.query<{ allowed: boolean }>(
    "select has_function_privilege($1, $2::regprocedure, 'execute') as allowed",
    [role, signature],
  );
  return rows[0]?.allowed ?? false;
};

const grantedToPublic = async (signature: string): Promise<boolean> => {
  if (!db) throw new Error('no db');
  const { rows } = await db.pool.query<{ granted: boolean }>(
    `select exists (
       select 1
       from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) acl
       where p.oid = $1::regprocedure and acl.grantee = 0 and acl.privilege_type = 'EXECUTE'
     ) as granted`,
    [signature],
  );
  return rows[0]?.granted ?? true;
};

const appSchemas = async (): Promise<string[]> => {
  if (!db) throw new Error('no db');
  const { rows } = await db.pool.query<{ nspname: string }>(
    `with app as (${APP_SCHEMAS_SQL}) select nspname from app order by 1`,
    [SYSTEM_SCHEMAS, SYSTEM_SCHEMA_PATTERNS],
  );
  return rows.map((r) => r.nspname);
};

/** Schema-qualified signatures of app-schema definer functions `role` can execute. */
const definerFunctionsExecutableBy = async (role: string): Promise<string[]> => {
  if (!db) throw new Error('no db');
  const client = await db.pool.connect();
  try {
    await client.query('begin');
    // An empty search_path makes regprocedure print every name schema-qualified.
    await client.query("set local search_path = ''");
    const { rows } = await client.query<{ signature: string }>(
      `with app as (${APP_SCHEMAS_SQL})
       select p.oid::regprocedure::text as signature
       from pg_catalog.pg_proc p
       join app on app.oid = p.pronamespace
       where p.prosecdef and pg_catalog.has_function_privilege($3, p.oid, 'execute')
       order by 1`,
      [SYSTEM_SCHEMAS, SYSTEM_SCHEMA_PATTERNS, role],
    );
    return rows.map((r) => r.signature);
  } finally {
    await client.query('rollback').catch(() => undefined);
    client.release();
  }
};

beforeAll(async () => {
  db = await connectTestDb();
  if (!db) return;
  alice = await db.createUser();
});

afterAll(async () => {
  await db?.close();
});

describe.skipIf(!process.env.CI && !process.env.DATABASE_URL && !process.env.DB_TESTS)(
  'security definer function grants',
  () => {
    it.each(POLICY_HELPERS)('anon cannot execute $signature', async ({ signature, call }) => {
      if (!db) return;

      const attempt = db.as(null, (c) => c.query(`select ${call}`));

      await expect(attempt).rejects.toSatisfy(isDenied);
      expect(await canExecute('anon', signature)).toBe(false);
      expect(await grantedToPublic(signature)).toBe(false);
    });

    it.each(POLICY_HELPERS)(
      'authenticated and service_role still execute $signature',
      async ({ call }) => {
        if (!db) return;
        const query = `select ${call} as result`;

        const asUser = await db.as(alice, (c) => c.query<{ result: boolean }>(query));
        const asService = await db.asService((c) => c.query<{ result: boolean }>(query));

        expect(asUser.rows).toEqual([{ result: false }]);
        expect(asService.rows).toEqual([{ result: false }]);
      },
    );

    it('nobody on the API can execute the handle_new_user trigger function', async () => {
      if (!db) return;

      const [anon, authenticated, isPublic] = await Promise.all([
        canExecute('anon', TRIGGER_FUNCTION),
        canExecute('authenticated', TRIGGER_FUNCTION),
        grantedToPublic(TRIGGER_FUNCTION),
      ]);

      expect({ anon, authenticated, isPublic }).toEqual({
        anon: false,
        authenticated: false,
        isPublic: false,
      });
    });

    it('the signup trigger still creates a profile after the revoke', async () => {
      if (!db) return;

      const user = await db.createUser();

      const profile = await db.asService((c) =>
        c.query('select id from public.profiles where id = $1', [user.id]),
      );
      expect(profile.rows).toEqual([{ id: user.id }]);
    });

    it('the guard below covers every tool schema', async () => {
      if (!db) return;

      const schemas = await appSchemas();

      expect(schemas).toEqual(
        expect.arrayContaining(['public', 'job_photos', 'missed_call', 'rain_day']),
      );
      expect(schemas).not.toEqual(expect.arrayContaining(['auth']));
    });

    it('anon can execute no SECURITY DEFINER function outside ANON_DEFINER_ALLOWLIST', async () => {
      if (!db) return;

      const executable = await definerFunctionsExecutableBy('anon');
      const unexpected = executable.filter((fn) => !ANON_DEFINER_ALLOWLIST.includes(fn));

      expect(
        unexpected,
        `anon can execute these SECURITY DEFINER functions: ${unexpected.join(', ')}. ` +
          'Revoke EXECUTE from public and anon in a migration, or add them to ' +
          'ANON_DEFINER_ALLOWLIST with a reason.',
      ).toEqual([]);
    });

    it('signed-in users can execute no SECURITY DEFINER function outside AUTHENTICATED_DEFINER_ALLOWLIST', async () => {
      if (!db) return;

      const executable = await definerFunctionsExecutableBy('authenticated');
      const unexpected = executable.filter((fn) => !AUTHENTICATED_DEFINER_ALLOWLIST.includes(fn));

      expect(
        unexpected,
        `authenticated can execute these SECURITY DEFINER functions: ${unexpected.join(', ')}. ` +
          'Revoke EXECUTE from public and authenticated in a migration, or add them to ' +
          'AUTHENTICATED_DEFINER_ALLOWLIST with a reason.',
      ).toEqual([]);
    });
  },
);
