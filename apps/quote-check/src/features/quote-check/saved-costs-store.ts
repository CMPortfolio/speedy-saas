import { SAVED_COSTS_KEY, writeSavedCosts } from './saved-costs';
import type { CostsForm } from './parse-form';

type CostsStorage = Pick<Storage, 'getItem' | 'setItem'>;

export interface SavedCostsStore {
  /** Same-tab saves call the listener. Returns the unsubscribe function. */
  subscribe: (listener: () => void) => () => void;
  /** The raw saved form (JSON), or null when none is saved. */
  getSnapshot: () => string | null;
  save: (form: CostsForm) => void;
}

/**
 * The saved costs as an external store for React's useSyncExternalStore. Reads storage each
 * time. Only when a save fails (private mode, full or missing storage) does the form live in
 * memory for the life of the page, so the check still works.
 */
export function createSavedCostsStore(getStorage: () => CostsStorage | null): SavedCostsStore {
  const listeners = new Set<() => void>();
  let memoryCopy: string | null = null;

  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => {
      if (memoryCopy !== null) return memoryCopy;
      try {
        return getStorage()?.getItem(SAVED_COSTS_KEY) ?? null;
      } catch {
        // Storage blocked on read: nothing saved as far as this page can tell.
        return null;
      }
    },
    save: (form) => {
      const isStored = writeSavedCosts(getStorage(), form);
      memoryCopy = isStored ? null : JSON.stringify(form);
      for (const listener of listeners) listener();
    },
  };
}
