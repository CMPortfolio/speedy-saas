/**
 * The "Open in Google Maps" link (Maps URLs, api=1). Google takes at most 9 waypoints, which
 * fits the start plus 10 stops. Only a round trip from a typed start through 10 stops needs a
 * 10th: then the link ends at the last stop and `endsEarly` tells the page to say so.
 */
export const MAX_WAYPOINTS = 9;

export interface MapsLink {
  url: string;
  /** True when the return leg to the start was left out to fit Google's waypoint limit. */
  endsEarly: boolean;
}

/** `points` are resolved addresses in driving order, start first (and last, for a round trip). */
export function buildMapsUrl(points: readonly string[]): MapsLink {
  const [first] = points;
  if (first === undefined) throw new Error('a Maps link needs at least one point');
  if (points.length === 1) {
    const only = `destination=${encodeURIComponent(first)}`;
    return {
      url: `https://www.google.com/maps/dir/?api=1&${only}&travelmode=driving`,
      endsEarly: false,
    };
  }
  let route = [...points];
  let endsEarly = false;
  if (route.length - 2 > MAX_WAYPOINTS) {
    route = route.slice(0, MAX_WAYPOINTS + 2);
    endsEarly = true;
  }
  const origin = first;
  const destination = route.at(-1) ?? first;
  const waypoints = route.slice(1, -1);
  const params = [
    'api=1',
    `origin=${encodeURIComponent(origin)}`,
    `destination=${encodeURIComponent(destination)}`,
    ...(waypoints.length ? [`waypoints=${encodeURIComponent(waypoints.join('|'))}`] : []),
    'travelmode=driving',
  ];
  return { url: `https://www.google.com/maps/dir/?${params.join('&')}`, endsEarly };
}

/** Google Maps in a phone browser (no app) keeps only 3 waypoints. */
export const PHONE_BROWSER_WAYPOINTS = 3;

/**
 * The route as consecutive Maps links of at most `maxWaypoints` waypoints each. Each part ends
 * where the next one starts, so together they drive every point once, in order.
 */
export function buildMapsUrls(
  points: readonly string[],
  maxWaypoints: number = PHONE_BROWSER_WAYPOINTS,
): string[] {
  if (points.length <= maxWaypoints + 2) return [buildMapsUrl(points).url];
  const step = maxWaypoints + 1;
  const parts: string[] = [];
  for (let from = 0; from < points.length - 1; from += step) {
    parts.push(buildMapsUrl(points.slice(from, from + step + 1)).url);
  }
  return parts;
}
