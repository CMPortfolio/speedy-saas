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
