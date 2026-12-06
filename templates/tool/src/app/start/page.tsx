import type { Metadata } from 'next';

import { getOptionalUser } from '@speedy/auth/user';

import { StartFlow } from '@/features/start/start-flow';

export const metadata: Metadata = { title: 'Start', robots: { index: false } };

/**
 * The core action, one tap from the landing page, with no account. Signed out, keep the owner's
 * working data on their phone (localStorage) and say so; never send customers' names or numbers
 * to the server without sign-in. Signed in, load and save on the server as usual. Screens that
 * cannot work signed out (history across phones) stay behind sign-in in src/proxy.ts.
 */
export default async function StartPage() {
  const user = await getOptionalUser();
  return (
    <section className="space-y-6 py-4">
      <h1 className="text-2xl font-semibold">
        START TITLE: the one moment, in the owner&apos;s words
      </h1>
      <StartFlow isSignedIn={user !== null} />
    </section>
  );
}
