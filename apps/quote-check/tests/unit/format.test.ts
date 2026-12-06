import { describe, expect, it } from 'vitest';

import { calculateQuote } from '@/features/quote-check/calculate';
import {
  buildResultText,
  formatHours,
  formatMoney,
  verdictCopy,
} from '@/features/quote-check/format';

import type { Costs, Job } from '@/features/quote-check/schemas';

const COSTS: Costs = {
  overhead: {
    truckFuelCents: 60_000,
    insuranceCents: 35_000,
    equipmentCents: 30_000,
    phoneSoftwareCents: 12_000,
    otherCents: 13_000,
  },
  payPerCrewHourCents: 2_500,
  billableHoursPerWeek: 40,
  crewSize: 2,
  marginPercent: 30,
  trade: 'lawn',
};

const JOB: Job = {
  hoursOnSite: 3,
  crewSize: 2,
  driveMinutes: 30,
  materialsCents: 4_000,
  plannedPriceCents: 30_000,
};

function resultFor(job: Job) {
  const result = calculateQuote(COSTS, job);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe('formatMoney', () => {
  it('shows dollars and cents with thousands separators', () => {
    expect(formatMoney(24_529)).toBe('$245.29');
    expect(formatMoney(123_456_78)).toBe('$123,456.78');
    expect(formatMoney(0)).toBe('$0.00');
  });

  it('shows a minus sign for negative amounts', () => {
    expect(formatMoney(-100)).toBe('-$1.00');
  });
});

describe('formatHours', () => {
  it('drops trailing zeros and keeps up to two decimals', () => {
    expect(formatHours(7)).toBe('7');
    expect(formatHours(3.5)).toBe('3.5');
    expect(formatHours(4.333333)).toBe('4.33');
  });
});

describe('verdictCopy', () => {
  it('names each verdict in plain words with the owner target', () => {
    expect(verdictCopy('below', 30).label).toBe('Below your floor');
    expect(verdictCopy('below', 30).detail).toMatch(/loses money/);
    expect(verdictCopy('thin', 30).label).toBe('Thin');
    expect(verdictCopy('thin', 30).detail).toMatch(/less than your 30% target/);
    expect(verdictCopy('healthy', 25).label).toBe('Healthy');
    expect(verdictCopy('healthy', 25).detail).toMatch(/25% target/);
  });
});

describe('buildResultText', () => {
  it('writes the whole check as plain text to paste anywhere', () => {
    const text = buildResultText({ costs: COSTS, job: JOB, result: resultFor(JOB) });

    expect(text).toBe(
      [
        'Quote Check (estimate only, based on the numbers I entered)',
        'Job: 3 h on site + 30 min drive, crew of 2 = 7 man-hours, materials $40.00',
        'Break-even price: $245.29',
        'Price at my 30% margin: $350.42',
        'My price $300.00 pays $37.14 per man-hour. Thin: covers costs but leaves less than my 30% target.',
        'If my overhead is 20% higher, the break-even is $251.35',
      ].join('\n'),
    );
  });

  it('leaves out the planned-price line when there is no price', () => {
    const job = { ...JOB, plannedPriceCents: undefined };

    const text = buildResultText({ costs: COSTS, job, result: resultFor(job) });

    expect(text).not.toMatch(/My price/);
    expect(text.split('\n')).toHaveLength(5);
  });
});
