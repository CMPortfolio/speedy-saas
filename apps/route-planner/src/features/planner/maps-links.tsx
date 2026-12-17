'use client';

import { buttonClasses } from '@speedy/ui/button';

import type { Capture } from '@/components/analytics';
import { buildMapsUrl, buildMapsUrls, PHONE_BROWSER_WAYPOINTS } from '@/features/route/maps-url';

const LINK =
  'inline-flex min-h-tap items-center font-medium text-primary underline underline-offset-4';

interface MapsLinksProps {
  /** Resolved addresses in driving order, start first. */
  points: string[];
  stopCount: number;
  capture: Capture;
}

/**
 * Open in Google Maps. The app takes 9 waypoints; a phone browser without the app keeps only
 * 3, so longer routes also get the same route in parts. `part: 0` is the whole route.
 */
export function MapsLinks({ points, stopCount, capture }: MapsLinksProps) {
  const full = buildMapsUrl(points);
  const parts = points.length - 2 > PHONE_BROWSER_WAYPOINTS ? buildMapsUrls(points) : [];

  return (
    <div className="space-y-2">
      <a
        href={full.url}
        target="_blank"
        rel="noopener noreferrer"
        data-testid="open-maps"
        onClick={() => capture('maps_opened', { count: stopCount, part: 0 })}
        className={buttonClasses({ size: 'lg', fullWidth: true })}
      >
        Open in Google Maps
      </a>
      <p className="text-sm text-muted">Works best in the Google Maps app.</p>
      {full.endsEarly && (
        <p className="text-sm text-muted">
          Google Maps takes 9 stops in between, so the link ends at your last stop. Head back to the
          start from there.
        </p>
      )}
      {parts.length > 1 && (
        <div className="text-sm text-ink-2" data-testid="maps-parts">
          <p>No Google Maps app? Open it in parts:</p>
          <ul className="flex flex-wrap gap-x-4">
            {parts.map((url, i) => (
              <li key={url}>
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={LINK}
                  onClick={() => capture('maps_opened', { count: stopCount, part: i + 1 })}
                >
                  Part {i + 1}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
