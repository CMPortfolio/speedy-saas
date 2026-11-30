'use client';

import { useState } from 'react';

import { smsHref } from '@speedy/lib/sms-link';

import { buttonClasses, type ButtonVariant } from './button';
import { cn } from './cn';

export interface TextFromPhoneProps {
  /** The text, filled in for the owner to send. */
  body: string;
  /** Who it goes to. Leave empty to let the owner pick in Messages. */
  to?: string | null;
  /** The main button, e.g. "Text Maria". */
  label: string;
  /** Called when the owner opens Messages or copies the text, so the page can mark it done. */
  onUse?: () => void;
  variant?: ButtonVariant;
  fullWidth?: boolean;
  className?: string;
}

/**
 * Opens the phone's own Messages app with the text ready, so it goes from the owner's number.
 * On a computer, where Messages may not open, "Copy text" puts it on the clipboard instead.
 */
export function TextFromPhone({
  body,
  to,
  label,
  onUse,
  variant = 'primary',
  fullWidth = false,
  className,
}: TextFromPhoneProps) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(body);
      setCopied(true);
      onUse?.();
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className={cn('flex flex-wrap items-center gap-2', fullWidth && 'w-full', className)}>
      <a
        href={smsHref(body, to)}
        onClick={() => onUse?.()}
        className={cn(buttonClasses({ variant, fullWidth }), fullWidth && 'sm:w-auto sm:flex-1')}
        data-testid="text-from-phone"
      >
        {label}
      </a>
      <button
        type="button"
        onClick={copy}
        className={buttonClasses({ variant: 'ghost', size: 'sm' })}
        aria-live="polite"
      >
        {copied ? 'Copied' : 'Copy text'}
      </button>
    </div>
  );
}
