'use client';

import { useMemo, useRef, useState } from 'react';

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
 * the result. Nothing leaves the phone. With valid costs saved it opens on the job.
 */
export function QuoteCheckFlow() {
  const [saved, saveCosts, isLoaded] = useSavedCosts();
  const [chosen, setChosen] = useState<View | null>(null);
  // null until the owner types, so the crew size follows their usual crew from the costs.
  const [jobForm, setJobForm] = useState<JobForm | null>(null);
  const [error, setError] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  // Saved costs are re-checked on every load: limits can tighten between versions.
  const savedCheck = useMemo(() => (saved ? parseCostsForm(saved) : null), [saved]);
  const savedErrors: FieldErrors<CostsForm> = savedCheck?.ok === false ? savedCheck.error : {};
  const view: View = chosen ?? (savedCheck?.ok ? { step: 'job' } : { step: 'costs' });
  const costsForm: CostsForm = saved ?? DEFAULT_COSTS_FORM;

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
    // A job crew size still equal to the old usual crew (untouched, or typed the same) follows
    // the new usual crew.
    if (jobForm?.crewSize === costsForm.crewSize)
      setJobForm({ ...jobForm, crewSize: form.crewSize });
    go({ step: 'job' });
  };
  const handleCheck = (job: Job) => {
    if (!savedCheck?.ok) {
      go({ step: 'costs' });
      return;
    }
    const result = calculateQuote(savedCheck.value, job);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    // TODO(naples-ai): send a "check completed" PostHog event here (trade, verdict, no dollar amounts) — https://app.clickup.com/t/1dfc7p9y9j5
    go({ step: 'result', costs: savedCheck.value, job, result: result.value });
  };
  const handleCheckAnother = () => {
    setJobForm(null);
    go({ step: 'job' });
  };
  const handleEditCosts = () => go({ step: 'costs' });

  const renderStep = () => {
    switch (view.step) {
      case 'costs':
        return (
          <CostsStep initial={costsForm} initialErrors={savedErrors} onSave={handleSaveCosts} />
        );
      case 'job':
        return (
          <JobStep
            trade={costsForm.trade}
            form={jobForm ?? emptyJobForm(costsForm.crewSize)}
            onFormChange={setJobForm}
            onCheck={handleCheck}
            onEditCosts={handleEditCosts}
          />
        );
      case 'result':
        return (
          <ResultStep
            costs={view.costs}
            job={view.job}
            result={view.result}
            onCheckAnother={handleCheckAnother}
            onEditCosts={handleEditCosts}
          />
        );
    }
  };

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
      {renderStep()}
    </div>
  );
}

function emptyJobForm(crewSize: string): JobForm {
  return { hoursOnSite: '', crewSize, driveMinutes: '', materials: '', plannedPrice: '' };
}
