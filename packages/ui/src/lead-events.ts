export type LeadCapturedEvent = { toolSlug: string; source: string };

/**
 * The one place a captured lead is reported for analytics. It does nothing yet: the PostHog
 * ticket wires it up, and the email prompt is its only caller. Never pass the email in.
 */
export const trackLeadCaptured = (_event: LeadCapturedEvent): void => {
  // Analytics is not installed yet (separate ticket); the call site is ready.
};
