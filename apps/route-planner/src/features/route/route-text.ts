import { formatDuration, formatMiles, type Totals } from './savings';

/** The "Copy route" text: plain lines that paste well into a text or a notes app. */
export interface RouteTextInput {
  /** First entry is the start; the rest carry the leg that arrives there. */
  stops: { label: string; leg?: Totals }[];
  totals: Totals;
  estimated: boolean;
  mapsUrl: string;
}

export function routeText(input: RouteTextInput): string {
  const [start, ...rest] = input.stops;
  const lines = ['Fastest route', `Start: ${start?.label ?? ''}`];
  rest.forEach((stop, i) => {
    const leg = stop.leg
      ? ` (${formatDuration(stop.leg.seconds)}, ${formatMiles(stop.leg.meters)})`
      : '';
    lines.push(`${i + 1}. ${stop.label}${leg}`);
  });
  const estimated = input.estimated ? ' (estimated)' : '';
  lines.push(
    `Total: ${formatDuration(input.totals.seconds)}, ${formatMiles(input.totals.meters)}${estimated}`,
  );
  lines.push(`Google Maps: ${input.mapsUrl}`);
  return lines.join('\n');
}

const DIRECTIONS: Record<string, string> = {
  n: 'north',
  s: 'south',
  e: 'east',
  w: 'west',
  ne: 'northeast',
  nw: 'northwest',
  se: 'southeast',
  sw: 'southwest',
};

interface AddressKey {
  house: string;
  street: string;
}

/** House number and the first word of the street name, lowercased, directions spelled out. */
function addressKey(text: string): AddressKey {
  const street = (text.split(',')[0] ?? '').toLowerCase().trim();
  const match = /^(\d+[a-z]?)?\s*(.*)$/.exec(street);
  const firstWord = (match?.[2] ?? '').split(/[^a-z0-9]+/).find(Boolean) ?? '';
  return { house: match?.[1] ?? '', street: DIRECTIONS[firstWord] ?? firstWord };
}

/** The town the owner typed: the second comma part, unless it is only a state or a ZIP. */
function typedTown(typed: string): string | null {
  const part = typed.split(',')[1]?.trim().toLowerCase() ?? '';
  if (!/[a-z]/.test(part) || /^[a-z]{2}(\s+\d{5}(-\d{4})?)?$/.test(part)) return null;
  return part;
}

/**
 * What to show as "Found as: …", or null when the match is the place that was typed.
 * Nominatim spells out abbreviations and adds the ZIP, so only the house number, the first
 * word of the street name and the typed town are compared.
 */
export function foundAs(typed: string, resolved: string): string | null {
  const a = addressKey(typed);
  const b = addressKey(resolved);
  const town = typedTown(typed);
  const sameTown = !town || resolved.toLowerCase().includes(town);
  return a.house === b.house && a.street === b.street && sameTown ? null : resolved;
}
