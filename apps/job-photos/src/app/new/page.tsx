import type { Metadata } from 'next';

import { getOptionalUser } from '@speedy/auth/user';

import { NewJobFlow } from '@/components/new-job-flow';

export const metadata: Metadata = { title: 'New job', robots: { index: false } };

/**
 * The one moment: the tech is still in the driveway. Everything here works without sign-in; a
 * signed-in owner just never sees the email prompt.
 */
export default async function NewJobPage() {
  const user = await getOptionalUser();
  return (
    <div className="py-2">
      <NewJobFlow isSignedIn={user !== null} />
    </div>
  );
}
