'use client';

import { useActionState } from 'react';

import { Button } from '@speedy/ui/button';
import { Input } from '@speedy/ui/input';

import { unlockShare, type UnlockState } from '@/features/jobs/server/unlock';

/** What the customer sees first: who sent the photos, and one box for the PIN from the text. */
export function PinGate({ slug, businessName }: { slug: string; businessName: string }) {
  const [state, action, pending] = useActionState<UnlockState, FormData>(
    unlockShare.bind(null, slug),
    { error: null },
  );
  return (
    <section className="mx-auto max-w-sm space-y-5 py-10" data-testid="pin-gate">
      <header className="space-y-2 text-center">
        <h1 className="text-2xl font-semibold">{businessName}</h1>
        <p className="text-muted">
          Type the 4-digit PIN from the text you got to see your before and after photos.
        </p>
      </header>
      <form action={action} className="space-y-4">
        <Input
          id="pin"
          name="pin"
          label="PIN"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={4}
          required
          error={state.error ?? undefined}
          className="text-center font-mono text-2xl tracking-[0.5em]"
        />
        <Button type="submit" size="lg" fullWidth loading={pending}>
          See the photos
        </Button>
      </form>
    </section>
  );
}
