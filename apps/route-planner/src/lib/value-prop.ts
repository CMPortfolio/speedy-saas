/** The `value-prop` PostHog multivariate flag: A (control), B and C. Anything else is A. */
export type Variant = 'A' | 'B' | 'C';

export const VALUE_PROP_FLAG = 'value-prop';

/** How long the page waits for the flag before settling on A (the headline is blank till then). */
export const FLAG_WAIT_MS = 1500;

export const HEADLINES: Record<Variant, string> = {
  A: 'Fewer miles. More jobs.',
  B: 'Cut your gas bill.',
  C: 'Fit one more job in.',
};

export function toVariant(flag: unknown): Variant {
  if (typeof flag !== 'string') return 'A';
  const v = flag.trim().toUpperCase();
  return v === 'B' || v === 'C' ? v : 'A';
}
