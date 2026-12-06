'use client';

import Link from 'next/link';
import { useState } from 'react';

import { smsHref } from '@speedy/lib/sms-link';
import { Button, buttonClasses } from '@speedy/ui/button';
import { EmailPrompt } from '@speedy/ui/email-prompt';
import { markCoreActionDone } from '@speedy/ui/lead-prompt';

import { tool } from '../../tool.config';

export interface SendStepProps {
  shareUrl: string;
  /** The PIN the customer types to open the link. Sent in the same text. */
  sharePin: string;
  businessName: string;
  before: number;
  after: number;
  onAnother: () => void;
  /** Signed out: ask for a marketing email once the link has gone to the customer. */
  showEmailPrompt: boolean;
}

type CopyState = 'idle' | 'copied' | 'failed';

function canShare(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** The text that goes with the link, from the owner's own phone. */
export function linkMessage(businessName: string, shareUrl: string, sharePin: string): string {
  const who = businessName.trim();
  const lead = who
    ? `Hi, it's ${who}. Here are the before and after photos of your job: ${shareUrl}`
    : `Here are the before and after photos of your job: ${shareUrl}`;
  return `${lead} PIN: ${sharePin}`;
}

/**
 * The last step: hand the link to the customer. "Text the link" opens the phone's own Messages
 * app with the link filled in, so it comes from the owner's number. The share sheet (when the
 * browser has one) and Copy link stay as other ways to send it.
 */
export function SendStep({
  shareUrl,
  sharePin,
  businessName,
  before,
  after,
  onAnother,
  showEmailPrompt,
}: SendStepProps) {
  const [copy, setCopy] = useState<CopyState>('idle');
  const [shareSupported] = useState(canShare);

  const share = async () => {
    const text = businessName
      ? `${businessName}: before and after photos of your job`
      : 'Before and after photos of your job';
    try {
      await navigator.share({ title: text, text: `${text}. PIN: ${sharePin}`, url: shareUrl });
      markCoreActionDone(tool.slug);
    } catch (e) {
      // The owner closed the sheet: nothing to do. Anything else: fall back to copying.
      if ((e as { name?: string }).name !== 'AbortError') await handleCopy();
    }
  };

  const handleCopy = async () => {
    const isCopied = await copyText(`${shareUrl} PIN: ${sharePin}`);
    setCopy(isCopied ? 'copied' : 'failed');
    if (isCopied) markCoreActionDone(tool.slug);
  };

  return (
    <div className="space-y-5">
      <p className="text-muted">
        {before} before and {after} after photos are ready. The customer opens one link and sees
        them side by side.
      </p>
      <label className="block space-y-1">
        <span className="text-sm font-medium">The link</span>
        <input
          readOnly
          value={shareUrl}
          onFocus={(e) => e.currentTarget.select()}
          data-testid="share-url"
          className="min-h-tap w-full rounded-brand border border-border bg-surface px-3 text-base text-ink"
        />
      </label>
      <p className="text-base text-ink" data-testid="share-pin">
        PIN: <strong className="font-mono text-lg tracking-widest">{sharePin}</strong>
        <span className="block text-sm text-muted">
          The customer types it to see the photos. It goes in the same text as the link.
        </span>
      </p>
      <a
        href={smsHref(linkMessage(businessName, shareUrl, sharePin))}
        onClick={() => markCoreActionDone(tool.slug)}
        className={buttonClasses({ size: 'lg', fullWidth: true })}
        data-testid="text-link"
      >
        Text the link to the customer
      </a>
      <p className="text-sm text-muted">
        Opens Messages on your phone with the link ready. Pick the customer and tap send.
      </p>
      {showEmailPrompt ? (
        <EmailPrompt toolSlug={tool.slug} signInHref="/sign-in?next=/jobs" />
      ) : null}
      {shareSupported ? (
        <Button
          type="button"
          size="lg"
          fullWidth
          variant="secondary"
          onClick={() => void share()}
          data-testid="send"
        >
          Other ways to send
        </Button>
      ) : null}
      <Button
        type="button"
        size="lg"
        fullWidth
        variant="secondary"
        onClick={() => void handleCopy()}
        data-testid="copy-link"
        aria-live="polite"
      >
        {copy === 'copied' ? 'Copied' : 'Copy link and PIN'}
      </Button>
      {copy === 'failed' ? (
        <p role="alert" className="text-sm text-danger">
          Could not copy. Tap the link above, then copy it.
        </p>
      ) : null}
      <a
        href={shareUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="flex min-h-tap items-center justify-center text-base font-medium text-primary underline-offset-4 hover:underline"
      >
        See what the customer sees
      </a>
      <div className="space-y-2 rounded-brand border border-border bg-surface px-4 py-3">
        <p className="text-sm text-muted">
          Want this job and the next ones kept? Sign in once and they stay under your account
          instead of disappearing after 30 days.
        </p>
        <Link
          href="/sign-in?next=/jobs"
          data-testid="save-my-jobs"
          className="flex min-h-tap items-center justify-center rounded-brand border border-primary px-4 text-base font-medium text-primary hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Save my jobs
        </Link>
      </div>
      <Button type="button" variant="ghost" size="lg" fullWidth onClick={onAnother}>
        Start another job
      </Button>
    </div>
  );
}
