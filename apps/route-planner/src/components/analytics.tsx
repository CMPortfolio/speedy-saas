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

import { toVariant, VALUE_PROP_FLAG, type Variant } from '@/lib/value-prop';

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
  };
  plan_failed: { reason: string };
  maps_opened: { count: number };
  route_copied: Record<string, never>;
  trade_selected: { trade: Trade };
}

export type Capture = <E extends keyof EventProps>(event: E, props?: EventProps[E]) => void;

interface Analytics {
  variant: Variant;
  capture: Capture;
}

const AnalyticsContext = createContext<Analytics>({ variant: 'A', capture: () => undefined });

const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com';
/** If flags never load, still count the visit (as variant A) after this long. */
const FLAG_WAIT_MS = 3000;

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
  const [variant, setVariant] = useState<Variant>('A');
  const variantRef = useRef<Variant>('A');
  const landingSent = useRef(false);

  const capture = useCallback<Capture>((event, props) => {
    if (!KEY) return;
    posthog.capture(event, { ...(props ?? {}), value_prop: variantRef.current });
  }, []);

  useEffect(() => {
    if (!KEY) return;
    start(KEY);
    const sendLanding = () => {
      if (landingSent.current) return;
      landingSent.current = true;
      capture('landing_viewed');
    };
    const off = posthog.onFeatureFlags(() => {
      const v = toVariant(posthog.getFeatureFlag(VALUE_PROP_FLAG));
      variantRef.current = v;
      setVariant(v);
      sendLanding();
    });
    const timer = setTimeout(sendLanding, FLAG_WAIT_MS);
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
