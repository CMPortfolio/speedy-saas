import Link from 'next/link';

import { buttonClasses } from '@speedy/ui/button';
import { PageHeader } from '@speedy/ui/page-header';
import { Steps } from '@speedy/ui/steps';

import { tool } from '../../tool.config';

const TRADES = [
  'Lawn care',
  'Pool service',
  'Landscaping',
  'Pressure washing',
  'Painting',
  'Pest control',
];

const STEPS = [
  {
    title: 'Add your customers once',
    body: 'Type them in, paste a list, or bring a spreadsheet. Each one has a name, a cell and their usual day.',
  },
  {
    title: 'Pick the day that is off',
    body: "Tap Rain day, pick the day the weather killed and the day you're moving to. Everyone whose usual day matches is already on the list.",
  },
  {
    title: 'Text them from your phone',
    body: 'Tap each name and Messages opens with their own text ready, like "Hi Maria, the weather is wiping out our day, so we\'re moving your service to Wednesday." Tap send. No group thread.',
  },
];

/**
 * Landing page. The moment, what happens, and the one button: straight into a rain day with no
 * account. Signed out, the customer list stays on the owner's phone; signing in keeps it on our
 * servers, which is why saved customers sit behind sign-in.
 */
export default function LandingPage() {
  return (
    <div className="space-y-10 py-2">
      <section className="space-y-6">
        <PageHeader
          size="hero"
          eyebrow="For lawn, pool and outdoor crews"
          title={tool.headline}
          description={tool.lede}
          actions={
            <Link
              href="/rain-day"
              data-testid="start"
              className={buttonClasses({ size: 'lg', fullWidth: true })}
            >
              Start, no account needed
            </Link>
          }
        />
        <p className="text-sm text-muted" data-testid="no-account">
          Works on your phone, no app to install, no account needed. Your customer list stays on
          your phone until you choose to sign in.
        </p>
        <Link
          href="/customers"
          data-testid="saved-customers"
          className="inline-flex min-h-tap items-center text-sm font-medium text-primary underline underline-offset-4 hover:text-primary-hover"
        >
          Already signed in? Your saved customers
        </Link>
      </section>

      <section aria-labelledby="who" className="space-y-3">
        <h2 id="who" className="text-3xl text-ink">
          When a storm hits the route
        </h2>
        <p className="text-muted">
          A storm parks over the route at 2 PM. You have fourteen customers on the books and no time
          to write fourteen texts. Rain Day writes each one for you, so it is one tap per customer.
        </p>
        <ul aria-label="Trades" className="flex flex-wrap gap-2">
          {TRADES.map((trade) => (
            <li
              key={trade}
              className="rounded-brand border border-line bg-surface px-3 py-1 text-sm text-ink"
            >
              {trade}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="how" className="space-y-4">
        <h2 id="how" className="text-3xl text-ink">
          How it works
        </h2>
        <Steps items={STEPS.map((step) => ({ title: step.title, body: step.body }))} />
      </section>

      <section aria-labelledby="after" className="space-y-3">
        <h2 id="after" className="text-3xl text-ink">
          After you send
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-muted">
          <li>Every text comes from your own number, so customers know it is you.</li>
          <li>Replies come straight to your phone, like any other text.</li>
          <li>You see who you have texted and who is left.</li>
          <li>Works with US cell numbers.</li>
        </ul>
      </section>
    </div>
  );
}
