import { describe, expect, it } from 'vitest';

import {
  DEFAULT_COSTS_FORM,
  parseCostsForm,
  parseJobForm,
  toCents,
} from '@/features/quote-check/parse-form';

import type { CostsForm, JobForm } from '@/features/quote-check/parse-form';

const COSTS_FORM: CostsForm = {
  truckFuel: '600',
  insurance: '$350',
  equipment: '300.00',
  phoneSoftware: '120',
  other: '130',
  payPerHour: '25',
  hoursPerWeek: '40',
  crewSize: '2',
  marginPercent: '30',
  trade: 'lawn',
};

const JOB_FORM: JobForm = {
  hoursOnSite: '3',
  crewSize: '2',
  driveMinutes: '30',
  materials: '40',
  plannedPrice: '300',
};

describe('toCents', () => {
  it('reads what owners type for dollars', () => {
    expect(toCents('25')).toBe(2_500);
    expect(toCents('$1,250.5')).toBe(125_050);
    expect(toCents(' 19.99 ')).toBe(1_999);
    expect(toCents('.5')).toBe(50);
    expect(toCents('0.1')).toBe(10);
  });

  it('turns anything else into NaN so validation can say so', () => {
    expect(toCents('abc')).toBeNaN();
    expect(toCents('-5')).toBeNaN();
    expect(toCents('1.234')).toBeNaN();
    expect(toCents('1e5')).toBeNaN();
  });

  it('accepts commas only as thousands separators', () => {
    expect(toCents('1,250')).toBe(125_000);
    expect(toCents('12,345,678.90')).toBe(1_234_567_890);
    expect(toCents('12,50')).toBeNaN();
    expect(toCents('1,2,3')).toBeNaN();
    expect(toCents('0,500')).toBeNaN();
  });

  it('accepts a trailing decimal point from a phone keypad', () => {
    expect(toCents('25.')).toBe(2_500);
  });
});

describe('parseCostsForm', () => {
  it('parses a filled-in form into cents and numbers', () => {
    const result = parseCostsForm(COSTS_FORM);

    expect(result).toEqual({
      ok: true,
      value: {
        overhead: {
          truckFuelCents: 60_000,
          insuranceCents: 35_000,
          equipmentCents: 30_000,
          phoneSoftwareCents: 12_000,
          otherCents: 13_000,
        },
        payPerCrewHourCents: 2_500,
        billableHoursPerWeek: 40,
        crewSize: 2,
        marginPercent: 30,
        trade: 'lawn',
      },
    });
  });

  it('treats blank overhead lines as $0', () => {
    const result = parseCostsForm({
      ...COSTS_FORM,
      truckFuel: '',
      insurance: ' ',
      equipment: '',
      phoneSoftware: '',
      other: '',
    });

    expect(result.ok && result.value.overhead.truckFuelCents).toBe(0);
  });

  it('accepts a margin typed with a percent sign', () => {
    const result = parseCostsForm({ ...COSTS_FORM, marginPercent: '25%' });

    expect(result.ok && result.value.marginPercent).toBe(25);
  });

  it('points each problem at its field in plain words', () => {
    const result = parseCostsForm({
      ...COSTS_FORM,
      other: 'lots',
      payPerHour: '',
      hoursPerWeek: '0',
      crewSize: '1.5',
      marginPercent: '100',
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toEqual({
      other: 'Enter other costs in dollars.',
      payPerHour: 'Enter pay per crew hour in dollars.',
      hoursPerWeek: 'Billable hours per week must be at least 1.',
      crewSize: 'Usual crew size must be a whole number.',
      marginPercent: "Target margin can't be over 90%.",
    });
  });

  it('starts new owners at a 30% margin and a crew of one', () => {
    expect(DEFAULT_COSTS_FORM.marginPercent).toBe('30');
    expect(DEFAULT_COSTS_FORM.crewSize).toBe('1');
  });
});

describe('parseJobForm', () => {
  it('parses a filled-in job', () => {
    expect(parseJobForm(JOB_FORM)).toEqual({
      ok: true,
      value: {
        hoursOnSite: 3,
        crewSize: 2,
        driveMinutes: 30,
        materialsCents: 4_000,
        plannedPriceCents: 30_000,
      },
    });
  });

  it('treats blank drive and materials as 0 and a blank price as no price', () => {
    const result = parseJobForm({ ...JOB_FORM, driveMinutes: '', materials: '', plannedPrice: '' });

    expect(result).toEqual({
      ok: true,
      value: {
        hoursOnSite: 3,
        crewSize: 2,
        driveMinutes: 0,
        materialsCents: 0,
        plannedPriceCents: undefined,
      },
    });
  });

  it('says to use a point for cents on the costs form too, with a dollar sign and spaces', () => {
    const result = parseCostsForm({ ...COSTS_FORM, payPerHour: '$ 12,50' });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.payPerHour).toBe('Use a point for cents, like 12.50.');
  });

  it('says to use a point for cents when a comma is used that way', () => {
    const result = parseJobForm({ ...JOB_FORM, materials: '12,50' });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.materials).toBe('Use a point for cents, like 12.50.');
  });

  it('refuses a comma used as a decimal point in hours', () => {
    const result = parseJobForm({ ...JOB_FORM, hoursOnSite: '2,5' });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.hoursOnSite).toBe('Enter the hours on site.');
  });

  it('accepts a trailing decimal point in hours', () => {
    const result = parseJobForm({ ...JOB_FORM, hoursOnSite: '3.' });

    expect(result.ok && result.value.hoursOnSite).toBe(3);
  });

  it('accepts half hours on site', () => {
    const result = parseJobForm({ ...JOB_FORM, hoursOnSite: '2.5' });

    expect(result.ok && result.value.hoursOnSite).toBe(2.5);
  });

  it('requires hours on site and refuses a $0 price', () => {
    const result = parseJobForm({ ...JOB_FORM, hoursOnSite: '', plannedPrice: '0' });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toEqual({
      hoursOnSite: 'Enter the hours on site.',
      plannedPrice: 'Your price must be more than $0, or leave it blank.',
    });
  });
});
