'use client';

import { useSyncExternalStore } from 'react';

/**
 * "Leaving at", remembered in localStorage under its own key. PostHog (when a key is set)
 * also keeps its anonymous visitor ID in the browser; see the privacy page. The server
 * render always shows the default, so hydration matches.
 */
export const DEFAULT_LEAVING_AT = '08:00';
const STORAGE_KEY = 'route-planner:leaving-at';
const VALID = /^\d{2}:\d{2}$/;

const listeners = new Set<() => void>();
let current: string | undefined;

function read(): string {
  if (current !== undefined) return current;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    current = saved && VALID.test(saved) ? saved : DEFAULT_LEAVING_AT;
  } catch {
    current = DEFAULT_LEAVING_AT;
  }
  return current;
}

function write(value: string): void {
  current = value;
  try {
    if (VALID.test(value)) window.localStorage.setItem(STORAGE_KEY, value);
  } catch {
    // Private mode or storage off: keep the value for this visit only.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useLeavingAt(): [string, (value: string) => void] {
  const value = useSyncExternalStore(subscribe, read, () => DEFAULT_LEAVING_AT);
  return [value, write];
}
