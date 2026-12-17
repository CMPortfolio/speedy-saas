import {
  MAX_ADDRESS_LENGTH,
  MAX_STOPS,
  type ParsedStop,
  type ParseResult,
} from '@/features/route/parse-stops';

/** One stop row on the page. `name` comes from a CSV and stays in the browser. */
export interface StopRow {
  id: string;
  address: string;
  name?: string;
  /** Time on site in minutes, or null when not set (counts as 0). */
  minutes: number | null;
  notFound?: boolean;
}

let counter = 0;

export function newRow(address = '', name?: string, minutes?: number): StopRow {
  counter += 1;
  const row: StopRow = {
    id: `stop-${counter}`,
    address,
    minutes: minutes !== undefined && minutes > 0 ? minutes : null,
  };
  if (name) row.name = name;
  return row;
}

export const filledRows = (rows: readonly StopRow[]) => rows.filter((r) => r.address.trim() !== '');

export const roomLeft = (rows: readonly StopRow[]) => MAX_STOPS - filledRows(rows).length;

/** Imported stops go after the ones already typed; blank rows are replaced. */
export function mergeImported(rows: readonly StopRow[], stops: readonly ParsedStop[]): StopRow[] {
  const kept = filledRows(rows);
  const added = stops.map((s) => newRow(s.address, s.name, s.minutes));
  return [...kept, ...added].slice(0, MAX_STOPS);
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export function importNotice(result: ParseResult): string | null {
  const parts: string[] = [];
  if (result.dropped > 0) {
    parts.push(
      `Route Planner takes up to ${MAX_STOPS} stops, so ${result.dropped} ${plural(result.dropped, 'was', 'were')} left out.`,
    );
  }
  if (result.truncated > 0) {
    parts.push(
      `${result.truncated} ${plural(result.truncated, 'address was', 'addresses were')} cut to ${MAX_ADDRESS_LENGTH} characters.`,
    );
  }
  return parts.length ? parts.join(' ') : null;
}
