'use client';

import { useState, useSyncExternalStore } from 'react';
import type { FormEvent } from 'react';

import { HONEYPOT_FIELD, parseEmailLead } from '@speedy/lib/email-lead';

import { Button, buttonClasses } from './button';
import { Input } from './input';
import { trackLeadCaptured } from './lead-events';
import {
  LEAD_PROMPT_CHANGED,
  parseLeadPromptState,
  readLeadPromptRaw,
  recordDismissal,
  recordSubmitted,
  shouldShowPrompt,
  updateLeadPromptState,
} from './lead-prompt';

export type EmailPromptProps = {
  toolSlug: string;
  /** Where "Save my work to an account" goes: the tool's sign-in with its own `next`. */
  signInHref: string;
  /** The tool's lead route. */
  endpoint?: string;
};

type Phase = 'form' | 'sending' | 'thanks';

const SOURCE = 'after-first-use';
const FALLBACK_ERROR = 'We could not save that. Check your signal and try again.';

/**
 * Asks for a marketing email after the owner has used the tool once. Never blocks the tool,
 * can be dismissed (remembered on this device, asks again at most once later) and never makes an
 * account: saving work to an account is a separate, optional sign-in. Render it for signed-out
 * owners only, next to the core action; call `markCoreActionDone` when that action finishes.
 */
export const EmailPrompt = ({
  toolSlug,
  signInHref,
  endpoint = '/api/leads',
}: EmailPromptProps) => {
  const raw = useSyncExternalStore(
    subscribe,
    () => readLeadPromptRaw(toolSlug),
    () => null,
  );
  const [phase, setPhase] = useState<Phase>('form');

  const isVisible = phase === 'thanks' || shouldShowPrompt(parseLeadPromptState(raw), new Date());

  const handleDismiss = () => {
    updateLeadPromptState(toolSlug, recordDismissal);
  };

  const handleSaved = () => {
    setPhase('thanks');
    updateLeadPromptState(toolSlug, recordSubmitted);
    trackLeadCaptured({ toolSlug, source: SOURCE });
  };

  if (!isVisible) return null;

  return (
    <aside
      aria-labelledby="email-prompt-title"
      className="space-y-3 rounded-brand border border-border bg-surface p-4"
      data-testid="email-prompt"
    >
      {phase === 'thanks' ? (
        <LeadThanks signInHref={signInHref} />
      ) : (
        <LeadForm
          endpoint={endpoint}
          isSending={phase === 'sending'}
          onSending={(isSending) => setPhase(isSending ? 'sending' : 'form')}
          onSaved={handleSaved}
          onDismiss={handleDismiss}
        />
      )}
    </aside>
  );
};

type LeadFormProps = {
  endpoint: string;
  isSending: boolean;
  onSending: (isSending: boolean) => void;
  onSaved: () => void;
  onDismiss: () => void;
};

const LeadForm = ({ endpoint, isSending, onSending, onSaved, onDismiss }: LeadFormProps) => {
  const [email, setEmail] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = parseEmailLead({ email, source: SOURCE });
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setError(null);
    onSending(true);
    const outcome = await sendLead(endpoint, { ...parsed.value, [HONEYPOT_FIELD]: honeypot });
    onSending(false);
    if (outcome.ok) {
      onSaved();
      return;
    }
    setError(outcome.message);
  };

  return (
    <form className="space-y-3" noValidate onSubmit={(event) => void handleSubmit(event)}>
      <div className="space-y-1">
        <h2 id="email-prompt-title" className="text-lg font-semibold text-ink">
          Want us to tell you when we build the next free tool?
        </h2>
        <p className="text-sm text-muted">Leave your email.</p>
      </div>
      <Input
        label="Your email"
        type="email"
        inputMode="email"
        autoComplete="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        error={error ?? undefined}
        hint="We only email you about new free tools from Naples AI. Every email has an unsubscribe link."
      />
      <div aria-hidden="true" className="sr-only">
        <label>
          Leave this empty
          <input
            name={HONEYPOT_FIELD}
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(event) => setHoneypot(event.target.value)}
          />
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={isSending}>
          Tell me
        </Button>
        <Button type="button" variant="ghost" onClick={onDismiss}>
          Not now
        </Button>
      </div>
    </form>
  );
};

const LeadThanks = ({ signInHref }: { signInHref: string }) => (
  <div className="space-y-3" data-testid="email-prompt-thanks" role="status">
    <h2 id="email-prompt-title" className="text-lg font-semibold text-ink">
      Thanks. We will email you when the next free tool is ready.
    </h2>
    <p className="text-sm text-muted">
      Want your work on every phone? That is a separate step: sign in with your email and we keep it
      under your account. Nothing is set up unless you do.
    </p>
    <a href={signInHref} className={buttonClasses({ variant: 'secondary' })}>
      Save my work to an account
    </a>
  </div>
);

type SendOutcome = { ok: true } | { ok: false; message: string };

const sendLead = async (endpoint: string, body: Record<string, string>): Promise<SendOutcome> => {
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (res.ok) return { ok: true };
    return { ok: false, message: await errorMessage(res) };
  } catch {
    return { ok: false, message: FALLBACK_ERROR };
  }
};

const errorMessage = async (res: Response): Promise<string> => {
  try {
    const payload: unknown = await res.json();
    const message: unknown =
      typeof payload === 'object' && payload !== null
        ? Reflect.get(Reflect.get(payload, 'error') ?? {}, 'message')
        : undefined;
    return typeof message === 'string' ? message : FALLBACK_ERROR;
  } catch {
    return FALLBACK_ERROR;
  }
};

const subscribe = (onChange: () => void): (() => void) => {
  window.addEventListener('storage', onChange);
  window.addEventListener(LEAD_PROMPT_CHANGED, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(LEAD_PROMPT_CHANGED, onChange);
  };
};
