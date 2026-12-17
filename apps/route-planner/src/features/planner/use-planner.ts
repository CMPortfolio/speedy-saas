'use client';

import { useAnalytics } from '@/components/analytics';
import { parseClock } from '@/features/route/schedule';
import { DEFAULT_LEAVING_AT, useLeavingAt } from '@/hooks/use-leaving-at';

import { filledRows } from './rows';
import { usePlanRequest } from './use-plan-request';
import { useStops } from './use-stops';

/** The planner page's state: the inputs (useStops) and the request (usePlanRequest). */
export function usePlanner() {
  const { capture } = useAnalytics();
  const stops = useStops(capture);
  const request = usePlanRequest(capture);
  const [leavingAt, setLeavingAt] = useLeavingAt();

  const plan = async () => {
    const filled = filledRows(stops.rows);
    if (filled.length) stops.setRows(filled);
    await request.run(
      {
        start: stops.start.trim(),
        rows: filled,
        returnToStart: stops.returnToStart,
        leaveAt: parseClock(leavingAt) ?? parseClock(DEFAULT_LEAVING_AT) ?? 480,
      },
      (bad, badStart) => stops.flagNotFound(filled, bad, badStart),
    );
  };

  return { ...stops, leavingAt, setLeavingAt, state: request.state, plan, capture };
}
