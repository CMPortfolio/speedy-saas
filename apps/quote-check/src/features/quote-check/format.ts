import type { QuoteResult, Verdict } from './calculate';
import type { Costs, Job } from './schemas';

export interface VerdictCopy {
  label: string;
  detail: string;
}

const MONEY = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const HOURS = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

/** Integer cents as "$1,234.56" (negative as "-$1.00"). */
export function formatMoney(cents: number): string {
  return MONEY.format(cents / 100);
}

/** Hours with at most two decimals and no trailing zeros: 7, 3.5, 4.33. */
export function formatHours(hours: number): string {
  return HOURS.format(hours);
}

/** What the verdict means for the owner, in the second person, for the result screen. */
export function verdictCopy(verdict: Verdict, targetMarginPercent: number): VerdictCopy {
  const target = `${formatHours(targetMarginPercent)}%`;
  switch (verdict) {
    case 'below':
      return {
        label: 'Below your floor',
        detail: "At this price the job loses money. It doesn't cover your costs.",
      };
    case 'thin':
      return {
        label: 'Thin',
        detail: `It covers your costs but leaves less than your ${target} target.`,
      };
    case 'healthy':
      return { label: 'Healthy', detail: `It covers your costs and meets your ${target} target.` };
  }
}

/** The whole check as plain text the owner can paste into notes or a message to a partner. */
export function buildResultText(input: { costs: Costs; job: Job; result: QuoteResult }): string {
  const { costs, job, result } = input;
  const target = `${formatHours(costs.marginPercent)}%`;
  const lines = [
    'Quote Check (estimate only, based on the numbers I entered)',
    `Job: ${formatHours(job.hoursOnSite)} h on site + ${job.driveMinutes} min drive, ` +
      `crew of ${job.crewSize} = ${formatHours(result.jobManHours)} man-hours, ` +
      `materials ${formatMoney(job.materialsCents)}`,
    `Break-even price: ${formatMoney(result.breakEvenCents)}`,
    `Price at my ${target} margin: ${formatMoney(result.targetPriceCents)}`,
  ];
  if (result.planned) {
    lines.push(
      `My price ${formatMoney(result.planned.priceCents)} pays ` +
        `${formatMoney(result.planned.perManHourCents)} per man-hour. ` +
        firstPersonVerdict(result.planned.verdict, target),
    );
  }
  lines.push(
    `If my overhead is 20% higher, the break-even is ${formatMoney(result.breakEvenWithMoreOverheadCents)}`,
  );
  return lines.join('\n');
}

function firstPersonVerdict(verdict: Verdict, target: string): string {
  switch (verdict) {
    case 'below':
      return 'Below my floor: this price loses money.';
    case 'thin':
      return `Thin: covers costs but leaves less than my ${target} target.`;
    case 'healthy':
      return `Healthy: covers costs and meets my ${target} target.`;
  }
}
