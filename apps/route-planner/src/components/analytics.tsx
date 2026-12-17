'use client';

import { posthog } from 'posthog-js';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';

import { FLAG_WAIT_MS, toVariant, VALUE_PROP_FLAG, type Variant } from '@/lib/value-prop';

/**
 * PostHog usage analytics. The only place posthog-js is imported. Without
 * NEXT_PUBLIC_POSTHOG_KEY every call is a no-op and the page shows variant A.
 *
 * Event properties are typed as numbers, booleans and fixed choices, so an address or a name
 * cannot be sent. Autocapture, session recording, heatmaps and pageviews stay off.
 */
export type Trade =
  | 'Plumbing'
  | 'HVAC'
  | 'Landscaping'
  | 'Flower delivery'
  | 'Home health'
  | 'Home inspection'
  | 'Other';

export interface EventProps {
  landing_viewed: Record<string, never>;
  stops_added: { count: number; method: 'typed' | 'paste' | 'csv' };
  template_downloaded: Record<string, never>;
  plan_requested: { count: number };
  plan_succeeded: {
    count: number;
    minutes_saved: number;
    miles_saved: number;
    gas_saved_usd: number;
    estimated: boolean;
    /** How many stops have a time on site. */
    durations_set: number;
    /** Minutes from leaving to done (driving plus time on site). */
    day_minutes: number;
  };
  plan_failed: { reason: string };
  /** `part` 0 is the whole route; 1, 2, … are the phone-browser parts. */
  maps_opened: { count: number; part: number };
  route_copied: Record<string, never>;
  trade_selected: { trade: Trade };
}

export type Capture = <E extends keyof EventProps>(event: E, props?: EventProps[E]) => void;

interface Analytics {
  /** null until the `value-prop` flag is known; the headline shows a placeholder meanwhile. */
  variant: Variant | null;
  capture: Capture;
}

const AnalyticsContext = createContext<Analytics>({ variant: 'A', capture: () => undefined });

const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com';

let started = false;

function start(key: string): void {
  if (started) return;
  started = true;
  posthog.init(key, {
    api_host: HOST,
    autocapture: false,
    disable_session_recording: true,
    capture_pageview: false,
    capture_pageleave: false,
    capture_heatmaps: false,
    capture_dead_clicks: false,
    capture_exceptions: false,
    capture_performance: false,
    rageclick: false,
    mask_all_text: true,
    mask_all_element_attributes: true,
    disable_surveys: true,
    person_profiles: 'identified_only',
  });
}

export function AnalyticsProvider({ children }: { children: ReactNode }) {
  // Without a key there's no test: A is known at once, even in the server render.
  const [variant, setVariant] = useState<Variant | null>(KEY ? null : 'A');
  const variantRef = useRef<Variant>('A');
  const settled = useRef(false);

  const capture = useCallback<Capture>((event, props) => {
    if (!KEY) return;
    posthog.capture(event, { ...(props ?? {}), value_prop: variantRef.current });
  }, []);

  useEffect(() => {
    if (!KEY) return;
    start(KEY);
    // The first answer wins: the flag, or A after FLAG_WAIT_MS. A late flag never swaps the
    // headline someone is already reading, and landing_viewed carries what they saw.
    const settle = (v: Variant) => {
      if (settled.current) return;
      settled.current = true;
      variantRef.current = v;
      setVariant(v);
      capture('landing_viewed');
    };
    const off = posthog.onFeatureFlags(() =>
      settle(toVariant(posthog.getFeatureFlag(VALUE_PROP_FLAG))),
    );
    const timer = setTimeout(() => settle('A'), FLAG_WAIT_MS);
    return () => {
      off();
      clearTimeout(timer);
    };
  }, [capture]);

  const value = useMemo(() => ({ variant, capture }), [variant, capture]);
  return <AnalyticsContext.Provider value={value}>{children}</AnalyticsContext.Provider>;
}

export function useAnalytics(): Analytics {
  return useContext(AnalyticsContext);
}
