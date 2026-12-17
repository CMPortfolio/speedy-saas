# Route Planner: job length, day schedule, "How it works"

Ticket: CU-1dfc7p9yww4. Chris asked for it on 2026-12-17.

## Decision

Job length does not change the best order. The time spent on site is the same whatever the order, so the shortest drive is still the best day. Job length sets the schedule: when the owner arrives at each stop and when the day ends. Appointment windows would change the order. They are a separate, later ticket.

## Behaviour

Everything below runs in the browser, so `/api/plan` does not change.

- **"Leaving at":** a time input above the stops. It defaults to 8:00 AM, and it is remembered in localStorage.
- **"Time on site" for each stop:** a select with the options Not set, 15 min, 30 min, 45 min, 1 hr, 1 hr 30 min, 2 hr, 3 hr, 4 hr. The default is Not set, which counts as 0. The value carries through paste (Not set) and CSV.
- **CSV:** the parser accepts an optional column named `minutes`, `duration`, `job minutes` or `job length` (case-insensitive). The value must be a whole number from 0 to 600, and anything else counts as Not set. The template becomes `name,address,minutes` with sample values.
- **Result, per stop:** each stop shows "Arrive 8:25 AM", plus "· leave 9:10 AM" when a time is set. The first stop is the start, so it shows the leave time only.
- **Result, summary:** shows "Done by 2:45 PM" with "4 hr 10 min driving + 3 hr on jobs". If the end time passes midnight, it shows "Runs past midnight".
- **One more job:**
  - Let X be the saved minutes against the typed order, and M the average set job length, or 30 min if none is set.
  - If X ≥ M, show "That's enough time for one more {M}-minute job."
  - If X < M but X ≥ 15, show nothing new.
- **Disclaimer:** under the schedule, show "Times use typical traffic. Google Maps adjusts for live traffic as you drive."
- **Return to start:** when "Come back to start" is on, the schedule ends with "Back at start 3:05 PM".
- **PostHog:** `plan_succeeded` gains `durations_set` (a count) and `day_minutes` (a number). No addresses or names are sent.

## "How it works" section (landing page, below the tool; exact copy)

**How it works**

1. We measure the drive between every pair of your stops, on real roads.
2. We check every possible order and keep the one with the least driving. With 10 stops that's millions of orders, and it takes under a second. No guessing.
3. We hand that order to Google Maps, which gives you turn-by-turn directions and live traffic.

Google Maps on its own keeps your stops in the order you type them. Route Planner picks the order for you.

Add how long each job takes and you'll see when you'll get to each stop and when your day is done. Job times don't change the order, because the driving is the same either way.

This section replaces the current "How it works" paragraph. Keep the "No account, nothing saved. Up to 10 stops." line and the Privacy link.

## Also

- Update the README scope line so it mentions job times and the schedule.
- Mention job length in the privacy page only if something new is stored. Nothing new is stored on the server. localStorage holds only the leaving time.
