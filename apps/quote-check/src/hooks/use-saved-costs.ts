'use client';

import { useMemo, useSyncExternalStore } from 'react';

import type { CostsForm } from '@/features/quote-check/parse-form';
import { readSavedCosts } from '@/features/quote-check/saved-costs';
import { createSavedCostsStore } from '@/features/quote-check/saved-costs-store';

const store = createSavedCostsStore(localStore);

/**
 * The owner's costs form saved on this phone. Returns the form (null when none is saved), a
 * save function, and whether storage has been read yet (false during the server render).
 */
export function useSavedCosts(): [CostsForm | null, (form: CostsForm) => void, boolean] {
  const raw = useSyncExternalStore(subscribe, store.getSnapshot, getServerSnapshot);
  const saved = useMemo(() => (raw ? readSavedCosts({ getItem: () => raw }) : null), [raw]);

  return [saved, store.save, raw !== undefined];
}

// Same-tab saves come through the store; other tabs through the window "storage" event.
function subscribe(listener: () => void): () => void {
  const unsubscribe = store.subscribe(listener);
  window.addEventListener('storage', listener);
  return () => {
    unsubscribe();
    window.removeEventListener('storage', listener);
  };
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
