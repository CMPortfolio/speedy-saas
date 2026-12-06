'use client';

import { useState } from 'react';

import { Button } from '@speedy/ui/button';
import { EmailPrompt } from '@speedy/ui/email-prompt';
import { markCoreActionDone } from '@speedy/ui/lead-prompt';

import { tool } from '../../../tool.config';

export type StartFlowProps = {
  isSignedIn: boolean;
};

/**
 * Placeholder for the tool's core action. Replace the button with the real flow and keep the
 * pattern: call markCoreActionDone(tool.slug) when the owner has finished the action once, and
 * render <EmailPrompt /> for signed-out owners only, next to the action.
 */
export const StartFlow = ({ isSignedIn }: StartFlowProps) => {
  const [isDone, setIsDone] = useState(false);

  const handleFinish = () => {
    setIsDone(true);
    markCoreActionDone(tool.slug);
  };

  return (
    <div className="space-y-6">
      {isSignedIn ? null : (
        <p
          className="rounded-brand bg-brand-soft px-4 py-3 text-sm text-ink"
          data-testid="device-only"
        >
          No account needed. What you put in here is saved on this phone only.
        </p>
      )}
      <Button type="button" size="lg" fullWidth onClick={handleFinish} data-testid="core-action">
        CORE ACTION: replace with the tool&apos;s one moment
      </Button>
      {isDone ? (
        <p role="status" className="text-base font-medium text-ink">
          Done.
        </p>
      ) : null}
      {isSignedIn ? null : <EmailPrompt toolSlug={tool.slug} signInHref="/sign-in?next=/start" />}
    </div>
  );
};
