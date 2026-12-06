'use client';

import { useState } from 'react';

import { Button } from '@speedy/ui/button';

import type { QuoteResult } from '@/features/quote-check/calculate';
import { buildResultText } from '@/features/quote-check/format';
import type { Costs, Job } from '@/features/quote-check/schemas';

type CopyResultProps = {
  costs: Costs;
  job: Job;
  result: QuoteResult;
};

type CopyState = 'idle' | 'copied' | 'failed';

/** Copies the check as plain text. If the phone blocks the clipboard, shows the text to select. */
export function CopyResult({ costs, job, result }: CopyResultProps) {
  const [state, setState] = useState<CopyState>('idle');
  const text = buildResultText({ costs, job, result });

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
    } catch {
      // Clipboard blocked (permissions, old browser): fall back to selectable text below.
      setState('failed');
    }
  };

  return (
    <div className="space-y-2">
      <Button variant="secondary" fullWidth onClick={handleCopy}>
        Copy result
      </Button>
      <p role="status" className="text-sm text-muted">
        {state === 'copied' ? 'Copied.' : null}
        {state === 'failed'
          ? "Your phone didn't allow copying. Press and hold the text below to copy it."
          : null}
      </p>
      {state === 'failed' ? (
        <textarea
          readOnly
          aria-label="Result as text"
          value={text}
          rows={7}
          className="w-full rounded-brand border border-field bg-surface p-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-brand"
        />
      ) : null}
    </div>
  );
}
