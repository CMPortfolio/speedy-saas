import { z } from 'zod';

import { defaultTemplate, MAX_TEMPLATE } from '../setup/schema';

import type { TemplateSource } from '../missed-calls/pick-template';

export const MAX_BUSINESS_NAME = 120;

/**
 * The business name and text for an owner who has not signed in. Kept in localStorage on their
 * phone only and never sent to us.
 */
const deviceLineSchema = z.object({
  businessName: z.string().transform((name) => name.slice(0, MAX_BUSINESS_NAME)),
  /** Null until the owner writes their own text; the suggestion follows the business name. */
  template: z
    .string()
    .transform((text) => text.slice(0, MAX_TEMPLATE))
    .nullable(),
});

export type DeviceLine = z.infer<typeof deviceLineSchema>;

export const DEVICE_LINE_KEY = 'missed-call:device-line';

export const EMPTY_DEVICE_LINE: DeviceLine = { businessName: '', template: null };

const DEFAULT_TIMEZONE = 'America/New_York';

/** Read the saved line; anything missing or malformed starts empty. */
export const parseDeviceLine = (raw: string | null): DeviceLine => {
  if (!raw) return EMPTY_DEVICE_LINE;
  try {
    const parsed = deviceLineSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : EMPTY_DEVICE_LINE;
  } catch {
    return EMPTY_DEVICE_LINE;
  }
};

/** What the text-back panel needs: the owner's text, or the suggestion. No hours on the device. */
export const deviceTemplateSource = (line: DeviceLine): TemplateSource => ({
  template: line.template?.trim() ? line.template : defaultTemplate(line.businessName),
  afterHoursTemplate: null,
  quietHours: null,
  timezone: DEFAULT_TIMEZONE,
});
