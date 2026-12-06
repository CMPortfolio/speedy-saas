import Link from 'next/link';

import { buttonClasses } from '@speedy/ui/button';
import { PageHeader } from '@speedy/ui/page-header';
import { Steps } from '@speedy/ui/steps';

import { tool } from '../../../tool.config';

/**
 * Landing page. Plain copy for the trade: the moment, what happens, and why this tool asks for a
 * sign-in up front (it stores the business number and the owner's cell).
 */
export default function LandingPage() {
  return (
    <div className="space-y-8 py-2">
      <PageHeader
        size="hero"
        eyebrow="For businesses that miss calls on the job"
        title={tool.headline}
        description={tool.lede}
        actions={
          <Link
            href="/sign-in?next=/setup"
            data-testid="start"
            className={buttonClasses({ size: 'lg', fullWidth: true })}
          >
            Start
          </Link>
        }
      />
      <p className="text-muted" data-testid="why-sign-in">
        You sign in first so your text is saved for next time. Every text goes from your own phone,
        so callers see your number and their replies come straight to you.
      </p>
      <section aria-labelledby="how" className="space-y-4">
        <h2 id="how" className="text-3xl text-ink">
          How it works
        </h2>
        <Steps
          items={[
            {
              body: 'You save your business name and the text callers get. About a minute.',
            },
            {
              body: 'You miss a call on a job. Copy the number from your Recents and paste it in.',
            },
            {
              body: 'Tap once and Messages opens with your text ready. Tap send. It goes from your number.',
            },
            {
              body: 'Their reply comes straight to your phone, so you can quote the job before they call the next guy.',
            },
          ]}
        />
        <p className="text-muted">Works on your phone, no app to install and no new number.</p>
      </section>
    </div>
  );
}
