import { parseDelimited, type Row } from '@speedy/ui/csv';

/**
 * Turn pasted text or an uploaded CSV into stops. Pure: no React, no network.
 * Caps: 10 stops (extras are dropped and counted) and 200 characters per address (cut and
 * counted), so the page can say what happened.
 */
export const MAX_STOPS = 10;
export const MAX_ADDRESS_LENGTH = 200;

/** The downloadable template, `route-planner-template.csv`. */
export const TEMPLATE_CSV =
  'name,address,minutes\n' +
  '"Smith repair","1200 5th Ave S, Naples, FL 34102",45\n' +
  '"Lopez install","2000 Main St, Fort Myers, FL 33901",90\n';

export interface ParsedStop {
  /** From a name column, shown under the address. Never sent to the server or analytics. */
  name?: string;
  address: string;
  /** Time on site from a job length column, a whole number of minutes from 0 to 600. */
  minutes?: number;
}

export interface ParseResult {
  stops: ParsedStop[];
  /** Rows past the 10-stop cap that were left out. */
  dropped: number;
  /** Addresses cut to 200 characters. */
  truncated: number;
}

function collect(candidates: ParsedStop[], room: number): ParseResult {
  let truncated = 0;
  const usable = candidates.filter((c) => c.address !== '');
  const kept = usable.slice(0, Math.max(0, room)).map((c) => {
    if (c.address.length <= MAX_ADDRESS_LENGTH) return c;
    truncated += 1;
    return { ...c, address: c.address.slice(0, MAX_ADDRESS_LENGTH).trim() };
  });
  return { stops: kept, dropped: usable.length - kept.length, truncated };
}

/** One address per line. `room` is how many more stops fit on the page (default 10). */
export function parsePaste(text: string, room: number = MAX_STOPS): ParseResult {
  const lines = text.split(/\r?\n/).map((line) => ({ address: line.trim() }));
  return collect(lines, room);
}

const ADDRESS_HEADERS = ['address', 'street address', 'street'];

interface Columns {
  address: number;
  name: number;
  first: number;
  last: number;
  city: number;
  state: number;
  postal: number;
  minutes: number;
  width: number;
}

function findColumns(header: Row): Columns | null {
  const cells = header.map((c) => c.trim().toLowerCase());
  const address = cells.findIndex((c) => ADDRESS_HEADERS.includes(c));
  if (address === -1) return null;
  const at = (...names: string[]) => cells.findIndex((c) => names.includes(c));
  return {
    address,
    name: at('name', 'company name', 'customer', 'customer name'),
    first: at('first name'),
    last: at('last name'),
    city: at('city'),
    state: at('state/region', 'state'),
    postal: at('postal code', 'zip', 'zip code'),
    minutes: at('minutes', 'duration', 'job minutes', 'job length'),
    width: cells.length,
  };
}

const joinParts = (parts: (string | undefined)[]) =>
  parts
    .map((p) => (p ?? '').trim())
    .filter(Boolean)
    .join(', ');

function nameOf(row: Row, cols: Columns): string | undefined {
  const name =
    cols.name >= 0
      ? (row[cols.name] ?? '')
      : [row[cols.first], row[cols.last]].filter(Boolean).join(' ');
  return name.trim() || undefined;
}

function addressOf(row: Row, cols: Columns): string {
  if (cols.city >= 0 || cols.state >= 0 || cols.postal >= 0) {
    const statePostal = `${row[cols.state] ?? ''} ${row[cols.postal] ?? ''}`.trim();
    return joinParts([row[cols.address], row[cols.city], statePostal]);
  }
  return (row[cols.address] ?? '').trim();
}

/**
 * Unquoted commas inside the address spill it into extra cells. They can be joined back when
 * every column after the address holds a single cell that never contains a comma (minutes),
 * or when there is none: those values are taken from the end of the row and the cells in
 * between belong to the address. A name after the address could hold a comma, so that case
 * isn't guessed.
 */
function unspill(row: Row, cols: Columns): Row {
  const spill = row.length - cols.width;
  if (spill <= 0) return row;
  for (let i = cols.address + 1; i < cols.width; i += 1) {
    if (i !== cols.minutes) return row;
  }
  const address = joinParts(row.slice(cols.address, cols.address + 1 + spill));
  return [...row.slice(0, cols.address), address, ...row.slice(cols.address + 1 + spill)];
}

export const MAX_JOB_MINUTES = 600;

/** A whole number of minutes from 0 to 600, or undefined (not set). */
export function parseJobMinutes(raw: string | undefined): number | undefined {
  const text = (raw ?? '').trim();
  if (!/^\d+$/.test(text)) return undefined;
  const minutes = Number(text);
  return minutes <= MAX_JOB_MINUTES ? minutes : undefined;
}

function toStop(row: Row, cols: Columns): ParsedStop {
  const name = nameOf(row, cols);
  const stop: ParsedStop = { address: addressOf(row, cols) };
  if (name) stop.name = name;
  const minutes = cols.minutes >= 0 ? parseJobMinutes(row[cols.minutes]) : undefined;
  if (minutes !== undefined) stop.minutes = minutes;
  return stop;
}

/**
 * A CSV file: the template (`name,address`), a lone `address` / `street address` column,
 * HubSpot's export (`Street Address`, `City`, `State/Region`, `Postal Code`), or no header at
 * all (each line is one address).
 */
export function parseCsv(text: string, room: number = MAX_STOPS): ParseResult {
  const rows = parseDelimited(text);
  const [header] = rows;
  if (!header) return { stops: [], dropped: 0, truncated: 0 };
  const cols = findColumns(header);
  const stops = cols
    ? rows.slice(1).map((row) => toStop(unspill(row, cols), cols))
    : rows.map((row) => ({ address: joinParts(row) }));
  return collect(stops, room);
}
