import { foundAs } from '@/features/route/route-text';
import { formatDuration, formatMiles } from '@/features/route/savings';
import { formatClock, type Schedule, type StopTimes } from '@/features/route/schedule';

import type { PlanView } from './use-plan-request';

export interface OrderedStop {
  label: string;
  name?: string;
  /** The resolved address when it reads differently from what was typed. */
  found?: string;
  leg?: { seconds: number; meters: number };
  /** "Leave 8:00 AM", "Arrive 8:25 AM · leave 9:10 AM" or "Back at start 3:05 PM". */
  times: string;
  isStart: boolean;
  isReturn: boolean;
}

function timesText(times: StopTimes | undefined, isStart: boolean): string {
  if (!times) return '';
  if (isStart) return times.leave === undefined ? '' : `Leave ${formatClock(times.leave)}`;
  const arrive = times.arrive === undefined ? '' : `Arrive ${formatClock(times.arrive)}`;
  return times.leave === undefined ? arrive : `${arrive} · leave ${formatClock(times.leave)}`;
}

function stopTimes(schedule: Schedule, i: number, isReturn: boolean): string {
  const back = schedule.backAtStart;
  if (isReturn) return back === undefined ? '' : `Back at start ${formatClock(back)}`;
  return timesText(schedule.stops[i], i === 0);
}

export function orderedStops(plan: PlanView, schedule: Schedule): OrderedStop[] {
  const { order, legs, resolved } = plan.data;
  return order.map((point, i) => {
    const label = plan.labels[point] ?? { address: '', minutes: null };
    const isReturn = i > 0 && point === 0;
    const stop: OrderedStop = {
      label: isReturn ? 'Back to start' : label.address,
      times: stopTimes(schedule, i, isReturn),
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
            {stop.times && (
              <p className="text-sm font-medium text-ink" data-testid="stop-times">
                {stop.times}
              </p>
            )}
            {stop.leg && (
              <p className="text-sm text-muted">
                {formatDuration(stop.leg.seconds)} drive · {formatMiles(stop.leg.meters)}
              </p>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
