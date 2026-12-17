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
      <section aria-labelledby="how" className="space-y-3 text-ink-2">
        <h2 id="how" className="text-2xl text-ink">
          How it works
        </h2>
        <p>
          Google Maps keeps your stops in the order you type them. Route Planner checks every order
          and gives you the one with the least driving, then hands it to Google Maps.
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
