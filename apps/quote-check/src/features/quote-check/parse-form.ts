import { err, ok } from '@speedy/lib/result';
import type { Result } from '@speedy/lib/result';
import type { z } from 'zod';

import { costsSchema, jobSchema } from './schemas';
import type { Costs, Job, Trade } from './schemas';

/** The "Your costs" form exactly as typed: strings, so the fields can refill from the phone. */
export interface CostsForm {
  truckFuel: string;
  insurance: string;
  equipment: string;
  phoneSoftware: string;
  other: string;
  payPerHour: string;
  hoursPerWeek: string;
  crewSize: string;
  marginPercent: string;
  trade: Trade;
}

/** The "This job" form exactly as typed. */
export interface JobForm {
  hoursOnSite: string;
  crewSize: string;
  driveMinutes: string;
  materials: string;
  plannedPrice: string;
}

export type FieldErrors<Form> = Partial<Record<keyof Form, string>>;

export const DEFAULT_COSTS_FORM: CostsForm = {
  truckFuel: '',
  insurance: '',
  equipment: '',
  phoneSoftware: '',
  other: '',
  payPerHour: '',
  hoursPerWeek: '',
  crewSize: '1',
  marginPercent: '30',
  trade: 'other',
};

// Commas only as thousands groups ("1,250"), so "12,50" is refused instead of read as 1250.
// A trailing point ("25.") is fine: phone keypads leave one easily.
const DOLLARS = /^(([1-9]\d{0,2}(,\d{3})+|\d+)(\.\d{0,2})?|\.\d{1,2})$/;
// "12,50": a comma where a point for cents was meant (common on phones set to other regions).
const COMMA_CENTS = /^\d+,\d{1,2}$/;
const COMMA_CENTS_MESSAGE = 'Use a point for cents, like 12.50.';
const DECIMAL = /^(\d+(\.\d*)?|\.\d+)$/;

// Where each schema path lands in the form, so a message shows under the right field.
const COSTS_FIELDS: Record<string, keyof CostsForm> = {
  'overhead.truckFuelCents': 'truckFuel',
  'overhead.insuranceCents': 'insurance',
  'overhead.equipmentCents': 'equipment',
  'overhead.phoneSoftwareCents': 'phoneSoftware',
  'overhead.otherCents': 'other',
  payPerCrewHourCents: 'payPerHour',
  billableHoursPerWeek: 'hoursPerWeek',
  crewSize: 'crewSize',
  marginPercent: 'marginPercent',
  trade: 'trade',
};

// Fields typed in dollars: the only ones where "12,50" means cents.
const COSTS_MONEY_FIELDS: ReadonlySet<keyof CostsForm> = new Set<keyof CostsForm>([
  'truckFuel',
  'insurance',
  'equipment',
  'phoneSoftware',
  'other',
  'payPerHour',
]);
const JOB_MONEY_FIELDS: ReadonlySet<keyof JobForm> = new Set<keyof JobForm>([
  'materials',
  'plannedPrice',
]);

const JOB_FIELDS: Record<string, keyof JobForm> = {
  hoursOnSite: 'hoursOnSite',
  crewSize: 'crewSize',
  driveMinutes: 'driveMinutes',
  materialsCents: 'materials',
  plannedPriceCents: 'plannedPrice',
};

/** Dollars as an owner types them ("$1,250.50", "25", ".5") to integer cents; anything else is NaN. */
export function toCents(text: string): number {
  const cleaned = text.replace(/[$\s]/g, '');
  if (!DOLLARS.test(cleaned)) return Number.NaN;
  return Math.round(Number(cleaned.replace(/,/g, '')) * 100);
}

/** Checks the costs form and returns validated costs, or a plain message per field. */
export function parseCostsForm(form: CostsForm): Result<Costs, FieldErrors<CostsForm>> {
  const parsed = costsSchema.safeParse({
    overhead: {
      truckFuelCents: centsOr(form.truckFuel, 0),
      insuranceCents: centsOr(form.insurance, 0),
      equipmentCents: centsOr(form.equipment, 0),
      phoneSoftwareCents: centsOr(form.phoneSoftware, 0),
      otherCents: centsOr(form.other, 0),
    },
    payPerCrewHourCents: centsOr(form.payPerHour, Number.NaN),
    billableHoursPerWeek: toNumber(form.hoursPerWeek),
    crewSize: toNumber(form.crewSize),
    marginPercent: toNumber(form.marginPercent.replace('%', '')),
    trade: form.trade,
  });
  return parsed.success
    ? ok(parsed.data)
    : err(
        fieldErrors({
          error: parsed.error,
          fields: COSTS_FIELDS,
          moneyFields: COSTS_MONEY_FIELDS,
          form,
        }),
      );
}

/** Checks the job form. Blank drive and materials mean 0; a blank price means "no price yet". */
export function parseJobForm(form: JobForm): Result<Job, FieldErrors<JobForm>> {
  const parsed = jobSchema.safeParse({
    hoursOnSite: toNumber(form.hoursOnSite),
    crewSize: toNumber(form.crewSize),
    driveMinutes: isBlank(form.driveMinutes) ? 0 : toNumber(form.driveMinutes),
    materialsCents: centsOr(form.materials, 0),
    plannedPriceCents: centsOr(form.plannedPrice, undefined),
  });
  return parsed.success
    ? ok(parsed.data)
    : err(
        fieldErrors({
          error: parsed.error,
          fields: JOB_FIELDS,
          moneyFields: JOB_MONEY_FIELDS,
          form,
        }),
      );
}

function centsOr<T extends number | undefined>(text: string, blank: T): number | T {
  return isBlank(text) ? blank : toCents(text);
}

function toNumber(text: string): number {
  const cleaned = text.replace(/\s/g, '');
  return DECIMAL.test(cleaned) ? Number(cleaned) : Number.NaN;
}

function isBlank(text: string): boolean {
  return text.trim() === '';
}

function fieldErrors<Form extends object>(input: {
  error: z.ZodError;
  fields: Record<string, keyof Form>;
  moneyFields: ReadonlySet<keyof Form>;
  form: Form;
}): FieldErrors<Form> {
  const errors: FieldErrors<Form> = {};
  for (const issue of input.error.issues) {
    const field = input.fields[issue.path.join('.')];
    if (field === undefined || errors[field] !== undefined) continue;
    const isCommaCentsMoney = input.moneyFields.has(field) && isCommaCents(input.form[field]);
    errors[field] = isCommaCentsMoney ? COMMA_CENTS_MESSAGE : issue.message;
  }
  return errors;
}

function isCommaCents(typed: unknown): boolean {
  return typeof typed === 'string' && COMMA_CENTS.test(typed.replace(/[$\s]/g, ''));
}
