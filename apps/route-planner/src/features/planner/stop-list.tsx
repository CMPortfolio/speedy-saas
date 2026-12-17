'use client';

import { Button } from '@speedy/ui/button';
import { Input } from '@speedy/ui/input';

import { MAX_ADDRESS_LENGTH, MAX_STOPS } from '@/features/route/parse-stops';
import { NOT_FOUND_MESSAGE } from '@/features/route/messages';

import type { StopRow } from './rows';

interface StopListProps {
  rows: StopRow[];
  onEdit: (id: string, address: string) => void;
  onRemove: (id: string) => void;
  onAdd: () => void;
  onLeave: (id: string, address: string) => void;
}

/** The typed stops: one field per stop with Remove, and Add stop up to 10. */
export function StopList({ rows, onEdit, onRemove, onAdd, onLeave }: StopListProps) {
  return (
    <fieldset className="space-y-3">
      <legend className="mb-2 text-base font-medium text-ink">
        Your stops, in the order you’d drive them
      </legend>
      <ol className="space-y-3" aria-label="Stops">
        {rows.map((row, i) => (
          <li key={row.id} className="flex items-end gap-2" data-testid="stop-row">
            <div className="min-w-0 flex-1">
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
            </div>
            <Button
              variant="ghost"
              aria-label={`Remove stop ${i + 1}`}
              onClick={() => onRemove(row.id)}
              className={row.notFound || row.name ? 'self-center' : undefined}
            >
              Remove
            </Button>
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
