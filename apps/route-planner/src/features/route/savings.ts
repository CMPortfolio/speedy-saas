/**
 * Savings of the fastest order against the order the owner typed. Gas dollars are
 * miles saved ÷ mpg × price per gallon; both are editable on the page under "Gas math".
 */
export const METERS_PER_MILE = 1609.344;

export interface GasMath {
  mpg: number;
  pricePerGallon: number;
}

export const DEFAULT_GAS: GasMath = { mpg: 15, pricePerGallon: 3.2 };

export interface Totals {
  seconds: number;
  meters: number;
}

export interface Savings {
  minutesSaved: number;
  /** One decimal. */
  milesSaved: number;
  /** Cents. */
  gasSavedUsd: number;
  /** Less than a minute saved: the page says "Your order was already the fastest." */
  alreadyFastest: boolean;
}

const round = (value: number, places: number) => {
  const f = 10 ** places;
  return Math.round(value * f) / f;
};

export function computeSavings(best: Totals, typed: Totals, gas: GasMath = DEFAULT_GAS): Savings {
  const seconds = Math.max(0, typed.seconds - best.seconds);
  const miles = Math.max(0, typed.meters - best.meters) / METERS_PER_MILE;
  const gallons = gas.mpg > 0 && Number.isFinite(gas.mpg) ? miles / gas.mpg : 0;
  const price = Number.isFinite(gas.pricePerGallon) ? Math.max(0, gas.pricePerGallon) : 0;
  const minutesSaved = Math.round(seconds / 60);
  return {
    minutesSaved,
    milesSaved: round(miles, 1),
    gasSavedUsd: round(gallons * price, 2),
    alreadyFastest: minutesSaved < 1,
  };
}

/** "1 hr 5 min", "12 min", "under 1 min". */
export function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (minutes < 1) return 'under 1 min';
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return rest ? `${Math.floor(minutes / 60)} hr ${rest} min` : `${minutes / 60} hr`;
}

export function formatMiles(meters: number): string {
  return `${round(meters / METERS_PER_MILE, 1)} mi`;
}
