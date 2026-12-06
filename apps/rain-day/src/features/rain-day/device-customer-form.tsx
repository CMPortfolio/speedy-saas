'use client';

import { useId, useMemo, useState } from 'react';
import type { FormEvent } from 'react';

import { formatUsPhone, isUsDomesticPhone, normalizeUsPhone } from '@speedy/lib/phone';
import { Button } from '@speedy/ui/button';
import { CsvImport } from '@speedy/ui/csv-import';
import { Input } from '@speedy/ui/input';
import type { AcceptedRow, RowValidators } from '@speedy/ui/csv';

import { parseWeekday, SERVICE_DAY_OPTIONS, weekdayName, type ServiceDay } from '@/lib/weekday';

import { MAX_NAME_LENGTH, type NewDeviceCustomer } from './device-customers';

type Phone = NonNullable<ReturnType<typeof normalizeUsPhone>>;

export type DeviceCustomerFormProps = {
  /** The day picked as off, so a new customer lands on today's list by default. */
  defaultDay: number;
  existingPhones: readonly string[];
  onAdd: (customers: readonly NewDeviceCustomer[]) => void;
};

const selectClass =
  'min-h-tap rounded-brand border border-field bg-surface px-3 text-base text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

/** Add one customer, or paste a list, to the list kept on this phone. */
export const DeviceCustomerForm = ({
  defaultDay,
  existingPhones,
  onAdd,
}: DeviceCustomerFormProps) => {
  const dayId = useId();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [day, setDay] = useState(defaultDay);
  const [error, setError] = useState<string | undefined>(undefined);
  const [pasted, setPasted] = useState('');

  const validators = useMemo<RowValidators<Phone, ServiceDay>>(
    () => ({
      phone: (value: string) => (isUsDomesticPhone(value) ? normalizeUsPhone(value) : null),
      day: parseWeekday,
      existingPhones: new Set(existingPhones.map(normalizeUsPhone).filter(isPhone)),
    }),
    [existingPhones],
  );

  const handleAdd = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = normalizeUsPhone(phone);
    if (!name.trim() || !normalized || !isUsDomesticPhone(phone)) {
      setError('Enter a name and a 10-digit US cell number.');
      return;
    }
    onAdd([{ name: name.trim(), phone: normalized, day }]);
    setName('');
    setPhone('');
    setError(undefined);
  };

  const handlePasted = (rows: AcceptedRow<Phone, ServiceDay>[]) => {
    onAdd(
      rows.map((row) => ({
        name: row.name.slice(0, MAX_NAME_LENGTH),
        phone: row.phone,
        day: row.day,
      })),
    );
    setPasted('');
  };

  return (
    <div className="flex flex-col gap-4">
      <form className="flex flex-col gap-3" noValidate onSubmit={handleAdd}>
        <Input
          label="Customer name"
          maxLength={MAX_NAME_LENGTH}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <Input
          label="Their cell"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          error={error}
        />
        <div className="flex flex-col gap-1">
          <label htmlFor={dayId} className="text-sm font-medium text-ink">
            Their usual day
          </label>
          <select
            id={dayId}
            value={day}
            onChange={(event) => setDay(Number(event.target.value))}
            className={selectClass}
          >
            {SERVICE_DAY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" variant="secondary">
          Add customer
        </Button>
      </form>
      <details className="rounded-brand border border-border bg-surface p-3">
        <summary className="min-h-tap cursor-pointer py-2 text-base font-medium text-ink">
          Paste a list instead
        </summary>
        <CsvImport
          text={pasted}
          onTextChange={setPasted}
          validators={validators}
          onImport={handlePasted}
          formatPhone={formatUsPhone}
          formatDay={weekdayName}
        />
      </details>
    </div>
  );
};

const isPhone = (phone: Phone | null): phone is Phone => phone !== null;
