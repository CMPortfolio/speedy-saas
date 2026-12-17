Paste or upload up to 10 job addresses, with how long each job takes, and get the shortest driving order, your day’s schedule, the time and gas you save, and a one-tap Google Maps link. It won’t track you live, text customers, or need an account.

<!-- prettier-ignore -->
# Route Planner

Speedy SaaS tool `route-planner`. Lives at `https://route-planner.naplesaiagency.com`. Ticket: CU-1dfc7p9ywte. Design: `docs/superpowers/specs/2026-12-16-route-planner-design.md`.

Status in the registry: `beta` (not `live` until Chris says so).

## Run it

```bash
cp apps/route-planner/.env.example apps/route-planner/.env.local
pnpm dev --filter @speedy/route-planner                        # http://localhost:3004
ROUTE_PROVIDERS=fake pnpm dev --filter @speedy/route-planner   # no calls to OpenStreetMap
pnpm turbo run typecheck lint test --filter @speedy/route-planner...
pnpm test:e2e --filter @speedy/route-planner                   # builds, starts with fake providers, runs Playwright on a phone viewport
```

## How it works

1. `POST /api/plan` validates `{ start?, stops[1..10], returnToStart }` with Zod and rate-limits
   to 20 plans per IP per hour (in memory).
2. Each address is geocoded with OpenStreetMap Nominatim (server side, 1 request per second
   through one queue, LRU cache, `countrycodes=us`, biased to the SWFL viewbox).
3. Drive times and distances come from the public OSRM `table` service. If OSRM fails, a
   straight-line estimate (haversine × 1.35 at 35 mph) is used and the page says "estimated".
4. Held-Karp dynamic programming finds the exact fastest order (at most 11 points: the start
   plus 10 stops) from a fixed start, with an open end or a return to start.
5. The page shows the order, leg times, totals, savings against the typed order, a Google Maps
   link and a copy button. Gas savings are miles saved ÷ mpg × price, both editable.

Providers sit behind `Geocoder` and `MatrixProvider` (`src/features/route/providers/types.ts`),
so Google can be swapped in later through env. That swap is a follow-up ticket and is required
before any paid marketing push.

## Privacy

Addresses go to Nominatim and OSRM only, are never stored, and never reach the logs or
PostHog. PostHog runs with autocapture and session recording off.

## Layout

```
src/app/              landing (/), privacy, api/plan, opengraph-image
src/features/route/   solver, savings, Maps link, parsing, providers, plan service, API handler
src/features/planner/ the client planner UI
src/components/       analytics provider (the only place posthog-js is imported)
public/               route-planner-template.csv
tests/                Playwright one-moment test; tests/unit for Vitest
```

## Deploy (Railway, one service per tool)

- Root directory: repository root (the build needs the workspace)
- Build command: `pnpm install --frozen-lockfile && pnpm turbo build --filter=@speedy/route-planner`
- Start command: `pnpm --filter @speedy/route-planner start`
- Watch paths: `apps/route-planner/**`, `packages/**`, `pnpm-lock.yaml`
- Health check path: `/`
- Env vars: everything in `.env.example` (no Supabase), plus `PORT` (Railway sets it) and
  `NODE_ENV=production`. Never set `ROUTE_PROVIDERS=fake` on Railway; the app refuses it there.
- Domain: `route-planner.naplesaiagency.com` (CNAME in Cloudflare to the Railway domain, DNS-only)

## Definition of Done (from CLAUDE.md)

- [x] Registry entry in `packages/registry` (status `beta`)
- [x] `<NaplesFooter />` in the root layout
- [x] Landing page with title, description and Open Graph image
- [x] This README opens with the scope line
- [x] `.env.example` complete
- [x] Playwright test for the one-moment flow on a phone viewport
- [x] No tables (no database), so no RLS or migration
