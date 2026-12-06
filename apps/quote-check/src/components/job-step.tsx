'use client';

import { useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';

import { Button } from '@speedy/ui/button';
import { Input } from '@speedy/ui/input';

import { parseJobForm } from '@/features/quote-check/parse-form';
import type { FieldErrors, JobForm } from '@/features/quote-check/parse-form';
import type { Job, Trade } from '@/features/quote-check/schemas';
import { TRADE_COPY } from '@/features/quote-check/trades';

import { focusFirstInvalid } from './focus-first-invalid';

type JobStepProps = {
  trade: Trade;
  /** Kept by the flow, so typed numbers survive a trip to "Change your costs". */
  form: JobForm;
  onFormChange: (form: JobForm) => void;
  onCheck: (job: Job) => void;
  onEditCosts: () => void;
};

const DECIMAL_INPUT = { type: 'text', inputMode: 'decimal', autoComplete: 'off' } as const;
const COUNT_INPUT = { type: 'text', inputMode: 'numeric', autoComplete: 'off' } as const;

/** "This job": about 20 seconds once the costs are saved. */
export function JobStep({ trade, form, onFormChange, onCheck, onEditCosts }: JobStepProps) {
  const [errors, setErrors] = useState<FieldErrors<JobForm>>({});
  const formRef = useRef<HTMLFormElement>(null);
  const copy = TRADE_COPY[trade];

  const handleChange = (key: keyof JobForm) => (event: ChangeEvent<HTMLInputElement>) =>
    onFormChange({ ...form, [key]: event.target.value });
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = parseJobForm(form);
    setErrors(parsed.ok ? {} : parsed.error);
    if (!parsed.ok) {
      focusFirstInvalid(formRef.current);
      return;
    }
    onCheck(parsed.value);
  };

  return (
    <form ref={formRef} noValidate onSubmit={handleSubmit} className="space-y-4">
      <p className="text-base text-ink-2">
        The job you are about to price, like {copy.jobExample}.
      </p>
      <Input
        {...DECIMAL_INPUT}
        label="Hours on site"
        hint="How long the crew is at the job. 2.5 means two and a half hours."
        value={form.hoursOnSite}
        onChange={handleChange('hoursOnSite')}
        error={errors.hoursOnSite}
      />
      <Input
        {...COUNT_INPUT}
        label="Crew size on this job"
        value={form.crewSize}
        onChange={handleChange('crewSize')}
        error={errors.crewSize}
      />
      <Input
        {...COUNT_INPUT}
        label="Round-trip drive (minutes)"
        hint="There and back. Leave blank if it's on your way."
        placeholder="0"
        value={form.driveMinutes}
        onChange={handleChange('driveMinutes')}
        error={errors.driveMinutes}
      />
      <Input
        {...DECIMAL_INPUT}
        label="Materials ($)"
        hint={`What you pay for ${copy.materialsExample} on this job.`}
        placeholder="$0"
        value={form.materials}
        onChange={handleChange('materials')}
        error={errors.materials}
      />
      <Input
        {...DECIMAL_INPUT}
        label="Your planned price (optional)"
        hint="The price you were going to give. Leave blank to just see your floor."
        placeholder="$0"
        value={form.plannedPrice}
        onChange={handleChange('plannedPrice')}
        error={errors.plannedPrice}
      />
      <Button type="submit" size="lg" fullWidth>
        Check the price
      </Button>
      <Button variant="ghost" fullWidth onClick={onEditCosts}>
        Change your costs
      </Button>
    </form>
  );
}
