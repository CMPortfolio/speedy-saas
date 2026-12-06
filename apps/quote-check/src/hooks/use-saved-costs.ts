'use client';

import { useCallback, useMemo, useSyncExternalStore } from 'react';

import type { CostsForm } from '@/features/quote-check/parse-form';
import {
  SAVED_COSTS_KEY,
  readSavedCosts,
  writeSavedCosts,
} from '@/features/quote-check/saved-costs';

// localStorage as an external store. Same-tab saves notify through `listeners`, other tabs
// through the "storage" event. Only if the save itself fails (private mode, full storage) do the
// costs live in `fallbackRaw` for the life of the page, so the check still works.
const listeners = new Set<() => void>();
let fallbackRaw: string | null = null;

/**
 * The owner's costs form saved on this phone. Returns the form (null when none is saved), a
 * save function, and whether storage has been read yet (false during the server render).
 */
export function useSavedCosts(): [CostsForm | null, (form: CostsForm) => void, boolean] {
  const raw = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const saved = useMemo(() => (raw ? readSavedCosts({ getItem: () => raw }) : null), [raw]);

  const save = useCallback((form: CostsForm) => {
    const isStored = writeSavedCosts(localStore(), form);
    fallbackRaw = isStored ? null : JSON.stringify(form);
    for (const listener of listeners) listener();
  }, []);

  return [saved, save, raw !== undefined];
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

function getSnapshot(): string | null {
  try {
    return fallbackRaw ?? localStore()?.getItem(SAVED_COSTS_KEY) ?? null;
  } catch {
    return fallbackRaw;
  }
}

// Unknown on the server and the first client render: undefined means "not read yet".
function getServerSnapshot(): string | null | undefined {
  return undefined;
}

function localStore(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}
