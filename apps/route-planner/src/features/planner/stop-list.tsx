'use client';

import { Button } from '@speedy/ui/button';
import { Input } from '@speedy/ui/input';

import { MAX_ADDRESS_LENGTH, MAX_STOPS } from '@/features/route/parse-stops';
import { NOT_FOUND_MESSAGE } from '@/features/route/messages';

import type { StopRow } from './rows';
import { TimeOnSite } from './time-on-site';

interface StopListProps {
  rows: StopRow[];
  onEdit: (id: string, address: string) => void;
  onMinutes: (id: string, minutes: number | null) => void;
  onRemove: (id: string) => void;
  onAdd: () => void;
  onLeave: (id: string, address: string) => void;
}

/** The typed stops: an address and time on site per stop, Remove, and Add stop up to 10. */
export function StopList({ rows, onEdit, onMinutes, onRemove, onAdd, onLeave }: StopListProps) {
  return (
    <fieldset className="space-y-3">
      <legend className="mb-2 text-base font-medium text-ink">
        Your stops, in the order you’d drive them
      </legend>
      <ol className="space-y-3" aria-label="Stops">
        {rows.map((row, i) => (
          <li key={row.id} className="space-y-2" data-testid="stop-row">
            <Input
              label={`Stop ${i + 1}`}
              value={row.address}
              maxLength={MAX_ADDRESS_LENGTH}
              autoComplete="off"
              placeholder="Street, city"
              hint={row.name}
              error={row.notFound ? NOT_FOUND_MESSAGE : undefined}
              onChange={(e) => onEdit(row.id, e.target.value)}
              onBlur={(e) => onLeave(row.id, e.target.value)}
            />
            <div className="flex items-end gap-2">
              <TimeOnSite
                stopNumber={i + 1}
                minutes={row.minutes}
                onChange={(minutes) => onMinutes(row.id, minutes)}
              />
              <Button
                variant="ghost"
                aria-label={`Remove stop ${i + 1}`}
                onClick={() => onRemove(row.id)}
              >
                Remove
              </Button>
            </div>
          </li>
        ))}
      </ol>
      <Button variant="secondary" onClick={onAdd} disabled={rows.length >= MAX_STOPS}>
        Add stop
      </Button>
      {rows.length >= MAX_STOPS && (
        <p className="text-sm text-muted">That’s the limit: {MAX_STOPS} stops per route.</p>
      )}
    </fieldset>
  );
}
