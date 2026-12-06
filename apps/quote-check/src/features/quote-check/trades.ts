import type { Trade } from './schemas';

export interface TradeCopy {
  label: string;
  /** What a typical job sounds like, for the job step's intro. */
  jobExample: string;
  materialsExample: string;
  equipmentExample: string;
}

/** The trade only changes example wording. It never changes a number. */
export const TRADE_COPY: Record<Trade, TradeCopy> = {
  lawn: {
    label: 'Lawn and landscaping',
    jobExample: 'a weekly mow and edge, or a mulch install',
    materialsExample: 'mulch, sod, plants, fertilizer',
    equipmentExample: 'mower and trimmer payments, blades, repairs',
  },
  hvac: {
    label: 'HVAC',
    jobExample: 'a maintenance visit or a condenser swap',
    materialsExample: 'parts, refrigerant, filters',
    equipmentExample: 'gauges, vacuum pump, recovery machine',
  },
  plumbing: {
    label: 'Plumbing',
    jobExample: 'a water heater install or a drain call',
    materialsExample: 'parts, fittings, fixtures',
    equipmentExample: 'drain machine, camera, press tool',
  },
  pool: {
    label: 'Pool service',
    jobExample: 'a weekly service or a green-to-clean',
    materialsExample: 'chemicals, filters, parts',
    equipmentExample: 'vacuum, test kits, pump repairs',
  },
  cleaning: {
    label: 'Cleaning',
    jobExample: 'a recurring clean or a move-out clean',
    materialsExample: 'supplies and chemicals',
    equipmentExample: 'vacuums, carpet machine, mops',
  },
  other: {
    label: 'Other',
    jobExample: 'the job in front of you',
    materialsExample: 'parts and supplies',
    equipmentExample: 'tools, machines and their repairs',
  },
};
