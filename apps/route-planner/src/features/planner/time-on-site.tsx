'use client';

import { useId } from 'react';

import { JOB_LENGTH_OPTIONS } from '@/features/route/schedule';
import { formatDuration } from '@/features/route/savings';

interface TimeOnSiteProps {
  stopNumber: number;
  minutes: number | null;
  onChange: (minutes: number | null) => void;
}

/**
 * "Time on site" for one stop. A native select, so a phone shows its own picker; 16 px text
 * so iOS doesn't zoom, and at least 44 px tall. A CSV value outside the list (say 20) is
 * shown as its own option.
 */
export function TimeOnSite({ stopNumber, minutes, onChange }: TimeOnSiteProps) {
  const id = useId();
  const listed = JOB_LENGTH_OPTIONS.some((o) => o.minutes === minutes);
  const options =
    listed || minutes === null
      ? JOB_LENGTH_OPTIONS
      : [...JOB_LENGTH_OPTIONS, { label: formatDuration(minutes * 60), minutes }];

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        Time on site
      </label>
      <select
        id={id}
        aria-label={`Time on site for stop ${stopNumber}`}
        value={minutes === null ? '' : String(minutes)}
        onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
        className="min-h-tap w-full rounded-brand border border-field bg-surface px-3 text-base text-ink focus-visible:border-brand focus-visible:outline-2 focus-visible:outline-brand"
      >
        {options.map((o) => (
          <option key={o.label} value={o.minutes === null ? '' : String(o.minutes)}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
