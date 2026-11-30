import { describe, expect, it } from 'vitest';

import { smsHref } from './sms-link';

describe('smsHref', () => {
  it('fills in the number and the encoded body', () => {
    expect(smsHref('Hi Maria, see you Thursday & thanks!', '+12395550123')).toBe(
      'sms:+12395550123?&body=Hi%20Maria%2C%20see%20you%20Thursday%20%26%20thanks!',
    );
  });

  it('strips formatting from the number', () => {
    expect(smsHref('Hi', '(239) 555-0123')).toBe('sms:2395550123?&body=Hi');
  });

  it('leaves the recipient empty when there is none', () => {
    expect(smsHref('Your photos: https://x.example/j/abc')).toBe(
      'sms:?&body=Your%20photos%3A%20https%3A%2F%2Fx.example%2Fj%2Fabc',
    );
  });
});
