'use client';

import { useRef, useState } from 'react';

import { Alert } from '@speedy/ui/alert';
import { Eyebrow } from '@speedy/ui/eyebrow';

import { calculateQuote } from '@/features/quote-check/calculate';
import type { QuoteResult } from '@/features/quote-check/calculate';
import { DEFAULT_COSTS_FORM, parseCostsForm } from '@/features/quote-check/parse-form';
import type { CostsForm, FieldErrors, JobForm } from '@/features/quote-check/parse-form';
import type { Costs, Job } from '@/features/quote-check/schemas';
import { useSavedCosts } from '@/hooks/use-saved-costs';

import { CostsStep } from './costs-step';
import { JobStep } from './job-step';
import { ResultStep } from './result-step';

type View =
  | { step: 'costs' }
  | { step: 'job' }
  | { step: 'result'; costs: Costs; job: Job; result: QuoteResult };

const TITLES: Record<View['step'], { eyebrow: string; title: string }> = {
  costs: { eyebrow: 'Step 1 of 3 · once', title: 'Your costs' },
  job: { eyebrow: 'Step 2 of 3', title: 'This job' },
  result: { eyebrow: 'Step 3 of 3', title: 'Your numbers' },
};

/**
 * The whole check on one screen at a time: costs (once, remembered on this phone), the job,
 * the result. Nothing leaves the phone. With costs already saved it opens on the job.
 */
export function QuoteCheckFlow() {
  const [saved, saveCosts, isLoaded] = useSavedCosts();
  const [chosen, setChosen] = useState<View | null>(null);
  // null until the owner types, so the crew size follows their usual crew from the costs.
  const [jobForm, setJobForm] = useState<JobForm | null>(null);
  const [costsErrors, setCostsErrors] = useState<FieldErrors<CostsForm>>({});
  const [error, setError] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const view: View = chosen ?? (saved ? { step: 'job' } : { step: 'costs' });
  const costsForm: CostsForm = saved ?? DEFAULT_COSTS_FORM;
  const hasCostsErrors = Object.keys(costsErrors).length > 0;

  const go = (next: View) => {
    setChosen(next);
    setError(null);
    // Move focus to the new step's title so screen readers and keyboards start at the top.
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0 });
      headingRef.current?.focus();
    });
  };
  const handleSaveCosts = (form: CostsForm) => {
    saveCosts(form);
    setCostsErrors({});
    go({ step: 'job' });
  };
  const handleCheck = (job: Job) => {
    const costs = parseCostsForm(costsForm);
    if (!costs.ok) {
      setCostsErrors(costs.error);
      return go({ step: 'costs' });
    }
    const result = calculateQuote(costs.value, job);
    if (!result.ok) return setError(result.error.message);
    // TODO(naples-ai): send a "check completed" PostHog event here (trade, verdict, no dollar amounts) — https://app.clickup.com/t/1dfc7p9y9j5
    go({ step: 'result', costs: costs.value, job, result: result.value });
  };
  const handleCheckAnother = () => {
    setJobForm(null);
    go({ step: 'job' });
  };
  const handleEditCosts = () => go({ step: 'costs' });

  if (!isLoaded) return <p className="text-muted">Loading your costs…</p>;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Eyebrow>{TITLES[view.step].eyebrow}</Eyebrow>
        <h1 ref={headingRef} tabIndex={-1} className="text-3xl leading-tight text-ink outline-none">
          {TITLES[view.step].title}
        </h1>
      </div>
      {error ? <Alert tone="error">{error}</Alert> : null}
      {view.step === 'costs' && hasCostsErrors ? (
        <Alert tone="error">One of your saved costs needs a fix. It is marked below.</Alert>
      ) : null}
      {view.step === 'costs' ? (
        <CostsStep initial={costsForm} initialErrors={costsErrors} onSave={handleSaveCosts} />
      ) : null}
      {view.step === 'job' ? (
        <JobStep
          trade={costsForm.trade}
          form={jobForm ?? emptyJobForm(costsForm.crewSize)}
          onFormChange={setJobForm}
          onCheck={handleCheck}
          onEditCosts={handleEditCosts}
        />
      ) : null}
      {view.step === 'result' ? (
        <ResultStep
          costs={view.costs}
          job={view.job}
          result={view.result}
          onCheckAnother={handleCheckAnother}
          onEditCosts={handleEditCosts}
        />
      ) : null}
    </div>
  );
}

function emptyJobForm(crewSize: string): JobForm {
  return { hoursOnSite: '', crewSize, driveMinutes: '', materials: '', plannedPrice: '' };
}
