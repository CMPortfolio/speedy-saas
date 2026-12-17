'use client';

import { HEADLINES } from '@/lib/value-prop';

import { useAnalytics } from './analytics';

/**
 * The hero headline for this visitor's `value-prop` variant. Until the variant is known it
 * holds the space with a blank line of the same size, so nobody sees one headline swap for
 * another.
 */
export function Headline() {
  const { variant } = useAnalytics();
  if (!variant) {
    return (
      <span aria-hidden="true" className="invisible" data-variant="pending">
        {HEADLINES.A}
      </span>
    );
  }
  return <span data-variant={variant}>{HEADLINES[variant]}</span>;
}
