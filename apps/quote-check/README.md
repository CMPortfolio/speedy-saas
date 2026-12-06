Quote Check tells an owner the lowest price a job can go before it loses money, and what their planned price pays per man-hour. It won't suggest market rates, build or send quotes, store customers or do bookkeeping.

<!-- prettier-ignore -->
# Quote Check

Speedy SaaS tool `quote-check`. Lives at `https://quote-check.naplesaiagency.com`. Ticket:
[CU-1dfc7p9y9j4](https://app.clickup.com/t/1dfc7p9y9j4). To ship it, follow [LAUNCH.md](./LAUNCH.md).

## What the owner does

1. Opens the link. No account, no tutorial.
2. **Your costs** (once, about a minute): five monthly overhead lines, pay per crew hour (their
   own included), billable hours per week, usual crew size, target margin (30% to start), and an
   optional trade that only changes example wording. Saved on the phone only (localStorage key
   `quote-check.costs.v1`).
3. **This job** (about 20 seconds): hours on site, crew size, round-trip drive minutes,
   materials, optional planned price.
4. **Result**: break-even price, price at the target margin, what the planned price pays per
   man-hour, a verdict, the floor if overhead is 20% higher, "Estimate only". Copy result or
   check another job.

Nothing the owner types leaves the phone. The app has no API routes, no database and no account.

## The calculation

`src/features/quote-check/calculate.ts`, pure and unit-tested. Money is integer cents; inputs are
checked with Zod (`schemas.ts`) so nothing can divide by zero.

- billable man-hours per month = billable hours per week × 52 ÷ 12 × usual crew size
- cost per man-hour = pay per crew hour + monthly overhead ÷ billable man-hours per month
- job man-hours = (hours on site + drive minutes ÷ 60) × crew size on this job
- break-even = job man-hours × cost per man-hour + materials (rounded up to the cent)
- price at target margin = break-even ÷ (1 − margin) (rounded up to the cent)
- planned price pays per man-hour = (planned price − materials) ÷ job man-hours

Verdict for a planned price:

| Verdict          | When                                                                  |
| ---------------- | --------------------------------------------------------------------- |
| Below your floor | planned price < break-even                                            |
| Thin             | break-even ≤ planned price < price at target margin                   |
| Healthy          | planned price ≥ price at target margin (at a 0% target: ≥ break-even) |

Because drive time counts as paid time on the job, the help text asks for billable hours per
week with drive time included.

## Run it

```bash
cp apps/quote-check/.env.example apps/quote-check/.env.local   # no secrets needed
pnpm dev --filter @speedy/quote-check                        # http://localhost:3004
pnpm turbo run typecheck lint test --filter @speedy/quote-check...
pnpm test:e2e --filter @speedy/quote-check                   # builds, starts, runs Playwright on a phone viewport
```

## Layout

```
src/app/                    routes: landing (/), the check (/check), opengraph-image, robots
src/components/             the flow and its three steps
src/features/quote-check/   calculation, Zod guards, form parsing, wording, on-phone storage
src/hooks/use-saved-costs   localStorage as a React external store
tests/one-moment.spec.ts    Playwright: landing → costs → job → result, signed out
tests/unit/                 Vitest for everything in features/
tool.config.ts              slug, name, scope line, dev port, URL
```

## Database

None. Quote Check stores nothing on a server. It does not log to `public.tool_usage`, because
that table records signed-in users only. Usage counts come with PostHog
([CU-1dfc7p9y9j5](https://app.clickup.com/t/1dfc7p9y9j5)); the call site is marked with a TODO in
`src/components/quote-check-flow.tsx`.

## Deploy (Railway, one service per tool)

`railway.json` in this folder carries the build and start commands, matching the other tools.
The steps the engineer takes are in [LAUNCH.md](./LAUNCH.md).

## Definition of Done (from CLAUDE.md)

- [x] Registry entry in `packages/registry` (status `building`; `live` only when the engineer says so)
- [x] `<NaplesFooter />` in the root layout
- [x] Landing page with title, description and Open Graph image
- [x] This README opens with the scope line
- [x] `.env.example` complete
- [x] Playwright test for the one-moment flow on a phone viewport
- [x] No tables, so no RLS or type changes
