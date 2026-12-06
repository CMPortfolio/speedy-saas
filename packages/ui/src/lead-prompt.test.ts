import { beforeEach, describe, expect, it } from 'vitest';

import {
  EMPTY_LEAD_PROMPT_STATE,
  LEAD_PROMPT_CHANGED,
  leadPromptKey,
  markCoreActionDone,
  parseLeadPromptState,
  recordDismissal,
  recordSubmitted,
  recordValue,
  REASK_AFTER_MS,
  shouldShowPrompt,
} from './lead-prompt';

const T0 = new Date('2026-12-05T15:00:00Z');
const later = (ms: number): Date => new Date(T0.getTime() + ms);

describe('shouldShowPrompt', () => {
  it('stays hidden until the owner has finished the core action once', () => {
    expect(shouldShowPrompt(EMPTY_LEAD_PROMPT_STATE)).toBe(false);
  });

  it('shows after the first completed core action', () => {
    const state = recordValue(EMPTY_LEAD_PROMPT_STATE, T0);

    expect(shouldShowPrompt(state)).toBe(true);
  });

  it('stays hidden after a dismissal, even after more use the same day', () => {
    const dismissed = recordDismissal(recordValue(EMPTY_LEAD_PROMPT_STATE, T0), T0);

    const usedAgain = recordValue(dismissed, later(60_000));

    expect(shouldShowPrompt(usedAgain)).toBe(false);
  });

  it('asks once more after a later use, a few days after the dismissal', () => {
    const dismissed = recordDismissal(recordValue(EMPTY_LEAD_PROMPT_STATE, T0), T0);

    const usedLater = recordValue(dismissed, later(REASK_AFTER_MS));

    expect(shouldShowPrompt(usedLater)).toBe(true);
  });

  it('waits for a use a few days after the dismissal, not just any later use', () => {
    const dismissed = recordDismissal(recordValue(EMPTY_LEAD_PROMPT_STATE, T0), T0);

    const usedSoonAfter = recordValue(dismissed, later(60 * 60 * 1000));

    expect(shouldShowPrompt(usedSoonAfter)).toBe(false);
  });

  it('does not ask again later without a new use after the dismissal', () => {
    const dismissed = recordDismissal(recordValue(EMPTY_LEAD_PROMPT_STATE, T0), T0);

    expect(shouldShowPrompt(dismissed)).toBe(false);
  });

  it('never asks a third time after two dismissals', () => {
    let state = recordDismissal(recordValue(EMPTY_LEAD_PROMPT_STATE, T0), T0);
    state = recordDismissal(recordValue(state, later(REASK_AFTER_MS)), later(REASK_AFTER_MS));

    const muchLater = later(REASK_AFTER_MS * 5);
    state = recordValue(state, muchLater);

    expect(shouldShowPrompt(state)).toBe(false);
  });

  it('never asks again once an email was left', () => {
    const submitted = recordSubmitted(recordValue(EMPTY_LEAD_PROMPT_STATE, T0), T0);

    expect(shouldShowPrompt(recordValue(submitted, later(REASK_AFTER_MS)))).toBe(false);
  });
});

describe('parseLeadPromptState', () => {
  it('reads what was saved', () => {
    const state = recordValue(EMPTY_LEAD_PROMPT_STATE, T0);

    expect(parseLeadPromptState(JSON.stringify(state))).toEqual(state);
  });

  it('falls back to a fresh state for nothing, junk or the wrong shape', () => {
    expect(parseLeadPromptState(null)).toEqual(EMPTY_LEAD_PROMPT_STATE);
    expect(parseLeadPromptState('{not json')).toEqual(EMPTY_LEAD_PROMPT_STATE);
    expect(parseLeadPromptState('{"valueCount":"lots"}')).toEqual(EMPTY_LEAD_PROMPT_STATE);
  });
});

describe('markCoreActionDone', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('remembers the use on this device, per tool, and tells the prompt', () => {
    let heard = 0;
    const listener = () => {
      heard += 1;
    };
    window.addEventListener(LEAD_PROMPT_CHANGED, listener);

    markCoreActionDone('rain-day');
    window.removeEventListener(LEAD_PROMPT_CHANGED, listener);

    const saved = parseLeadPromptState(window.localStorage.getItem(leadPromptKey('rain-day')));
    expect(saved.valueCount).toBe(1);
    expect(window.localStorage.getItem(leadPromptKey('missed-call'))).toBeNull();
    expect(heard).toBe(1);
  });
});
