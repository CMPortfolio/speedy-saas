import Link from 'next/link';

import { PageHeader } from '@speedy/ui/page-header';

import { Headline } from '@/components/headline';
import { Planner } from '@/features/planner/planner';

import { tool } from '../../tool.config';

/**
 * Landing page. The headline (A/B/C test), one subline, and the tool right under it so it's
 * above the fold on a phone. No sign-in, nothing stored.
 */
export default function LandingPage() {
  return (
    <div className="space-y-8 py-2">
      <PageHeader size="hero" title={<Headline />} description={tool.lede} />
      <Planner />
      <section aria-labelledby="how" className="space-y-4 text-ink-2">
        <h2 id="how" className="text-2xl text-ink">
          How it works
        </h2>
        <ol className="list-decimal space-y-2 pl-5">
          <li>We measure the drive between every pair of your stops, on real roads.</li>
          <li>
            We check every possible order and keep the one with the least driving. With 10 stops
            that’s millions of orders, and it takes under a second. No guessing.
          </li>
          <li>
            We hand that order to Google Maps, which gives you turn-by-turn directions and live
            traffic.
          </li>
        </ol>
        <p>
          Google Maps on its own keeps your stops in the order you type them. Route Planner picks
          the order for you.
        </p>
        <p>
          Add how long each job takes and you’ll see when you’ll get to each stop and when your day
          is done. Job times don’t change the order, because the driving is the same either way.
        </p>
        <p className="text-sm text-muted">
          No account, nothing saved. Up to 10 stops.{' '}
          <Link
            href="/privacy"
            className="inline-flex min-h-tap items-center font-medium text-primary underline underline-offset-4"
          >
            Privacy
          </Link>
        </p>
      </section>
    </div>
  );
}
