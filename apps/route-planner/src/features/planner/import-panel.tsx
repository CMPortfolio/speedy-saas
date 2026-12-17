'use client';

import { useId, useState } from 'react';

import { Button } from '@speedy/ui/button';

interface ImportPanelProps {
  onPaste: (text: string) => void;
  onCsv: (text: string) => void;
  onTemplate: () => void;
}

const FIELD =
  'w-full rounded-brand border border-field bg-surface px-3 py-2 text-base text-ink ' +
  'focus-visible:border-brand focus-visible:outline-2 focus-visible:outline-brand';

/** Paste a list (one address per line) or upload a CSV. Both stay in the browser until Plan. */
export function ImportPanel({ onPaste, onCsv, onTemplate }: ImportPanelProps) {
  const [text, setText] = useState('');
  const pasteId = useId();
  const fileId = useId();

  return (
    <details className="rounded-brand border border-line bg-surface">
      <summary className="flex min-h-tap cursor-pointer items-center px-4 font-medium text-primary">
        Paste a list or upload a spreadsheet
      </summary>
      <div className="space-y-5 border-t border-line p-4">
        <div className="space-y-2">
          <label htmlFor={pasteId} className="text-sm font-medium text-ink">
            Paste addresses, one per line
          </label>
          <textarea
            id={pasteId}
            rows={5}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className={FIELD}
            placeholder={'1200 5th Ave S, Naples, FL\n2000 Main St, Fort Myers, FL'}
          />
          <Button
            variant="secondary"
            onClick={() => {
              onPaste(text);
              setText('');
            }}
            disabled={!text.trim()}
          >
            Add these stops
          </Button>
        </div>
        <div className="space-y-2">
          <label htmlFor={fileId} className="text-sm font-medium text-ink">
            Upload a CSV file
          </label>
          <input
            id={fileId}
            type="file"
            accept=".csv,text/csv"
            className="block min-h-tap w-full text-base text-ink file:mr-3 file:min-h-tap file:rounded-brand file:border file:border-ink file:bg-transparent file:px-4 file:text-ink"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (file) onCsv(await file.text());
              e.target.value = '';
            }}
          />
          <p className="text-sm text-muted">
            Columns: name, address, minutes (time on site). HubSpot exports work too.{' '}
            <a
              href="/route-planner-template.csv"
              download="route-planner-template.csv"
              onClick={onTemplate}
              className="inline-flex min-h-tap items-center font-medium text-primary underline underline-offset-4"
            >
              Download the template
            </a>
          </p>
        </div>
      </div>
    </details>
  );
}
