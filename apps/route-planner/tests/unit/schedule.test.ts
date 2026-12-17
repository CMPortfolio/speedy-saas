import { describe, expect, it } from 'vitest';

import {
  buildSchedule,
  formatClock,
  JOB_LENGTH_OPTIONS,
  oneMoreJob,
  parseClock,
  summaryLines,
} from '@/features/route/schedule';

const MIN = 60;

describe('job length options', () => {
  it('are the spec choices, Not set first', () => {
    expect(JOB_LENGTH_OPTIONS.map((o) => o.label)).toEqual([
      'Not set',
      '15 min',
      '30 min',
      '45 min',
      '1 hr',
      '1 hr 30 min',
      '2 hr',
      '3 hr',
      '4 hr',
    ]);
    expect(JOB_LENGTH_OPTIONS.map((o) => o.minutes)).toEqual([
      null,
      15,
      30,
      45,
      60,
      90,
      120,
      180,
      240,
    ]);
  });
});

describe('clock helpers', () => {
  it('reads a time input value and prints 12-hour times', () => {
    expect(parseClock('08:00')).toBe(480);
    expect(parseClock('13:45')).toBe(825);
    expect(parseClock('')).toBeNull();
    expect(parseClock('25:00')).toBeNull();
    expect(formatClock(480)).toBe('8:00 AM');
    expect(formatClock(505)).toBe('8:25 AM');
    expect(formatClock(720)).toBe('12:00 PM');
    expect(formatClock(0)).toBe('12:00 AM');
    expect(formatClock(885)).toBe('2:45 PM');
    expect(formatClock(24 * 60 + 70)).toBe('1:10 AM');
  });
});

describe('buildSchedule', () => {
  it('with no job lengths, arrive times are the drives added up', () => {
    const s = buildSchedule({
      leaveAt: 480,
      legSeconds: [25 * MIN, 10 * MIN],
      jobMinutes: [null, null, null],
      returnToStart: false,
    });
    expect(s.stops).toEqual([{ leave: 480 }, { arrive: 505 }, { arrive: 515 }]);
    expect(s.doneBy).toBe(515);
    expect(s.drivingMinutes).toBe(35);
    expect(s.jobMinutes).toBe(0);
    expect(s.pastMidnight).toBe(false);
    expect(s.backAtStart).toBeUndefined();
  });

  it('mixed job lengths add leave times only where set', () => {
    const s = buildSchedule({
      leaveAt: 480,
      legSeconds: [25 * MIN, 20 * MIN],
      jobMinutes: [null, 45, null],
      returnToStart: false,
    });
    expect(s.stops).toEqual([{ leave: 480 }, { arrive: 505, leave: 550 }, { arrive: 570 }]);
    expect(s.doneBy).toBe(570);
    expect(s.jobMinutes).toBe(45);
  });

  it('a job at the last stop pushes "done by" to when it ends', () => {
    const s = buildSchedule({
      leaveAt: 480,
      legSeconds: [30 * MIN],
      jobMinutes: [null, 60],
      returnToStart: false,
    });
    expect(s.doneBy).toBe(570);
  });

  it('a round trip ends back at the start', () => {
    const s = buildSchedule({
      leaveAt: 480,
      legSeconds: [30 * MIN, 15 * MIN, 40 * MIN],
      jobMinutes: [null, 60, 30, null],
      returnToStart: true,
    });
    expect(s.stops).toHaveLength(3);
    expect(s.backAtStart).toBe(480 + 30 + 60 + 15 + 30 + 40);
    expect(s.doneBy).toBe(s.backAtStart);
    expect(s.drivingMinutes).toBe(85);
    expect(s.jobMinutes).toBe(90);
  });

  it('when the first stop is the start, its job is done first and it shows a leave time only', () => {
    const s = buildSchedule({
      leaveAt: 480,
      legSeconds: [20 * MIN],
      jobMinutes: [30, null],
      returnToStart: false,
    });
    expect(s.stops[0]).toEqual({ leave: 510 });
    expect(s.stops[1]).toEqual({ arrive: 530 });
    expect(s.jobMinutes).toBe(30);
  });

  it('flags a day that runs past midnight', () => {
    const s = buildSchedule({
      leaveAt: 22 * 60,
      legSeconds: [90 * MIN, 60 * MIN],
      jobMinutes: [null, 30, null],
      returnToStart: false,
    });
    expect(s.pastMidnight).toBe(true);
    expect(s.doneBy).toBe(22 * 60 + 180);
  });

  it('rounds partial minutes of driving', () => {
    const s = buildSchedule({
      leaveAt: 480,
      legSeconds: [89, 91],
      jobMinutes: [null, null, null],
      returnToStart: false,
    });
    expect(s.stops).toEqual([{ leave: 480 }, { arrive: 481 }, { arrive: 483 }]);
    expect(s.drivingMinutes).toBe(3);
  });
});

describe('oneMoreJob', () => {
  it('uses 30 min when no job length is set', () => {
    expect(oneMoreJob(30, [null, null])).toBe(30);
    expect(oneMoreJob(29, [null, null])).toBeNull();
  });

  it('uses the average of the set job lengths, rounded', () => {
    expect(oneMoreJob(45, [null, 30, 60])).toBe(45);
    expect(oneMoreJob(44, [null, 30, 60])).toBeNull();
    expect(oneMoreJob(40, [15, 30, 30, null])).toBe(25);
  });

  it('never offers a job when under 15 minutes were saved', () => {
    expect(oneMoreJob(10, [5, 10])).toBeNull();
    expect(oneMoreJob(15, [5, 10])).toBe(8);
  });
});

describe('summaryLines', () => {
  const day = buildSchedule({
    leaveAt: 480,
    legSeconds: [250 * MIN],
    jobMinutes: [null, 180],
    returnToStart: false,
  });

  it('done by, then the driving and jobs split', () => {
    expect(summaryLines(day, { legCount: 1, estimated: false })).toEqual({
      headline: 'Done by 3:10 PM',
      split: '4 hr 10 min driving + 3 hr on jobs',
    });
  });

  it('says (estimated) when the drive times are the straight-line estimate', () => {
    expect(summaryLines(day, { legCount: 1, estimated: true }).headline).toBe(
      'Done by 3:10 PM (estimated)',
    );
  });

  it('hides the driving part when there are no legs', () => {
    const single = buildSchedule({
      leaveAt: 480,
      legSeconds: [],
      jobMinutes: [60],
      returnToStart: false,
    });
    expect(summaryLines(single, { legCount: 0, estimated: false })).toEqual({
      headline: 'Done by 9:00 AM',
      split: '1 hr on jobs',
    });
    const bare = buildSchedule({
      leaveAt: 480,
      legSeconds: [],
      jobMinutes: [null],
      returnToStart: false,
    });
    expect(summaryLines(bare, { legCount: 0, estimated: false }).split).toBeNull();
  });

  it('past midnight replaces done by', () => {
    const late = buildSchedule({
      leaveAt: 23 * 60,
      legSeconds: [90 * MIN],
      jobMinutes: [null, null],
      returnToStart: false,
    });
    expect(summaryLines(late, { legCount: 1, estimated: true }).headline).toBe(
      'Runs past midnight',
    );
  });
});
