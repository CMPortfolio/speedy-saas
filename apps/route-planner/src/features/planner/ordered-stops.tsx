import { foundAs } from '@/features/route/route-text';
import { formatDuration, formatMiles } from '@/features/route/savings';

import type { PlanView } from './use-plan-request';

export interface OrderedStop {
  label: string;
  name?: string;
  /** The resolved address when it reads differently from what was typed. */
  found?: string;
  leg?: { seconds: number; meters: number };
  isStart: boolean;
  isReturn: boolean;
}

export function orderedStops(plan: PlanView): OrderedStop[] {
  const { order, legs, resolved } = plan.data;
  return order.map((point, i) => {
    const label = plan.labels[point] ?? { address: '' };
    const isReturn = i > 0 && point === 0;
    const stop: OrderedStop = {
      label: isReturn ? 'Back to start' : label.address,
      isStart: i === 0,
      isReturn,
    };
    if (label.name && !isReturn) stop.name = label.name;
    const found = isReturn ? null : foundAs(label.address, resolved[point]?.address ?? '');
    if (found) stop.found = found;
    const leg = i > 0 ? legs[i - 1] : undefined;
    if (leg) stop.leg = leg;
    return stop;
  });
}

/** The fastest order: numbered stops, each with "Found as" when the match differs, and its leg. */
export function OrderedStops({ stops }: { stops: OrderedStop[] }) {
  return (
    <ol className="space-y-3" aria-label="Fastest order">
      {stops.map((stop, i) => (
        <li key={`${i}-${stop.label}`} className="flex gap-3">
          <span
            aria-hidden="true"
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-semibold text-brand-deep"
          >
            {stop.isStart || stop.isReturn ? 'S' : i}
          </span>
          <div className="min-w-0">
            {stop.name && <p className="font-medium text-ink">{stop.name}</p>}
            <p className="break-words text-ink">
              {stop.isStart ? `Start: ${stop.label}` : stop.label}
            </p>
            {stop.found && (
              <p className="break-words text-sm text-ink-2" data-testid="found-as">
                Found as: {stop.found}
              </p>
            )}
            {stop.leg && (
              <p className="text-sm text-muted">
                {formatDuration(stop.leg.seconds)} · {formatMiles(stop.leg.meters)}
              </p>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
