import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { connectTestDb, isDenied, type TestDb, type TestUser } from './harness';

/**
 * SECURITY DEFINER helpers must not be callable by anon over /rest/v1/rpc. Postgres grants
 * EXECUTE to PUBLIC by default, so each one needs an explicit revoke. The RLS policies that call
 * the policy helpers are all `to authenticated`, so authenticated (and service_role) keep EXECUTE.
 * Guards migration 20261130170000_revoke_anon_definer_helpers.sql.
 */
const POLICY_HELPERS = [
  'job_photos.owns_job(uuid)',
  'public.is_org_member(uuid)',
  'public.is_org_owner(uuid)',
  'public.org_has_members(uuid)',
] as const;

const TRIGGER_FUNCTION = 'public.handle_new_user()';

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
    it.each(POLICY_HELPERS)('anon cannot execute %s', async (signature) => {
      if (!db) return;
      const call = `select ${signature.replace('(uuid)', '(gen_random_uuid())')}`;

      const attempt = db.as(null, (c) => c.query(call));

      await expect(attempt).rejects.toSatisfy(isDenied);
      expect(await canExecute('anon', signature)).toBe(false);
      expect(await grantedToPublic(signature)).toBe(false);
    });

    it.each(POLICY_HELPERS)(
      'authenticated and service_role still execute %s',
      async (signature) => {
        if (!db) return;
        const call = `select ${signature.replace('(uuid)', '(gen_random_uuid())')} as result`;

        const asUser = await db.as(alice, (c) => c.query<{ result: boolean }>(call));
        const asService = await db.asService((c) => c.query<{ result: boolean }>(call));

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
  },
);
