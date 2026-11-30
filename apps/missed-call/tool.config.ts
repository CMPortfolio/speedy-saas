/**
 * Facts about this tool that the landing page, metadata and registry entry share.
 * Keep the scope line identical to the first line of README.md.
 */
export const tool = {
  slug: 'missed-call',
  name: 'Missed Call Text-Back',
  /** One line: what it does and what it won't. Replace the placeholder. */
  scope:
    "When an owner misses a call while on a job, the caller gets a text within seconds asking what they need, and the owner sees the reply in one list. It won't be a phone system, answering service, AI receptionist or CRM.",
  /** Owner-facing landing headline: second person, plain, for the trade. */
  headline: 'Miss a call, still get the job.',
  /** Owner-facing landing lede: what happens for them. `scope` is for the README and DoD only. */
  lede: 'Missed a call on a job? Text the caller back from your own phone in one tap, with a message that asks what they need.',
  /** Shown in <title> and link previews. Plain, specific, for the trade, not about AI. */
  description:
    'Missed a call on a job? Text the caller back from your own phone in one tap, with your saved message.',
  /** Postgres schema for this tool's own tables. */
  schema: 'missed_call',
  /** Local dev port. Production uses $PORT from Railway. */
  devPort: 3002,
  /** Production URL. Set when the subdomain exists. */
  url: 'https://missed-call.naplesaiagency.com',
} as const;

export type ToolConfig = typeof tool;
