'use client';

import { useMemo, useSyncExternalStore } from 'react';

import {
  DEVICE_CUSTOMERS_KEY,
  parseDeviceCustomers,
  type DeviceCustomer,
} from '@/features/rain-day/device-customers';

const CHANGED = 'rain-day:device-customers-changed';

/**
 * The customer list kept on this phone for an owner who has not signed in. The server has no
 * localStorage, so it renders an empty list and the phone fills it in.
 */
export const useDeviceCustomers = (): readonly [
  DeviceCustomer[],
  (next: readonly DeviceCustomer[]) => void,
] => {
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  const customers = useMemo(() => parseDeviceCustomers(raw), [raw]);
  return [customers, saveDeviceCustomers] as const;
};

const saveDeviceCustomers = (next: readonly DeviceCustomer[]): void => {
  try {
    window.localStorage.setItem(DEVICE_CUSTOMERS_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(CHANGED));
  } catch {
    // Storage blocked or full: the list cannot be kept on this phone.
  }
};

const readRaw = (): string | null => {
  try {
    return window.localStorage.getItem(DEVICE_CUSTOMERS_KEY);
  } catch {
    return null;
  }
};

const subscribe = (onChange: () => void): (() => void) => {
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGED, onChange);
  };
};
