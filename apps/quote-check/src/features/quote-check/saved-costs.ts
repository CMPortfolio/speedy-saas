import { z } from 'zod';

import { TRADES } from './schemas';
import type { CostsForm } from './parse-form';

/**
 * The owner's costs live on this phone only (localStorage), never on a server. The form is
 * stored as typed, so the fields refill exactly; it is validated again before every check.
 */
export const SAVED_COSTS_KEY = 'quote-check.costs.v1';

const savedCostsSchema = z.object({
  truckFuel: z.string(),
  insurance: z.string(),
  equipment: z.string(),
  phoneSoftware: z.string(),
  other: z.string(),
  payPerHour: z.string(),
  hoursPerWeek: z.string(),
  crewSize: z.string(),
  marginPercent: z.string(),
  trade: z.enum(TRADES),
});

type ReadableStorage = Pick<Storage, 'getItem'>;
type WritableStorage = Pick<Storage, 'setItem'>;

/** The saved costs form, or null when there is none or it can't be read. */
export function readSavedCosts(storage: ReadableStorage | null): CostsForm | null {
  try {
    const raw = storage?.getItem(SAVED_COSTS_KEY);
    if (!raw) return null;
    const parsed = savedCostsSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    // Broken JSON or storage blocked: treat as nothing saved, the owner types the costs again.
    return null;
  }
}

/** Saves the costs form. Returns false when storage refuses (private mode, full storage). */
export function writeSavedCosts(storage: WritableStorage | null, form: CostsForm): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SAVED_COSTS_KEY, JSON.stringify(form));
    return true;
  } catch {
    // The caller keeps the costs in memory instead, so this visit still works.
    return false;
  }
}
