import { z } from 'zod';

/**
 * When the email prompt shows, kept on the device only (localStorage, one key per tool).
 *
 * - Hidden until the owner has finished the tool's core action once (value first).
 * - Dismissed: hidden. It asks once more only after a later use at least REASK_AFTER_MS after
 *   the dismissal; a second dismissal is final.
 * - Never again once an email was left.
 */
const leadPromptStateSchema = z.object({
  valueCount: z.number().int().nonnegative(),
  lastValueAt: z.iso.datetime().nullable(),
  dismissCount: z.number().int().nonnegative(),
  lastDismissedAt: z.iso.datetime().nullable(),
  submittedAt: z.iso.datetime().nullable(),
});

export type LeadPromptState = z.infer<typeof leadPromptStateSchema>;

export const EMPTY_LEAD_PROMPT_STATE: LeadPromptState = {
  valueCount: 0,
  lastValueAt: null,
  dismissCount: 0,
  lastDismissedAt: null,
  submittedAt: null,
};

export const REASK_AFTER_MS = 3 * 24 * 60 * 60 * 1000;

const MAX_DISMISSALS = 2;

/** Fired on window whenever this device's prompt state changes, so a mounted prompt re-reads it. */
export const LEAD_PROMPT_CHANGED = 'speedy:lead-prompt-changed';

/** The localStorage key for one tool's prompt state. */
export const leadPromptKey = (toolSlug: string): string => `speedy:lead-prompt:${toolSlug}`;

/** Read saved state; anything missing or malformed counts as a fresh device. */
export const parseLeadPromptState = (raw: string | null): LeadPromptState => {
  if (!raw) return EMPTY_LEAD_PROMPT_STATE;
  try {
    const parsed = leadPromptStateSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : EMPTY_LEAD_PROMPT_STATE;
  } catch {
    return EMPTY_LEAD_PROMPT_STATE;
  }
};

/** The owner finished the core action (texted a customer, sent the link). */
export const recordValue = (state: LeadPromptState, now: Date): LeadPromptState => ({
  ...state,
  valueCount: state.valueCount + 1,
  lastValueAt: now.toISOString(),
});

export const recordDismissal = (state: LeadPromptState, now: Date): LeadPromptState => ({
  ...state,
  dismissCount: state.dismissCount + 1,
  lastDismissedAt: now.toISOString(),
});

export const recordSubmitted = (state: LeadPromptState, now: Date): LeadPromptState => ({
  ...state,
  submittedAt: now.toISOString(),
});

/** Whether the prompt should show now. Pure, so the rules are tested without a browser. */
export const shouldShowPrompt = (state: LeadPromptState, now: Date): boolean => {
  if (state.submittedAt || state.valueCount === 0) return false;
  if (state.dismissCount === 0) return true;
  if (state.dismissCount >= MAX_DISMISSALS || !state.lastDismissedAt || !state.lastValueAt) {
    return false;
  }
  const dismissedAt = Date.parse(state.lastDismissedAt);
  const usedAgainAfter = Date.parse(state.lastValueAt) > dismissedAt;
  return usedAgainAfter && now.getTime() - dismissedAt >= REASK_AFTER_MS;
};

/** Read this tool's state from localStorage. Null in private mode or on the server. */
export const readLeadPromptRaw = (toolSlug: string): string | null => {
  try {
    return window.localStorage.getItem(leadPromptKey(toolSlug));
  } catch {
    return null;
  }
};

/** Apply a change to this tool's saved state and tell any mounted prompt. */
export const updateLeadPromptState = (
  toolSlug: string,
  change: (state: LeadPromptState, now: Date) => LeadPromptState,
): void => {
  const next = change(parseLeadPromptState(readLeadPromptRaw(toolSlug)), new Date());
  try {
    window.localStorage.setItem(leadPromptKey(toolSlug), JSON.stringify(next));
  } catch {
    // Private mode: nothing is remembered, so the prompt simply never shows.
    return;
  }
  window.dispatchEvent(new Event(LEAD_PROMPT_CHANGED));
};

/**
 * Call when the owner finishes the tool's core action. The email prompt only ever shows after
 * this has been called at least once on this device.
 */
export const markCoreActionDone = (toolSlug: string): void => {
  updateLeadPromptState(toolSlug, recordValue);
};
