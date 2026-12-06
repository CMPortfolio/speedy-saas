'use client';

import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';

import { Alert } from '@speedy/ui/alert';
import { Button } from '@speedy/ui/button';
import { Input } from '@speedy/ui/input';

import { parseCostsForm } from '@/features/quote-check/parse-form';
import type { CostsForm, FieldErrors } from '@/features/quote-check/parse-form';
import { TRADES } from '@/features/quote-check/schemas';
import type { Trade } from '@/features/quote-check/schemas';
import { TRADE_COPY } from '@/features/quote-check/trades';

import { focusFirstInvalid } from './focus-first-invalid';
import { TradeSelect } from './trade-select';

type CostsStepProps = {
  initial: CostsForm;
  /** Problems found in saved costs, shown as soon as the step opens. */
  initialErrors?: FieldErrors<CostsForm>;
  onSave: (form: CostsForm) => void;
};

type TextField = Exclude<keyof CostsForm, 'trade'>;

const OVERHEAD_FIELDS: readonly { key: TextField; label: string }[] = [
  { key: 'truckFuel', label: 'Truck and fuel' },
  { key: 'insurance', label: 'Insurance' },
  { key: 'equipment', label: 'Equipment' },
  { key: 'phoneSoftware', label: 'Phone and software' },
  { key: 'other', label: 'Other monthly costs' },
];

const MONEY_INPUT = { type: 'text', inputMode: 'decimal', autoComplete: 'off' } as const;
const COUNT_INPUT = { type: 'text', inputMode: 'numeric', autoComplete: 'off' } as const;

/** "Your costs": done once, about a minute, then remembered on this phone. */
export function CostsStep({ initial, initialErrors = {}, onSave }: CostsStepProps) {
  const [form, setForm] = useState<CostsForm>(initial);
  const [errors, setErrors] = useState<FieldErrors<CostsForm>>(initialErrors);
  const formRef = useRef<HTMLFormElement>(null);
  const copy = TRADE_COPY[form.trade];
  const hasInitialErrors = Object.keys(initialErrors).length > 0;
  // The saved-costs alert lasts only while a marked field is still unfixed.
  const showSavedAlert = hasInitialErrors && Object.keys(errors).length > 0;

  // Opening with problems in saved costs: take the owner straight to the first one.
  useEffect(() => {
    if (hasInitialErrors) focusFirstInvalid(formRef.current);
  }, [hasInitialErrors]);

  const handleChange = (key: TextField) => (event: ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [key]: event.target.value });
    // Editing a field clears its mark; Save checks everything again.
    if (errors[key] !== undefined) setErrors(withoutKey(errors, key));
  };
  const handleTrade = (trade: Trade) => setForm({ ...form, trade });
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = parseCostsForm(form);
    setErrors(parsed.ok ? {} : parsed.error);
    if (!parsed.ok) {
      focusFirstInvalid(formRef.current);
      return;
    }
    onSave(form);
  };

  return (
    <form ref={formRef} noValidate onSubmit={handleSubmit} className="space-y-6">
      {showSavedAlert ? (
        <Alert tone="error">One of your saved costs needs a fix. It is marked below.</Alert>
      ) : null}
      <p className="text-sm text-muted">
        Saved on this phone only. Nothing you type here is sent anywhere. Rough numbers are fine.
      </p>
      <TradeSelect value={form.trade} trades={TRADES} onChange={handleTrade} />
      <fieldset className="space-y-4">
        <legend className="mb-2 text-lg font-semibold text-ink">
          What the business costs a month
        </legend>
        {OVERHEAD_FIELDS.map((field) => (
          <Input
            key={field.key}
            {...MONEY_INPUT}
            label={field.label}
            hint={field.key === 'equipment' ? `For example ${copy.equipmentExample}.` : undefined}
            placeholder="$0"
            value={form[field.key]}
            onChange={handleChange(field.key)}
            error={errors[field.key]}
          />
        ))}
      </fieldset>
      <fieldset className="space-y-4">
        <legend className="mb-2 text-lg font-semibold text-ink">Your crew</legend>
        <Input
          {...MONEY_INPUT}
          label="Pay per crew hour"
          hint="What an hour of one person's time costs you, your own included. Use the average if pay differs."
          placeholder="$0"
          value={form.payPerHour}
          onChange={handleChange('payPerHour')}
          error={errors.payPerHour}
        />
        <Input
          {...MONEY_INPUT}
          label="Billable hours per week"
          hint="Hours each person spends on jobs in a normal week, drive time included. Leave out office and shop time. Monthly hours = this × 52 ÷ 12 × your usual crew size."
          value={form.hoursPerWeek}
          onChange={handleChange('hoursPerWeek')}
          error={errors.hoursPerWeek}
        />
        <Input
          {...COUNT_INPUT}
          label="Usual crew size"
          hint="People on a typical job, you included."
          value={form.crewSize}
          onChange={handleChange('crewSize')}
          error={errors.crewSize}
        />
        <Input
          {...MONEY_INPUT}
          label="Target margin (%)"
          hint="The share of the price you want left after costs. 30% is a common starting point."
          value={form.marginPercent}
          onChange={handleChange('marginPercent')}
          error={errors.marginPercent}
        />
      </fieldset>
      <Button type="submit" size="lg" fullWidth>
        Save and price a job
      </Button>
    </form>
  );
}

function withoutKey(errors: FieldErrors<CostsForm>, key: TextField): FieldErrors<CostsForm> {
  const { [key]: _removed, ...rest } = errors;
  return rest;
}
