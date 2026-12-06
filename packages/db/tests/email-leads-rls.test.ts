import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { connectTestDb, isDenied, type TestDb, type TestUser } from './harness';

let db: TestDb | null = null;
let alice: TestUser;

const INSERT = `insert into public.email_leads (email, tool_slug, source)
  values ($1, $2, 'after-first-use') returning id`;

const PRIVILEGES = 'select,insert,update,delete';

beforeAll(async () => {
  db = await connectTestDb();
  if (!db) return;
  alice = await db.createUser();
});

afterAll(async () => {
  await db?.close();
});

describe.skipIf(!process.env.CI && !process.env.DATABASE_URL && !process.env.DB_TESTS)(
  'public.email_leads',
  () => {
    it('has RLS on and no table privileges for anon or authenticated', async () => {
      if (!db) return;

      const { rows } = await db.asService((c) =>
        c.query<{ rls: boolean; anon: boolean; authed: boolean }>(
          `select c.relrowsecurity as rls,
             has_table_privilege('anon', 'public.email_leads', $1) as anon,
             has_table_privilege('authenticated', 'public.email_leads', $1) as authed
           from pg_class c where c.oid = 'public.email_leads'::regclass`,
          [PRIVILEGES],
        ),
      );

      expect(rows[0]).toEqual({ rls: true, anon: false, authed: false });
    });

    it('a signed-out visitor can neither add nor read leads', async () => {
      if (!db) return;

      const insert = db.as(null, (c) => c.query(INSERT, ['anon@resend.dev', 'missed-call']));
      const select = db.as(null, (c) => c.query('select email from public.email_leads'));

      await expect(insert).rejects.toSatisfy(isDenied);
      await expect(select).rejects.toSatisfy(isDenied);
    });

    it('a signed-in owner can neither add, read, change nor delete leads', async () => {
      if (!db) return;
      const statements = [
        'select email from public.email_leads',
        "update public.email_leads set email = 'x@resend.dev'",
        'delete from public.email_leads',
      ];

      const insert = db.as(alice, (c) => c.query(INSERT, [alice.email, 'rain-day']));

      await expect(insert).rejects.toSatisfy(isDenied);
      for (const sql of statements) {
        await expect(db.as(alice, (c) => c.query(sql))).rejects.toSatisfy(isDenied);
      }
    });

    it('the server (service role) stores a lead with a timestamp', async () => {
      if (!db) return;
      const email = `lead-${crypto.randomUUID()}@resend.dev`;

      const { rows } = await db.asService((c) =>
        c.query<{ email: string; tool_slug: string; created_at: Date }>(
          `insert into public.email_leads (email, tool_slug) values ($1, 'job-photos')
           returning email, tool_slug, created_at`,
          [email],
        ),
      );

      expect(rows[0]?.email).toBe(email);
      expect(rows[0]?.tool_slug).toBe('job-photos');
      expect(rows[0]?.created_at).toBeInstanceOf(Date);
    });

    it('keeps one row per email and tool, whatever the letter case', async () => {
      if (!db) return;
      const email = `dupe-${crypto.randomUUID()}@resend.dev`;
      await db.asService((c) => c.query(INSERT, [email, 'missed-call']));

      const otherTool = await db.asService((c) => c.query(INSERT, [email, 'rain-day']));
      const again = db.asService((c) => c.query(INSERT, [email.toUpperCase(), 'missed-call']));

      expect(otherTool.rowCount).toBe(1);
      await expect(again).rejects.toMatchObject({ code: '23505' });
    });

    it('refuses a tool slug or source that is not a plain slug', async () => {
      if (!db) return;

      // One at a time: started together, the second can reject before anything awaits it.
      await expect(
        db.asService((c) => c.query(INSERT, ['a@resend.dev', 'Bad Slug!'])),
      ).rejects.toMatchObject({ code: '23514' });
      await expect(
        db.asService((c) =>
          c.query(
            "insert into public.email_leads (email, tool_slug, source) values ('b@resend.dev', 'rain-day', $1)",
            ['x'.repeat(41)],
          ),
        ),
      ).rejects.toMatchObject({ code: '23514' });
    });
  },
);
