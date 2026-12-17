/**
 * Facts about this tool that the landing page, metadata and registry entry share.
 * Keep the scope line identical to the first line of README.md.
 */
export const tool = {
  slug: 'route-planner',
  name: 'Route Planner',
  /** One line: what it does and what it won't. */
  scope:
    'Paste or upload up to 10 job addresses, with how long each job takes, and get the shortest driving order, your day’s schedule, the time and gas you save, and a one-tap Google Maps link. It won’t track you live, text customers, or need an account.',
  /** Landing headline, variant A (the control of the `value-prop` test). */
  headline: 'Fewer miles. More jobs.',
  /** Landing subline, the same for every variant. */
  lede: 'Paste your stops. Get the fastest order. Open it in Google Maps.',
  /** Shown in <title> and link previews. Plain, specific, for the trade, not about AI. */
  description:
    'Paste up to 10 job addresses and get the fastest driving order, the time and gas you save, and a one-tap Google Maps link.',
  /** No database: this tool stores nothing. Kept for the scaffold's shape. */
  schema: 'route_planner',
  /** Local dev port. Production uses $PORT from Railway. */
  devPort: 3004,
  /** Production URL. Set when the subdomain exists. */
  url: 'https://route-planner.naplesaiagency.com',
} as const;

export type ToolConfig = typeof tool;
