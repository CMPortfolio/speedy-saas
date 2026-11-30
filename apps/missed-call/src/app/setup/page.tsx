import type { Metadata } from 'next';

import { createServerSupabase } from '@speedy/auth/server';
import { requireUser } from '@speedy/auth/user';

import { getMyLine } from '@/features/setup/line-queries';
import { SetupForm } from '@/features/setup/setup-form';
import { TextBackPanel } from '@/features/text-back/text-back-panel';

export const metadata: Metadata = { title: 'Set up' };
export const dynamic = 'force-dynamic';

/**
 * Texts go from the owner's own phone (Chris, Nov 30), so there is no missed-call number to set
 * up: once the business name and text are saved, the text-back panel is the main screen.
 */
export default async function SetupPage() {
  await requireUser('/setup');
  const owner = await createServerSupabase();
  const line = await getMyLine(owner);
  return (
    <section className="space-y-8 py-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">
          {line ? 'Text back a missed call' : 'Set up missed call texts'}
        </h1>
        <p className="text-muted">
          {line
            ? 'Your text is saved. Use it every time you miss a call on a job.'
            : 'Tell us who you are and what to text. It takes about a minute.'}
        </p>
      </header>

      {line && (
        <TextBackPanel
          line={{
            template: line.template,
            afterHoursTemplate: line.afterHoursTemplate,
            quietHours: line.quietHours,
            timezone: line.timezone,
          }}
        />
      )}

      <SetupForm line={line} numberReady={false} />
    </section>
  );
}
