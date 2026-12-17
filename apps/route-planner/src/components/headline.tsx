'use client';

import { HEADLINES } from '@/lib/value-prop';

import { useAnalytics } from './analytics';

/** The hero headline for this visitor's `value-prop` variant (A until flags load). */
export function Headline() {
  const { variant } = useAnalytics();
  return <span data-variant={variant}>{HEADLINES[variant]}</span>;
}
