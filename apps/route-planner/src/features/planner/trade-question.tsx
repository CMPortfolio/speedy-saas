'use client';

import { useState } from 'react';

import { cn } from '@speedy/ui/cn';

import type { Trade } from '@/components/analytics';

export const TRADES: Trade[] = [
  'Plumbing',
  'HVAC',
  'Landscaping',
  'Flower delivery',
  'Home health',
  'Home inspection',
  'Other',
];

/** Asked once after a plan; the answer tells us which trades use the tool. */
export function TradeQuestion({ onSelect }: { onSelect: (trade: Trade) => void }) {
  const [picked, setPicked] = useState<Trade | null>(null);
  return (
    <section aria-labelledby="trade" className="space-y-3">
      <h2 id="trade" className="text-2xl text-ink">
        What’s your trade?
      </h2>
      {picked ? (
        <p role="status" className="text-ink-2">
          Thanks.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {TRADES.map((trade) => (
            <button
              key={trade}
              type="button"
              onClick={() => {
                setPicked(trade);
                onSelect(trade);
              }}
              className={cn(
                'min-h-tap rounded-brand border border-field bg-surface px-4 text-base text-ink',
                'hover:border-brand hover:bg-brand-soft',
              )}
            >
              {trade}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
