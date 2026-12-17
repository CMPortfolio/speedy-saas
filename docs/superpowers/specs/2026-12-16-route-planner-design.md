# Route Planner: web MVP

Ticket: CU-1dfc7p9ywte · Slug: `route-planner` · URL: route-planner.naplesaiagency.com
Source: the 2026-12-16 team meeting (Chris, Ted Coiné and a third teammate). It replaces the App Store-first plan for now. The Smart Route native branch is paused and kept as is.

## Scope line

Paste or upload up to 10 job addresses and get the shortest driving order, the time and gas you save, and a one-tap Google Maps link. It won't track you live, text customers, or need an account.

## Why

Techs lose time and gas driving stops in the wrong order. Google Maps "add stops" keeps the order you typed. Ted's framing: fit one more job into the day.

## Decisions

- **No AI. No sign-in. No database.** The owner gets value in under a minute on a phone.
- **Algorithm.** Ordering stops is the traveling-salesman problem. A* and Dijkstra find the path between two points, which Google already does. With 10 stops or fewer, Held-Karp dynamic programming gives the exact best order in milliseconds.
  - Fixed start: the "Starting from" address, or the first stop if blank.
  - The end is open by default. A toggle sets "Come back to start".
  - The cost is drive seconds.
- **Data, free with no keys (MVP):**
  - Geocoding uses OpenStreetMap Nominatim, server side only. It sends a descriptive User-Agent, is serialized to at most 1 request per second, uses an in-memory LRU cache, and sets `countrycodes=us`. Results are biased to the SWFL viewbox (-82.4,27.1,-81.2,25.8) but not bounded to it.
  - The drive-time and distance matrix uses the OSRM public `table` service. If OSRM fails, it falls back to haversine × 1.35 at 35 mph, and the UI says "estimated".
  - Each provider sits behind an interface (`Geocoder`, `MatrixProvider`), so Google can be swapped in later through env. That swap is a follow-up and is required before any paid marketing push.
- **Input:**
  - A list of address rows, with Add and Remove.
  - A paste box that takes one address per line.
  - A CSV upload. A downloadable template is `route-planner-template.csv` with columns `name,address`.
  - Header detection also accepts a single `address` / `street address` column, and HubSpot's export columns `Street Address`, `City`, `State/Region`, `Postal Code`.
  - Inputs are capped at 10 stops and 200 characters per address. Extra rows are dropped and the page says so.
- **Unmatched address.** When an address can't be found, that row is flagged as "We couldn't find this address. Check it and try again." No plan is made until every row resolves or is removed.
- **Output:**
  - The ordered list with leg times.
  - The total drive time and miles.
  - Savings against the order typed: minutes and miles saved, and gas dollars saved. Gas dollars are miles saved ÷ 15 mpg × $3.20/gal. Both values can be edited under "Gas math".
  - "Open in Google Maps" builds the URL `https://www.google.com/maps/dir/?api=1&origin=…&destination=…&waypoints=a|b|c&travelmode=driving`. It uses the resolved addresses, URL-encoded, with up to 9 waypoints, which fits start plus 10 stops.
  - "Copy route" copies the list as text.
  - If the typed order is already the best, the page says "Your order was already the fastest."
- **Landing page:**
  - The hero has the value proposition in 5 words or fewer, an A/B/C test through the PostHog multivariate flag `value-prop`:
    - A, the control: "Fewer miles. More jobs."
    - B: "Cut your gas bill."
    - C: "Fit one more job in."
  - The subline is the same for all three: "Paste your stops. Get the fastest order. Open it in Google Maps."
  - The tool sits right on the page, above the fold on a phone.
- **PostHog:**
  - Read from env: `NEXT_PUBLIC_POSTHOG_KEY` and `NEXT_PUBLIC_POSTHOG_HOST`, defaulting to https://us.i.posthog.com. With no key, every call is a no-op and the page uses variant A.
  - Events:
    - `landing_viewed`
    - `stops_added` {count, method: typed|paste|csv}
    - `template_downloaded`
    - `plan_requested` {count}
    - `plan_succeeded` {count, minutes_saved, miles_saved, gas_saved_usd, estimated}
    - `plan_failed` {reason}
    - `maps_opened` {count}
    - `route_copied`
    - `trade_selected` {trade}
  - Each event carries the `value-prop` variant.
  - Never send addresses or names to PostHog.
  - Autocapture and session recording stay off for this MVP, so no addresses leak.
- **Trade question.** After a plan, the page asks "What's your trade?" with these choices: Plumbing, HVAC, Landscaping, Flower delivery, Home health, Home inspection, Other. It sends `trade_selected`, which captures the segment.
- **API.** `POST /api/plan` takes Zod-validated input `{ start?: string, stops: string[1..10], returnToStart: boolean }` and returns `{ ok, data: {order, legs, totals, typedTotals, estimated, resolved[]} }` or `{ ok:false, error:{code,message, badIndexes?} }`.
  - Rate limit: 20 plans per IP per hour, in memory. A 429 shows "Too many routes for now. Try again in a few minutes."
  - Logs carry no addresses.
- **Privacy page.** It says addresses are sent to OpenStreetMap (Nominatim) and OSRM to find them and measure the drive, and that nothing is stored. It discloses PostHog usage analytics, which never include addresses.
- **House rules.** The tool uses `pnpm new-tool route-planner`, NaplesFooter, a registry entry with status `beta` (not `live` until Chris says), landing metadata, an OG image, the README scope line, `.env.example`, and a Playwright one-moment test that uses a fake provider (`ROUTE_PROVIDERS=fake`) so CI never calls OSM.

## Not now

Live GPS, texts, sign-in, job duration and time windows (a possible premium step), CRM API connections, Google APIs, saving routes.
