import { describe, expect, it } from 'vitest';

import {
  SAVED_COSTS_KEY,
  clearSavedCosts,
  readSavedCosts,
  writeSavedCosts,
} from '@/features/quote-check/saved-costs';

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

function fakeStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
  };
}

describe('saved costs on this phone', () => {
  it('round-trips the costs form', () => {
    const store = fakeStorage();

    writeSavedCosts(store, FORM);

    expect(readSavedCosts(store)).toEqual(FORM);
  });

  it('returns null when nothing is saved, the data is broken or storage is missing', () => {
    const store = fakeStorage();
    expect(readSavedCosts(store)).toBeNull();

    store.setItem(SAVED_COSTS_KEY, '{oops');
    expect(readSavedCosts(store)).toBeNull();

    store.setItem(SAVED_COSTS_KEY, JSON.stringify({ ...FORM, trade: 'roofing' }));
    expect(readSavedCosts(store)).toBeNull();

    expect(readSavedCosts(null)).toBeNull();
  });

  it('does not throw when storage refuses the write (private mode, full)', () => {
    const refusing = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => undefined,
    };

    expect(() => writeSavedCosts(refusing, FORM)).not.toThrow();
  });

  it('forgets the costs on request', () => {
    const store = fakeStorage();
    writeSavedCosts(store, FORM);

    clearSavedCosts(store);

    expect(store.map.has(SAVED_COSTS_KEY)).toBe(false);
  });
});
