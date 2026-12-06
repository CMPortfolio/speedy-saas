'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';

import { EmailPrompt } from '@speedy/ui/email-prompt';
import { markCoreActionDone } from '@speedy/ui/lead-prompt';

import { tool } from '../../../tool.config';
import { TextArea, TextField } from '../setup/fields';
import {
  DEVICE_LINE_KEY,
  MAX_BUSINESS_NAME,
  deviceTemplateSource,
  parseDeviceLine,
  type DeviceLine,
} from './device-line';
import { TextBackPanel } from './text-back-panel';

const CHANGED = 'missed-call:device-line-changed';
const SIGN_IN_HREF = '/sign-in?next=/setup';

/**
 * Text back a missed call with no account. The business name and text stay in this phone's
 * storage, the numbers too (the panel keeps them there), and nothing is sent to us. The email
 * prompt shows after the first text-back.
 */
export const DeviceTextBack = () => {
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  const line = parseDeviceLine(raw);
  // A blank text sends the suggestion, so the box shows the suggestion too.
  const template = deviceTemplateSource(line).template;

  return (
    <div className="space-y-6">
      <p
        className="rounded-brand bg-brand-soft px-4 py-3 text-sm text-ink"
        data-testid="device-only"
      >
        No account needed. Your name, your text and the numbers you text back are saved on this
        phone only.
      </p>
      <TextField
        id="businessName"
        label="Business name"
        value={line.businessName}
        onChange={(businessName) => saveLine({ ...line, businessName })}
        autoComplete="organization"
        maxLength={MAX_BUSINESS_NAME}
        error={undefined}
      />
      <TextArea
        id="template"
        label="Text callers get when you miss them"
        value={template}
        onChange={(text) => saveLine({ ...line, template: text })}
        error={undefined}
      />
      <TextBackPanel
        line={deviceTemplateSource(line)}
        onTextBack={() => markCoreActionDone(tool.slug)}
      />
      <EmailPrompt toolSlug={tool.slug} signInHref={SIGN_IN_HREF} />
      <p className="text-sm text-muted">
        Want your text on every phone?{' '}
        <Link href={SIGN_IN_HREF} className="font-medium text-primary underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </div>
  );
};

const readRaw = (): string | null => {
  try {
    return window.localStorage.getItem(DEVICE_LINE_KEY);
  } catch {
    return null;
  }
};

const saveLine = (line: DeviceLine): void => {
  try {
    window.localStorage.setItem(DEVICE_LINE_KEY, JSON.stringify(line));
    window.dispatchEvent(new Event(CHANGED));
  } catch {
    // Storage blocked or full: the suggested text still works, edits are just not kept.
  }
};

const subscribe = (onChange: () => void): (() => void) => {
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGED, onChange);
  };
};
