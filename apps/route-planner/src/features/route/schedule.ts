import { formatDuration } from './savings';

/**
 * The day's schedule, worked out in the browser from the leg drive times the API returns and
 * the time on site the owner set per stop. Job length never changes the order: the time on
 * site is the same whatever the order, so the shortest drive is still the best day.
 */
export const MINUTES_PER_DAY = 24 * 60;
/** "One more job" assumes this long when no job length is set. */
export const DEFAULT_JOB_MINUTES = 30;
/** Saving less than this never suggests one more job. */
export const MIN_SAVED_FOR_EXTRA_JOB = 15;

export const JOB_LENGTH_OPTIONS: readonly { label: string; minutes: number | null }[] = [
  { label: 'Not set', minutes: null },
  { label: '15 min', minutes: 15 },
  { label: '30 min', minutes: 30 },
  { label: '45 min', minutes: 45 },
  { label: '1 hr', minutes: 60 },
  { label: '1 hr 30 min', minutes: 90 },
  { label: '2 hr', minutes: 120 },
  { label: '3 hr', minutes: 180 },
  { label: '4 hr', minutes: 240 },
];

/** Minutes after midnight from an `<input type="time">` value ("08:00"), or null. */
export function parseClock(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

/** "8:25 AM". Times past midnight wrap to the next day's clock. */
export function formatClock(minutesAfterMidnight: number): string {
  const total =
    ((Math.round(minutesAfterMidnight) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  const suffix = hours < 12 ? 'AM' : 'PM';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${String(minutes).padStart(2, '0')} ${suffix}`;
}

export interface ScheduleInput {
  /** When the owner leaves the start, in minutes after midnight. */
  leaveAt: number;
  /** Drive seconds of each leg, in driving order (the API's `legs[i].seconds`). */
  legSeconds: readonly number[];
  /** Time on site per point in driving order (null = not set). A return-to-start entry is ignored. */
  jobMinutes: readonly (number | null)[];
  returnToStart: boolean;
}

/** One stop's times in minutes after midnight. The start has `leave` only. */
export interface StopTimes {
  arrive?: number;
  leave?: number;
}

export interface Schedule {
  /** One entry per visited point in driving order, without the return to start. */
  stops: StopTimes[];
  /** Arrival back at the start, for a round trip. */
  backAtStart?: number;
  doneBy: number;
  drivingMinutes: number;
  jobMinutes: number;
  pastMidnight: boolean;
}

const onSite = (minutes: number | null | undefined) => Math.max(0, minutes ?? 0);

export function buildSchedule(input: ScheduleInput): Schedule {
  const visited = input.returnToStart ? input.legSeconds.length : input.legSeconds.length + 1;
  // Seconds after midnight, kept unrounded so short legs don't drift.
  let clock = (input.leaveAt + onSite(input.jobMinutes[0])) * 60;
  const stops: StopTimes[] = [{ leave: Math.round(clock / 60) }];
  let jobs = onSite(input.jobMinutes[0]);

  for (let i = 1; i < visited; i += 1) {
    clock += input.legSeconds[i - 1] ?? 0;
    const times: StopTimes = { arrive: Math.round(clock / 60) };
    const job = onSite(input.jobMinutes[i]);
    if (job > 0) {
      clock += job * 60;
      jobs += job;
      times.leave = Math.round(clock / 60);
    }
    stops.push(times);
  }

  const schedule: Schedule = {
    stops,
    doneBy: Math.round(clock / 60),
    drivingMinutes: Math.round(input.legSeconds.reduce((sum, s) => sum + s, 0) / 60),
    jobMinutes: jobs,
    pastMidnight: false,
  };
  if (input.returnToStart && input.legSeconds.length > 0) {
    clock += input.legSeconds.at(-1) ?? 0;
    schedule.backAtStart = Math.round(clock / 60);
    schedule.doneBy = schedule.backAtStart;
  }
  schedule.pastMidnight = schedule.doneBy >= MINUTES_PER_DAY;
  return schedule;
}

/**
 * The job length to offer as "one more job", or null. M is the average set job length (or
 * 30 min when none is set); it is offered when the minutes saved are at least M and at
 * least 15.
 */
export function oneMoreJob(
  minutesSaved: number,
  jobMinutes: readonly (number | null)[],
): number | null {
  const set = jobMinutes.filter((m): m is number => m !== null && m > 0);
  const m = set.length
    ? Math.round(set.reduce((sum, v) => sum + v, 0) / set.length)
    : DEFAULT_JOB_MINUTES;
  return minutesSaved >= m && minutesSaved >= MIN_SAVED_FOR_EXTRA_JOB ? m : null;
}

export interface SummaryLines {
  /** "Done by 2:45 PM", "Done by 2:45 PM (estimated)" or "Runs past midnight". */
  headline: string;
  /** "4 hr 10 min driving + 3 hr on jobs"; parts with nothing in them are left out. */
  split: string | null;
}

const asDuration = (m: number) => formatDuration(m * 60);

export function summaryLines(
  schedule: Schedule,
  context: { legCount: number; estimated: boolean },
): SummaryLines {
  const done = `Done by ${formatClock(schedule.doneBy)}${context.estimated ? ' (estimated)' : ''}`;
  const parts = [
    context.legCount > 0 ? `${asDuration(schedule.drivingMinutes)} driving` : null,
    schedule.jobMinutes > 0 ? `${asDuration(schedule.jobMinutes)} on jobs` : null,
  ].filter((p): p is string => p !== null);
  return {
    headline: schedule.pastMidnight ? 'Runs past midnight' : done,
    split: parts.length ? parts.join(' + ') : null,
  };
}
