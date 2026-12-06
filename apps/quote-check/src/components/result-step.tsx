'use client';

import { Alert } from '@speedy/ui/alert';
import type { AlertTone } from '@speedy/ui/alert';
import { Button } from '@speedy/ui/button';
import { Card } from '@speedy/ui/card';

import type { QuoteResult, Verdict } from '@/features/quote-check/calculate';
import { formatHours, formatMoney, verdictCopy } from '@/features/quote-check/format';
import type { Costs, Job } from '@/features/quote-check/schemas';

import { CopyResult } from './copy-result';

type ResultStepProps = {
  costs: Costs;
  job: Job;
  result: QuoteResult;
  onCheckAnother: () => void;
  onEditCosts: () => void;
};

const VERDICT_TONE: Record<Verdict, AlertTone> = {
  below: 'error',
  thin: 'warning',
  healthy: 'success',
};

/** The result: floor, target price, what the planned price pays, and a plain verdict. */
export function ResultStep({ costs, job, result, onCheckAnother, onEditCosts }: ResultStepProps) {
  const target = `${formatHours(costs.marginPercent)}%`;

  return (
    <div className="space-y-6">
      <Card accent className="space-y-1">
        <p className="text-sm font-medium text-ink-2">Lowest price before you lose money</p>
        <p data-testid="break-even" className="text-4xl font-semibold text-ink">
          {formatMoney(result.breakEvenCents)}
        </p>
        <p className="text-sm text-muted">
          {formatHours(result.jobManHours)} man-hours at about{' '}
          {formatMoney(result.costPerManHourCents)} each, plus {formatMoney(job.materialsCents)}{' '}
          materials.
        </p>
      </Card>
      <Card className="space-y-1">
        <p className="text-sm font-medium text-ink-2">Price at your {target} margin</p>
        <p data-testid="target-price" className="text-3xl font-semibold text-ink">
          {formatMoney(result.targetPriceCents)}
        </p>
      </Card>
      {result.planned ? (
        <PlannedPriceCard planned={result.planned} target={costs.marginPercent} />
      ) : null}
      <p data-testid="more-overhead" className="text-base text-ink-2">
        If your overhead is 20% higher than you entered, the floor is{' '}
        <strong className="font-semibold text-ink">
          {formatMoney(result.breakEvenWithMoreOverheadCents)}
        </strong>
        .
      </p>
      <p className="text-sm text-muted">Estimate only, based on the numbers you entered.</p>
      <CopyResult costs={costs} job={job} result={result} />
      {/* TODO(naples-ai): shared email prompt goes here, after a completed check — https://app.clickup.com/t/1dfc7p9y9j6 */}
      <div className="space-y-2">
        <Button size="lg" fullWidth onClick={onCheckAnother}>
          Check another job
        </Button>
        <Button variant="ghost" fullWidth onClick={onEditCosts}>
          Change your costs
        </Button>
      </div>
      {/* TODO(naples-ai): in-tool "other tools" panel goes here (PR #30) — https://app.clickup.com/t/1dfc7p9y9j7 */}
    </div>
  );
}

type PlannedPriceCardProps = {
  planned: NonNullable<QuoteResult['planned']>;
  target: number;
};

function PlannedPriceCard({ planned, target }: PlannedPriceCardProps) {
  const verdict = verdictCopy(planned.verdict, target);
  return (
    <Card className="space-y-3">
      <div className="space-y-1">
        <p className="text-sm font-medium text-ink-2">
          Your price of {formatMoney(planned.priceCents)} pays
        </p>
        <p className="text-3xl font-semibold text-ink">
          <span data-testid="per-man-hour">{formatMoney(planned.perManHourCents)}</span>
          <span className="text-base font-medium text-ink-2"> per man-hour</span>
        </p>
      </div>
      <Alert tone={VERDICT_TONE[planned.verdict]}>
        <span data-testid="verdict">
          <strong className="font-semibold">{verdict.label}.</strong> {verdict.detail}
        </span>
      </Alert>
    </Card>
  );
}
