import { describe, expect, it, vi } from 'vitest';

import { SAVED_COSTS_KEY } from '@/features/quote-check/saved-costs';
import { createSavedCostsStore } from '@/features/quote-check/saved-costs-store';

import type { CostsForm } from '@/features/quote-check/parse-form';

const FORM: CostsForm = {
  truckFuel: '600',
  insurance: '350',
  equipment: '300',
  phoneSoftware: '120',
  other: '130',
  payPerHour: '25',
  hoursPerWeek: '40',
  crewSize: '2',
  marginPercent: '30',
  trade: 'lawn',
};

function workingStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
  };
}

function refusingStorage() {
  return {
    getItem: () => null,
    setItem: () => {
      throw new Error('QuotaExceededError');
    },
  };
}

describe('saved costs store', () => {
  it('saves to storage and tells subscribers', () => {
    const storage = workingStorage();
    const store = createSavedCostsStore(() => storage);
    const listener = vi.fn();
    store.subscribe(listener);

    store.save(FORM);

    expect(listener).toHaveBeenCalledTimes(1);
    expect(storage.map.get(SAVED_COSTS_KEY)).toBe(JSON.stringify(FORM));
    expect(store.getSnapshot()).toBe(JSON.stringify(FORM));
  });

  it('keeps the costs in memory when storage refuses the save', () => {
    const store = createSavedCostsStore(refusingStorage);

    store.save(FORM);

    expect(store.getSnapshot()).toBe(JSON.stringify(FORM));
  });

  it('keeps the costs in memory when there is no storage at all', () => {
    const store = createSavedCostsStore(() => null);

    store.save(FORM);

    expect(store.getSnapshot()).toBe(JSON.stringify(FORM));
  });

  it('reads storage, not a stale memory copy, after a successful save', () => {
    const storage = workingStorage();
    const store = createSavedCostsStore(() => storage);
    store.save(FORM);

    storage.map.delete(SAVED_COSTS_KEY); // e.g. cleared in another tab

    expect(store.getSnapshot()).toBeNull();
  });

  it('drops the memory copy once a later save reaches storage', () => {
    const storage = workingStorage();
    let isRefusing = true;
    const store = createSavedCostsStore(() => (isRefusing ? refusingStorage() : storage));
    store.save(FORM);

    isRefusing = false;
    store.save(FORM);
    storage.map.delete(SAVED_COSTS_KEY);

    expect(store.getSnapshot()).toBeNull();
  });

  it('reads as nothing saved when storage throws on read', () => {
    const store = createSavedCostsStore(() => ({
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => undefined,
    }));

    expect(store.getSnapshot()).toBeNull();
  });

  it('stops telling a listener once it unsubscribes', () => {
    const store = createSavedCostsStore(workingStorage);
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);

    unsubscribe();
    store.save(FORM);

    expect(listener).not.toHaveBeenCalled();
  });
});
