import { appError, err, ok } from '@speedy/lib/result';
import type { Result } from '@speedy/lib/result';

import { costsSchema, jobSchema } from './schemas';
import type { Costs, Job, Overhead } from './schemas';

/** below: under the break-even. thin: covers costs, short of the target margin. healthy: at or over target. */
export type Verdict = 'below' | 'thin' | 'healthy';

export interface PlannedPrice {
  priceCents: number;
  /** (planned price − materials) ÷ job man-hours, rounded to the cent. Negative if materials eat it. */
  perManHourCents: number;
  verdict: Verdict;
}

export interface QuoteResult {
  /** billable hours per week × 52 ÷ 12 × usual crew size */
  billableManHoursPerMonth: number;
  /** pay per crew hour + monthly overhead ÷ billable man-hours, rounded to the cent for display */
  costPerManHourCents: number;
  /** (hours on site + drive hours) × crew size on this job */
  jobManHours: number;
  /** job man-hours × cost per man-hour + materials, rounded up to the cent */
  breakEvenCents: number;
  /** break-even ÷ (1 − margin), rounded up to the cent */
  targetPriceCents: number;
  /** The break-even if monthly overhead is 20% higher than entered. */
  breakEvenWithMoreOverheadCents: number;
  planned: PlannedPrice | null;
}

const WEEKS_PER_YEAR = 52;
const MONTHS_PER_YEAR = 12;
const MINUTES_PER_HOUR = 60;
const OVERHEAD_STRESS_FACTOR = 1.2;
// Float noise like 24529.000000001 must not round a whole-cent price up by a cent.
const ROUNDING_TOLERANCE = 1e-6;

/**
 * Works out the price floor for one job from the owner's own costs. Pure: same numbers in, same
 * answer out. Inputs are re-checked here so a bad number can never divide by zero.
 */
export function calculateQuote(costs: Costs, job: Job): Result<QuoteResult> {
  const checkedCosts = costsSchema.safeParse(costs);
  if (!checkedCosts.success) return invalid(checkedCosts.error.issues[0]?.message);
  const checkedJob = jobSchema.safeParse(job);
  if (!checkedJob.success) return invalid(checkedJob.error.issues[0]?.message);
  const c = checkedCosts.data;
  const j = checkedJob.data;

  const billableManHoursPerMonth =
    ((c.billableHoursPerWeek * WEEKS_PER_YEAR) / MONTHS_PER_YEAR) * c.crewSize;
  const jobManHours = (j.hoursOnSite + j.driveMinutes / MINUTES_PER_HOUR) * j.crewSize;
  const overheadCents = totalOverheadCents(c.overhead);

  const costPerManHour = (overhead: number) =>
    c.payPerCrewHourCents + overhead / billableManHoursPerMonth;
  const exactBreakEven = jobManHours * costPerManHour(overheadCents) + j.materialsCents;
  const breakEvenCents = roundUp(exactBreakEven);
  const targetPriceCents = roundUp(exactBreakEven / (1 - c.marginPercent / 100));
  const breakEvenWithMoreOverheadCents = roundUp(
    jobManHours * costPerManHour(overheadCents * OVERHEAD_STRESS_FACTOR) + j.materialsCents,
  );
  // Backstop: the schema limits keep prices far below this, but never show a rounded-off number.
  if (
    ![breakEvenCents, targetPriceCents, breakEvenWithMoreOverheadCents].every(Number.isSafeInteger)
  ) {
    return invalid('Those numbers are too large to price. Check them.');
  }

  return ok({
    billableManHoursPerMonth,
    costPerManHourCents: Math.round(costPerManHour(overheadCents)),
    jobManHours,
    breakEvenCents,
    targetPriceCents,
    breakEvenWithMoreOverheadCents,
    planned:
      j.plannedPriceCents === undefined
        ? null
        : plannedPrice({
            priceCents: j.plannedPriceCents,
            materialsCents: j.materialsCents,
            jobManHours,
            breakEvenCents,
            targetPriceCents,
          }),
  });
}

/**
 * Thresholds, in order: under the break-even is "below"; at or over the price at the owner's
 * target margin is "healthy"; anything in between is "thin". At a 0% target the two prices are
 * equal, so a price at the break-even reads as healthy.
 */
export function verdictFor(input: {
  plannedCents: number;
  breakEvenCents: number;
  targetCents: number;
}): Verdict {
  if (input.plannedCents < input.breakEvenCents) return 'below';
  if (input.plannedCents >= input.targetCents) return 'healthy';
  return 'thin';
}

/** Sum of the five monthly overhead lines, in cents. */
export function totalOverheadCents(overhead: Overhead): number {
  return (
    overhead.truckFuelCents +
    overhead.insuranceCents +
    overhead.equipmentCents +
    overhead.phoneSoftwareCents +
    overhead.otherCents
  );
}

function plannedPrice(input: {
  priceCents: number;
  materialsCents: number;
  jobManHours: number;
  breakEvenCents: number;
  targetPriceCents: number;
}): PlannedPrice {
  return {
    priceCents: input.priceCents,
    perManHourCents: Math.round((input.priceCents - input.materialsCents) / input.jobManHours),
    verdict: verdictFor({
      plannedCents: input.priceCents,
      breakEvenCents: input.breakEvenCents,
      targetCents: input.targetPriceCents,
    }),
  };
}

function roundUp(exactCents: number): number {
  return Math.ceil(exactCents - ROUNDING_TOLERANCE);
}

function invalid(message: string | undefined): Result<QuoteResult> {
  return err(appError('invalid_input', message ?? 'Check the numbers you entered.'));
}
