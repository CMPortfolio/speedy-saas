import { describe, expect, it } from 'vitest';

import { calculateQuote, verdictFor } from '@/features/quote-check/calculate';

import type { Costs, Job } from '@/features/quote-check/schemas';

/**
 * Hand-worked example used across these tests (all money in cents):
 * overhead $600 + $350 + $300 + $120 + $130 = $1,500 a month
 * billable man-hours a month = 40 × 52 / 12 × 2 = 346.666…
 * cost per man-hour = $25 + $1,500 / 346.666… = $29.3269… → shown as $29.33
 * job man-hours = (3 h + 30 min) × 2 = 7
 * break-even = 7 × $29.3269… + $40 = $245.2885… → rounded up to $245.29
 * at 30% margin = $245.2885… / 0.7 = $350.412… → rounded up to $350.42
 * planned $300 pays ($300 − $40) / 7 = $37.142… → $37.14 per man-hour
 * overhead 20% higher: $25 + $1,800 / 346.666… = $30.1923…; × 7 + $40 = $251.346… → $251.35
 */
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

function quote(costs: Costs = COSTS, job: Job = JOB) {
  const result = calculateQuote(costs, job);
  if (!result.ok) throw new Error(`expected ok, got ${result.error.message}`);
  return result.value;
}

describe('calculateQuote', () => {
  it('works out the hand-checked example', () => {
    const result = quote();

    expect(result.billableManHoursPerMonth).toBeCloseTo(346.6667, 4);
    expect(result.costPerManHourCents).toBe(2_933);
    expect(result.jobManHours).toBe(7);
    expect(result.breakEvenCents).toBe(24_529);
    expect(result.targetPriceCents).toBe(35_042);
    expect(result.breakEvenWithMoreOverheadCents).toBe(25_135);
    expect(result.planned).toEqual({
      priceCents: 30_000,
      perManHourCents: 3_714,
      verdict: 'thin',
    });
  });

  it('uses the job crew size for man-hours and the default crew size for overhead', () => {
    const result = quote(COSTS, { ...JOB, crewSize: 1 });

    expect(result.billableManHoursPerMonth).toBeCloseTo(346.6667, 4);
    expect(result.jobManHours).toBe(3.5);
  });

  it('adds materials straight onto the break-even, with no margin math on top', () => {
    const withMaterials = quote();
    const without = quote(COSTS, { ...JOB, materialsCents: 0 });

    expect(withMaterials.breakEvenCents - without.breakEvenCents).toBe(4_000);
  });

  it('counts drive time as paid time', () => {
    const noDrive = quote(COSTS, { ...JOB, driveMinutes: 0 });

    expect(noDrive.jobManHours).toBe(6);
  });

  it('makes the target price equal the break-even at a 0% margin', () => {
    const result = quote({ ...COSTS, marginPercent: 0 });

    expect(result.targetPriceCents).toBe(result.breakEvenCents);
  });

  it('handles a business with no overhead entered', () => {
    const zeroOverhead = {
      truckFuelCents: 0,
      insuranceCents: 0,
      equipmentCents: 0,
      phoneSoftwareCents: 0,
      otherCents: 0,
    };

    const result = quote({ ...COSTS, overhead: zeroOverhead }, { ...JOB, materialsCents: 0 });

    expect(result.costPerManHourCents).toBe(2_500);
    expect(result.breakEvenCents).toBe(17_500);
    expect(result.breakEvenWithMoreOverheadCents).toBe(17_500);
  });

  it('does not round a whole-cent break-even up by a cent from float error', () => {
    const zeroOverhead = {
      truckFuelCents: 0,
      insuranceCents: 0,
      equipmentCents: 0,
      phoneSoftwareCents: 0,
      otherCents: 0,
    };

    // 0.4 h × 3 × $25 is 3000.0000000000005 cents in floating point; the true price is $30.00.
    const result = quote(
      { ...COSTS, overhead: zeroOverhead },
      { ...JOB, hoursOnSite: 0.4, driveMinutes: 0, crewSize: 3, materialsCents: 0 },
    );

    expect(result.breakEvenCents).toBe(3_000);
  });

  it('leaves planned empty when there is no planned price', () => {
    const result = quote(COSTS, { ...JOB, plannedPriceCents: undefined });

    expect(result.planned).toBeNull();
  });

  it('reports a negative pay per man-hour when the price does not cover materials', () => {
    const result = quote(COSTS, { ...JOB, plannedPriceCents: 3_300 });

    expect(result.planned?.perManHourCents).toBe(-100);
    expect(result.planned?.verdict).toBe('below');
  });
});

describe('calculateQuote input guards', () => {
  it('refuses inputs that would divide by zero', () => {
    expect(calculateQuote({ ...COSTS, billableHoursPerWeek: 0 }, JOB).ok).toBe(false);
    expect(calculateQuote({ ...COSTS, crewSize: 0 }, JOB).ok).toBe(false);
    expect(calculateQuote({ ...COSTS, marginPercent: 100 }, JOB).ok).toBe(false);
    expect(calculateQuote(COSTS, { ...JOB, hoursOnSite: 0, driveMinutes: 0 }).ok).toBe(false);
    expect(calculateQuote(COSTS, { ...JOB, crewSize: 0 }).ok).toBe(false);
  });

  it('refuses absurd or broken numbers', () => {
    expect(calculateQuote({ ...COSTS, payPerCrewHourCents: Number.NaN }, JOB).ok).toBe(false);
    expect(calculateQuote({ ...COSTS, payPerCrewHourCents: 25.5 }, JOB).ok).toBe(false);
    expect(calculateQuote(COSTS, { ...JOB, materialsCents: -1 }).ok).toBe(false);
    expect(calculateQuote(COSTS, { ...JOB, hoursOnSite: Infinity }).ok).toBe(false);
  });

  it('holds billable hours per week between 1 and 100', () => {
    expect(calculateQuote({ ...COSTS, billableHoursPerWeek: 0.99 }, JOB).ok).toBe(false);
    expect(calculateQuote({ ...COSTS, billableHoursPerWeek: 1 }, JOB).ok).toBe(true);
    expect(calculateQuote({ ...COSTS, billableHoursPerWeek: 100 }, JOB).ok).toBe(true);
    expect(calculateQuote({ ...COSTS, billableHoursPerWeek: 100.01 }, JOB).ok).toBe(false);
  });

  it('holds hours on site between 15 minutes and 500 hours', () => {
    expect(calculateQuote(COSTS, { ...JOB, hoursOnSite: 0.24 }).ok).toBe(false);
    expect(calculateQuote(COSTS, { ...JOB, hoursOnSite: 0.25 }).ok).toBe(true);
    expect(calculateQuote(COSTS, { ...JOB, hoursOnSite: 500 }).ok).toBe(true);
    expect(calculateQuote(COSTS, { ...JOB, hoursOnSite: 500.01 }).ok).toBe(false);
  });

  it('holds the target margin between 0% and 90%', () => {
    expect(calculateQuote({ ...COSTS, marginPercent: 90 }, JOB).ok).toBe(true);
    expect(calculateQuote({ ...COSTS, marginPercent: 90.01 }, JOB).ok).toBe(false);
    expect(calculateQuote({ ...COSTS, marginPercent: -0.01 }, JOB).ok).toBe(false);
  });

  it('keeps every price a whole, safe number of cents at the largest allowed inputs', () => {
    const maxLine = 10_000_000;
    const result = quote(
      {
        ...COSTS,
        overhead: {
          truckFuelCents: maxLine,
          insuranceCents: maxLine,
          equipmentCents: maxLine,
          phoneSoftwareCents: maxLine,
          otherCents: maxLine,
        },
        payPerCrewHourCents: 50_000,
        billableHoursPerWeek: 1,
        crewSize: 1,
        marginPercent: 90,
      },
      {
        hoursOnSite: 500,
        crewSize: 25,
        driveMinutes: 600,
        materialsCents: 100_000_000,
        plannedPriceCents: 100_000_000,
      },
    );

    // The schema limits keep prices far inside safe integers, so the backstop in calculateQuote
    // can't be reached through valid inputs; this pins that the limits stay that tight.
    const prices = [
      result.breakEvenCents,
      result.targetPriceCents,
      result.breakEvenWithMoreOverheadCents,
    ];
    for (const cents of prices) {
      expect(Number.isSafeInteger(cents)).toBe(true);
    }
  });

  it('explains a refusal in plain words', () => {
    const result = calculateQuote({ ...COSTS, billableHoursPerWeek: 0 }, JOB);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('invalid_input');
      expect(result.error.message).toMatch(/hours/i);
    }
  });
});

describe('verdictFor: below floor / thin / healthy', () => {
  const breakEven = 24_529;
  const target = 35_042;

  it('is below floor one cent under the break-even', () => {
    expect(
      verdictFor({ plannedCents: breakEven - 1, breakEvenCents: breakEven, targetCents: target }),
    ).toBe('below');
  });

  it('is thin exactly at the break-even', () => {
    expect(
      verdictFor({ plannedCents: breakEven, breakEvenCents: breakEven, targetCents: target }),
    ).toBe('thin');
  });

  it('is thin one cent under the target price', () => {
    expect(
      verdictFor({ plannedCents: target - 1, breakEvenCents: breakEven, targetCents: target }),
    ).toBe('thin');
  });

  it('is healthy exactly at the target price', () => {
    expect(
      verdictFor({ plannedCents: target, breakEvenCents: breakEven, targetCents: target }),
    ).toBe('healthy');
  });

  it('skips thin when the target margin is 0%', () => {
    expect(
      verdictFor({ plannedCents: breakEven, breakEvenCents: breakEven, targetCents: breakEven }),
    ).toBe('healthy');
  });
});
