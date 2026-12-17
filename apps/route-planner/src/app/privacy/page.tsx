import type { Metadata } from 'next';
import Link from 'next/link';

import { PageHeader } from '@speedy/ui/page-header';

import { OsmCredit } from '@/components/osm-credit';

export const metadata: Metadata = {
  title: 'Privacy',
  description: 'What Route Planner does with the addresses you enter.',
};

export default function PrivacyPage() {
  return (
    <article className="space-y-6 py-2 text-ink-2">
      <PageHeader title="Privacy" description="Short version: we don’t keep your addresses." />
      <section className="space-y-2">
        <h2 className="text-2xl text-ink">Your addresses</h2>
        <p>
          To plan a route, the addresses you enter are sent to OpenStreetMap (Nominatim) to find
          them on the map, and to OSRM to measure the drive between them. That’s all they are used
          for.
        </p>
        <OsmCredit />
        <p>
          Nothing is stored. There’s no account and no database. Names from a spreadsheet never
          leave your phone. Addresses are not written to our logs.
        </p>
        <p>
          Your phone remembers your “Leaving at” time so it’s ready next time. That stays on your
          phone. Job lengths are only used on your phone to work out your schedule.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-2xl text-ink">Usage analytics</h2>
        <p>
          We use PostHog to count how the tool is used, for example how many stops a route had and
          how many minutes it saved, and which trade you picked if you answered. These counts never
          include addresses or names. Session recording and automatic click tracking are off.
        </p>
        <p>
          Our usage analytics (PostHog) keeps an anonymous visitor ID on your phone so we can count
          return visits. It never includes your addresses.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-2xl text-ink">Google Maps</h2>
        <p>
          When you tap Open in Google Maps, the route opens in Google Maps, and Google’s own privacy
          policy applies there.
        </p>
      </section>
      <p>
        <Link
          href="/"
          className="inline-flex min-h-tap items-center font-medium text-primary underline underline-offset-4"
        >
          Back to Route Planner
        </Link>
      </p>
    </article>
  );
}
