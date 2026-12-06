/**
 * The registry of every Naples AI tool and the website. One entry per product.
 * Tools read it through `@speedy/registry/select` to render "More from Naples AI".
 *
 * Status rule (CLAUDE.md): set `live` only when the engineer says the tool is shipping.
 */

/** Trades and moments a tool is for. Used to pick related tools in the footer. */
export type TradeTag =
  | 'home-services'
  | 'lawn'
  | 'pool'
  | 'outdoor'
  | 'hvac'
  | 'plumbing'
  | 'electrical'
  | 'cleaning'
  | 'restaurants'
  | 'retail'
  | 'professional-services'
  | 'marketing'
  | 'scheduling'
  | 'education'
  | 'general';

export type ToolStatus = 'building' | 'live';

export type ToolKind = 'tool' | 'website';

export interface Tool {
  /** URL-safe id, also the app folder name for Speedy SaaS tools (e.g. `job-photos`). */
  slug: string;
  /** Display name. */
  name: string;
  /** One line, plain and specific: what it does for an owner. */
  pitch: string;
  /** Public URL of the tool. */
  url: string;
  /** Who the tool is for. At least one. */
  tradeTags: readonly TradeTag[];
  status: ToolStatus;
  kind: ToolKind;
  /** False keeps a live tool out of the "More from Naples AI" footer. Defaults to shown. */
  inFooter?: boolean;
  /**
   * True for the Speedy SaaS trade tools (the apps in this monorepo, built by `pnpm new-tool`).
   * Only these appear in the in-tool "Is this a problem you face?" panel.
   */
  speedySaas?: boolean;
  /**
   * The owner's problem as a plain question ("Missing calls while you are on a job?"), shown in
   * the in-tool panel. Falls back to `pitch` if absent.
   */
  problem?: string;
}

export const TOOLS: readonly Tool[] = [
  {
    slug: 'naples-ai',
    name: 'Naples AI',
    pitch: 'Small tools and AI help for Southwest Florida businesses.',
    url: 'https://naplesaiagency.com',
    tradeTags: ['general'],
    status: 'live',
    kind: 'website',
  },
  {
    slug: 'milo',
    name: 'MILO',
    pitch: 'Lesson plans for teachers, ready in minutes.',
    // Railway project "milo", service milo-prod, custom domain app.milolessons.com.
    // Out of the footer (Chris, 2026-11-30): a teachers' app isn't relevant to trades owners.
    url: 'https://app.milolessons.com',
    tradeTags: ['education'],
    status: 'live',
    kind: 'tool',
    inFooter: false,
  },
  {
    slug: 'mia',
    name: 'MIA',
    pitch: 'A learning app that teaches one skill at a time.',
    // Railway project "MIA-Learning", custom domain mialearning.com.
    url: 'https://mialearning.com',
    tradeTags: ['education', 'general'],
    status: 'live',
    kind: 'tool',
  },
  {
    slug: 'easyboard',
    name: 'EasyBoard',
    pitch: 'A simple board that keeps the week’s jobs in order.',
    // No Railway record yet. Placeholder subdomain; confirm the URL before setting status to live.
    url: 'https://easyboard.naplesaiagency.com',
    tradeTags: ['home-services', 'scheduling', 'general'],
    status: 'building',
    kind: 'tool',
  },
  {
    slug: 'duelendar',
    name: 'Duelendar',
    pitch: 'A shared calendar for two, so plans never clash.',
    // Railway project "duelendar", service web, custom domain duelendar.com.
    url: 'https://duelendar.com',
    tradeTags: ['scheduling', 'general'],
    status: 'live',
    kind: 'tool',
  },
  {
    slug: 'job-photos',
    name: 'Job Photos',
    pitch: 'Before and after photos of the job, sent to the customer as one link.',
    // Live since 2026-11-30 (Chris: "lets get everything live for users today").
    url: 'https://job-photos.naplesaiagency.com',
    tradeTags: ['home-services', 'hvac', 'plumbing', 'electrical', 'cleaning', 'lawn', 'pool'],
    status: 'live',
    kind: 'tool',
    speedySaas: true,
    problem: 'Customers ask for proof the job got done, and your photos are buried on your phone?',
  },
  {
    slug: 'missed-call',
    name: 'Missed Call Text-Back',
    pitch: 'Missed a call on a job? Text the caller back from your phone in one tap.',
    // Live since 2026-11-30. Texts go from the owner's own phone (Chris's decision), so no
    // texting provider or A2P registration is needed.
    url: 'https://missed-call.naplesaiagency.com',
    tradeTags: ['home-services', 'plumbing', 'hvac', 'electrical', 'cleaning'],
    status: 'live',
    kind: 'tool',
    speedySaas: true,
    problem: 'Missing calls while you are on a job, and the customer calls the next company?',
  },
  {
    slug: 'rain-day',
    name: 'Rain Day',
    pitch: 'Rained out? Pick the day and the new day, then text each customer from your phone.',
    // Live since 2026-11-30. Texts go from the owner's own phone (Chris's decision).
    url: 'https://rain-day.naplesaiagency.com',
    tradeTags: ['lawn', 'pool', 'outdoor', 'home-services'],
    status: 'live',
    kind: 'tool',
    speedySaas: true,
    problem: 'Rained out and now you have to text every customer by hand?',
  },
  // new-tool: entries are added above this line. Keep this comment.
];
