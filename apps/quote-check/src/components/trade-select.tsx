'use client';

import { useId } from 'react';
import type { ChangeEvent } from 'react';

import { cn } from '@speedy/ui/cn';

import { TRADE_COPY } from '@/features/quote-check/trades';
import type { Trade } from '@/features/quote-check/schemas';

type TradeSelectProps = {
  value: Trade;
  trades: readonly Trade[];
  onChange: (trade: Trade) => void;
};

/** Optional trade picker. It only changes the example wording, never a number. */
export function TradeSelect({ value, trades, onChange }: TradeSelectProps) {
  const id = useId();
  const hintId = `${id}-hint`;

  const handleChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const picked = trades.find((trade) => trade === event.target.value);
    if (picked) onChange(picked);
  };

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        Your trade (optional)
      </label>
      <select
        id={id}
        value={value}
        onChange={handleChange}
        aria-describedby={hintId}
        className={cn(
          'min-h-tap w-full rounded-brand border border-field bg-surface px-3 text-base text-ink',
          'focus-visible:border-brand focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand',
        )}
      >
        {trades.map((trade) => (
          <option key={trade} value={trade}>
            {TRADE_COPY[trade].label}
          </option>
        ))}
      </select>
      <p id={hintId} className="text-sm text-muted">
        Only changes the examples you see.
      </p>
    </div>
  );
}
