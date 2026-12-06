When an owner misses a call while on a job, the caller gets a text within seconds asking what they need, and the owner sees the reply in one list. It won't be a phone system, answering service, AI receptionist or CRM.

# Missed Call Text-Back

Speedy SaaS tool `missed-call`. Lives at `https://missed-call.naplesaiagency.com`. Ticket: [Missed-call M1: scaffold the missed-call app](https://app.clickup.com/t/1dfc7p9xnhv).

## Run it

```bash
cp apps/missed-call/.env.example apps/missed-call/.env.local   # fill in the shared Supabase values
pnpm dev --filter @speedy/missed-call                        # http://localhost:3002
pnpm turbo run typecheck lint test --filter @speedy/missed-call...
pnpm test:e2e --filter @speedy/missed-call                   # builds, starts, runs Playwright on a phone viewport
```

## No account needed

Start goes straight to `/setup`. Signed out, the owner types a business name, checks the text,
pastes the number they missed and taps once: Messages opens with the text ready. The name, the
text and the numbers texted back stay in this phone's localStorage ("saved on this phone only");
nothing about the owner or the caller is sent to us. After the first text-back the email prompt
(`@speedy/ui/email-prompt`) asks for a marketing email, stored by `POST /api/leads` in
`public.email_leads`. Signing in later does not move the phone's text to the account: the owner
saves it once in the setup form; the "Texted back from this phone" list keeps showing. `/calls`
(the call list, which needs the server) stays behind sign-in.

## Webhooks

`POST /api/voice/incoming` is the only provider webhook so far. Point the Twilio number's "A call comes in" and "Call status changes" at it (see `packages/sms/README.md`). Each request is checked against Twilio's signature first; a bad or missing one gets a 403 and nothing is read or written. A call that rings (direct, or forwarded by the owner's no-answer forwarding) is logged as missed, the caller gets the owner's template (the after-hours one outside the line's quiet hours, America/New_York unless the line says otherwise), then a short spoken greeting. The same caller is texted at most once in 24 hours, blocked numbers never, and a retried webhook never twice. Locally `SMS_PROVIDER=fake` sends nothing.

Calls with a hidden caller ID (anonymous, restricted, unknown) and calls from outside the US are answered with a short spoken message. Hidden caller ID calls are not logged and nothing is texted, because there is no number to text. Calls from non-US numbers are logged but never texted.

## Layout

```
src/app/        routes: landing (/), sign-in, auth/callback, opengraph-image
src/components/ presentational pieces for this tool only (shared ones go in @speedy/ui)
src/features/   one folder per user-facing flow: server actions, queries, UI
src/lib/        helpers that are specific to this tool
src/hooks/      client hooks
src/config/     env.ts (createEnv) and constants
tests/          Playwright one-moment test(s); tests/unit for Vitest
tool.config.ts  slug, name, scope line, schema, dev port, URL
```

## Database

This tool's tables live in the Postgres schema `missed_call` in the shared Supabase project.
Migrations go in `packages/db/supabase/migrations/` (one was created with the scaffold). Every
table has RLS with a policy per operation. After a migration run `pnpm db:types` and commit.
Expose the schema to the API: `api.schemas` in `packages/db/supabase/config.jsonc` locally and
the hosted project's API settings in production.

## Deploy (Railway, one service per tool)

Everything to do, with the production values, is in [LAUNCH.md](./LAUNCH.md): Supabase migrations
and exposed schema, every environment variable, Twilio webhooks, account protection, A2P 10DLC and
a smoke test. In short:

- Root directory: repository root (the build needs the workspace)
- Config path: `apps/missed-call/railway.json` (Railpack, `pnpm turbo build --filter=@speedy/missed-call`,
  start `pnpm --filter @speedy/missed-call start`, health check `/`)
- Watch paths: `apps/missed-call/**`, `packages/**`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `turbo.json`
- Env vars: everything in `.env.example`; `SMS_WEBHOOK_PUBLIC_URL` is required in production
- Domain: `missed-call.naplesaiagency.com`
- Do not show the tool to owners until texting registration (A2P 10DLC) is approved

## Definition of Done (from CLAUDE.md)

- [x] Registry entry in `packages/registry` (status stays `building` until the engineer says `live`)
- [x] `<NaplesFooter />` in the root layout
- [x] Landing page with title, description and Open Graph image
- [x] This README opens with the scope line
- [x] `.env.example` complete
- [x] Playwright test for the one-moment flow on a phone viewport (`tests/one-moment.spec.ts`)
- [x] RLS on every table, types updated (`packages/db/src/database.types.ts` is hand-maintained until the Supabase CLI regenerates it)
