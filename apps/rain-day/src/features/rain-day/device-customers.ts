import { z } from 'zod';

import { weekdayName } from '@/lib/weekday';

import { skipReason } from './plan';

import type { FormCustomer } from './rain-day-form';

export const MAX_NAME_LENGTH = 120;

/**
 * The customer list of an owner who has not signed in. It lives in localStorage on their phone
 * only: the repo rule is that customer names and numbers reach our servers only behind sign-in.
 */
const deviceCustomerSchema = z.object({
  id: z.string().min(1),
  name: z
    .string()
    .trim()
    .min(1)
    .transform((name) => name.slice(0, MAX_NAME_LENGTH)),
  phone: z.string().regex(/^\+[1-9]\d{6,14}$/),
  day: z.number().int().min(0).max(6),
});

export type DeviceCustomer = z.infer<typeof deviceCustomerSchema>;

export type NewDeviceCustomer = Omit<DeviceCustomer, 'id'>;

export const DEVICE_CUSTOMERS_KEY = 'rain-day:device-customers';

const NO_OPT_OUTS: ReadonlySet<string> = new Set();

/**
 * Read the saved list entry by entry: a broken entry is dropped on its own, so one bad row never
 * empties the owner's only copy of the list. Junk that is not a list starts an empty list.
 */
export const parseDeviceCustomers = (raw: string | null): DeviceCustomer[] => {
  if (!raw) return [];
  try {
    const entries = z.array(z.unknown()).safeParse(JSON.parse(raw));
    if (!entries.success) return [];
    return entries.data.flatMap((entry) => {
      const parsed = deviceCustomerSchema.safeParse(entry);
      return parsed.success ? [parsed.data] : [];
    });
  } catch {
    return [];
  }
};

/** Add customers. One entry per phone number: adding a number again replaces it. */
export const addDeviceCustomers = (
  current: readonly DeviceCustomer[],
  incoming: readonly NewDeviceCustomer[],
): DeviceCustomer[] => {
  const byPhone = new Map(current.map((customer) => [customer.phone, customer]));
  for (const customer of incoming) {
    const id = byPhone.get(customer.phone)?.id ?? crypto.randomUUID();
    byPhone.set(customer.phone, { ...customer, id });
  }
  return [...byPhone.values()];
};

export const removeDeviceCustomer = (
  current: readonly DeviceCustomer[],
  id: string,
): DeviceCustomer[] => current.filter((customer) => customer.id !== id);

/**
 * The customers whose usual day is `day`, shaped for the send list. Opt-outs are only known to
 * the server (from STOP replies), so on the device only non-US numbers are skipped.
 */
export const customersForDay = (
  customers: readonly DeviceCustomer[],
  day: number,
): FormCustomer[] =>
  customers
    .filter((customer) => customer.day === day)
    .map((customer) => ({
      id: customer.id,
      name: customer.name,
      phone: customer.phone,
      skip: skipReason(customer, NO_OPT_OUTS),
    }));

/** Drop the customers whose numbers are now saved to the owner's account. */
export const forgetDeviceCustomers = (
  current: readonly DeviceCustomer[],
  savedPhones: readonly string[],
): DeviceCustomer[] => {
  const saved = new Set(savedPhones);
  return current.filter((customer) => !saved.has(customer.phone));
};

/** The list as "Name, phone, Day" lines, the format the signed-in import box reads. */
export const toImportLines = (customers: readonly DeviceCustomer[]): string =>
  customers
    .map((customer) => `${customer.name}, ${customer.phone}, ${weekdayName(customer.day)}`)
    .join('\n')
    .concat(customers.length > 0 ? '\n' : '');
