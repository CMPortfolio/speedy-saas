import { z } from 'zod';

/**
 * Guards for every number Quote Check calculates with. Money is integer cents. The limits stop
 * divide-by-zero (hours, crew, margin) and numbers no small crew would type, so a slip of the
 * thumb shows a plain message instead of a nonsense floor.
 */

export const TRADES = ['lawn', 'hvac', 'plumbing', 'pool', 'cleaning', 'other'] as const;
export type Trade = (typeof TRADES)[number];

export const LIMITS = {
  overheadLineCents: 10_000_000, // $100,000 a month on one line
  payPerHourCents: 50_000, // $500 an hour
  minHoursPerWeek: 1,
  hoursPerWeek: 100,
  crewSize: 25,
  marginPercent: 90,
  minHoursOnSite: 0.25, // 15 minutes
  hoursOnSite: 500,
  driveMinutes: 600, // 10 hours round trip
  materialsCents: 100_000_000, // $1,000,000
  priceCents: 100_000_000,
} as const;

const cents = (max: number, label: string) =>
  z
    .number({ error: `Enter ${label} in dollars.` })
    .int({ error: `Enter ${label} to the cent at most.` })
    .min(0, { error: `${capitalize(label)} can't be below $0.` })
    .max(max, { error: `That looks too high for ${label}. Check the number.` });

export const overheadSchema = z.object({
  truckFuelCents: cents(LIMITS.overheadLineCents, 'truck and fuel'),
  insuranceCents: cents(LIMITS.overheadLineCents, 'insurance'),
  equipmentCents: cents(LIMITS.overheadLineCents, 'equipment'),
  phoneSoftwareCents: cents(LIMITS.overheadLineCents, 'phone and software'),
  otherCents: cents(LIMITS.overheadLineCents, 'other costs'),
});

export const costsSchema = z.object({
  overhead: overheadSchema,
  payPerCrewHourCents: cents(LIMITS.payPerHourCents, 'pay per crew hour').min(1, {
    error: 'Enter what an hour of crew time costs you, including your own.',
  }),
  billableHoursPerWeek: z
    .number({ error: 'Enter your billable hours per week.' })
    .min(LIMITS.minHoursPerWeek, { error: 'Billable hours per week must be at least 1.' })
    .max(LIMITS.hoursPerWeek, {
      error: `Billable hours per week can't be over ${LIMITS.hoursPerWeek}.`,
    }),
  crewSize: crewSizeSchema('Usual crew size'),
  marginPercent: z
    .number({ error: 'Enter a target margin.' })
    .min(0, { error: "Target margin can't be below 0%." })
    .max(LIMITS.marginPercent, { error: `Target margin can't be over ${LIMITS.marginPercent}%.` }),
  trade: z.enum(TRADES).default('other'),
});

export const jobSchema = z.object({
  hoursOnSite: z
    .number({ error: 'Enter the hours on site.' })
    .min(LIMITS.minHoursOnSite, { error: 'Hours on site must be at least 0.25 (15 minutes).' })
    .max(LIMITS.hoursOnSite, { error: `Hours on site can't be over ${LIMITS.hoursOnSite}.` }),
  crewSize: crewSizeSchema('Crew size'),
  driveMinutes: z
    .number({ error: 'Enter the round-trip drive in minutes.' })
    .int({ error: 'Enter drive time in whole minutes.' })
    .min(0, { error: "Drive time can't be below 0." })
    .max(LIMITS.driveMinutes, {
      error: `Drive time can't be over ${LIMITS.driveMinutes} minutes.`,
    }),
  materialsCents: cents(LIMITS.materialsCents, 'materials'),
  plannedPriceCents: cents(LIMITS.priceCents, 'your price')
    .min(1, { error: 'Your price must be more than $0, or leave it blank.' })
    .optional(),
});

export type Overhead = z.infer<typeof overheadSchema>;
export type Costs = z.infer<typeof costsSchema>;
export type Job = z.infer<typeof jobSchema>;

function crewSizeSchema(label: string) {
  return z
    .number({ error: `Enter ${label.toLowerCase()}.` })
    .int({ error: `${label} must be a whole number.` })
    .min(1, { error: `${label} must be at least 1.` })
    .max(LIMITS.crewSize, { error: `${label} can't be over ${LIMITS.crewSize}.` });
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
