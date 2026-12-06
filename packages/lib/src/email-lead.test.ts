import { describe, expect, it } from 'vitest';

import {
  EMAIL_LEAD_MESSAGES,
  HONEYPOT_FIELD,
  isHoneypotFilled,
  parseEmailLead,
} from './email-lead';

describe('parseEmailLead', () => {
  it('accepts a plain email and lowercases and trims it', () => {
    const input = { email: '  Maria@GulfCoastPlumbing.com ', source: 'after-first-use' };

    const parsed = parseEmailLead(input);

    expect(parsed).toEqual({
      ok: true,
      value: { email: 'maria@gulfcoastplumbing.com', source: 'after-first-use' },
    });
  });

  it('defaults the source when none is sent', () => {
    const parsed = parseEmailLead({ email: 'owner@resend.dev' });

    expect(parsed.ok && parsed.value.source).toBe('after-first-use');
  });

  it('rejects an empty email with a plain message', () => {
    const parsed = parseEmailLead({ email: '   ' });

    expect(parsed).toEqual({ ok: false, error: EMAIL_LEAD_MESSAGES.invalidEmail });
  });

  it('rejects something that is not an email', () => {
    const parsed = parseEmailLead({ email: 'maria at gulf coast' });

    expect(parsed.ok).toBe(false);
  });

  it('rejects an email longer than 254 characters', () => {
    const parsed = parseEmailLead({ email: `${'a'.repeat(250)}@b.co` });

    expect(parsed.ok).toBe(false);
  });

  it('rejects an unknown source', () => {
    const parsed = parseEmailLead({ email: 'owner@resend.dev', source: 'drop table' });

    expect(parsed.ok).toBe(false);
  });

  it('rejects a body that is not an object', () => {
    expect(parseEmailLead('owner@resend.dev').ok).toBe(false);
    expect(parseEmailLead(null).ok).toBe(false);
  });
});

describe('isHoneypotFilled', () => {
  it('is false when the hidden field is missing or empty', () => {
    expect(isHoneypotFilled({ email: 'owner@resend.dev' })).toBe(false);
    expect(isHoneypotFilled({ email: 'owner@resend.dev', [HONEYPOT_FIELD]: '' })).toBe(false);
  });

  it('is true when a bot filled the hidden field', () => {
    expect(isHoneypotFilled({ email: 'owner@resend.dev', [HONEYPOT_FIELD]: 'Acme' })).toBe(true);
  });

  it('is false for a body that is not an object', () => {
    expect(isHoneypotFilled('x')).toBe(false);
  });
});
