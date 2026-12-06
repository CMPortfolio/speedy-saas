import Link from 'next/link';

import { buttonClasses } from '@speedy/ui/button';
import { PageHeader } from '@speedy/ui/page-header';
import { Steps } from '@speedy/ui/steps';

import { tool } from '../../tool.config';

/** Landing page: the moment, what happens, and one button straight into the check. */
export default function LandingPage() {
  return (
    <div className="space-y-8 py-2">
      <PageHeader
        size="hero"
        eyebrow="For owners about to give a price"
        title={tool.headline}
        description={tool.lede}
        actions={
          <Link
            href="/check"
            data-testid="start"
            className={buttonClasses({ size: 'lg', fullWidth: true })}
          >
            Check a price
          </Link>
        }
      />
      <Steps
        items={[
          { body: 'Put in what the business costs you a month. About a minute, once.' },
          { body: 'Put in the job: hours, crew, drive, materials and the price you had in mind.' },
          {
            body: 'See the lowest price before you lose money, and what your price pays per man-hour.',
          },
        ]}
      />
      <p className="text-sm text-muted">
        No account. Your numbers stay on your phone. Estimate only, based on the numbers you enter.
      </p>
    </div>
  );
}
