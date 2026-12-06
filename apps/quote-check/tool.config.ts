/**
 * Facts about this tool that the landing page, metadata and registry entry share.
 * Keep the scope line identical to the first line of README.md.
 */
export const tool = {
  slug: 'quote-check',
  name: 'Quote Check',
  /** One line: what it does and what it won't. */
  scope:
    "Quote Check tells an owner the lowest price a job can go before it loses money, and what their planned price pays per man-hour. It won't suggest market rates, build or send quotes, store customers or do bookkeeping.",
  /** Owner-facing landing headline: second person, plain, for the trade. */
  headline: 'Know your floor before you give the price.',
  /** Owner-facing landing lede: what happens for them. `scope` is for the README and DoD only. */
  lede: 'Put in what the business costs you and the job in front of you. You get the lowest price that still covers your costs, and what your price pays per man-hour.',
  /** Shown in <title> and link previews. Plain, specific, for the trade, not about AI. */
  description:
    'Check a job price against your own costs before you quote it: your break-even price, your price at your margin, and what it pays per man-hour.',
  /** Local dev port. Production uses $PORT from Railway. */
  devPort: 3004,
  /** Production URL. Set when the subdomain exists. */
  url: 'https://quote-check.naplesaiagency.com',
} as const;

export type ToolConfig = typeof tool;
