import { describe, expect, it } from 'vitest';

import {
  deviceTemplateSource,
  EMPTY_DEVICE_LINE,
  parseDeviceLine,
} from '@/features/text-back/device-line';

describe('parseDeviceLine', () => {
  it('reads a saved business name and text', () => {
    const raw = JSON.stringify({ businessName: 'Gulf Coast Plumbing', template: 'Hi there' });

    expect(parseDeviceLine(raw)).toEqual({
      businessName: 'Gulf Coast Plumbing',
      template: 'Hi there',
    });
  });

  it('shortens a business name that is too long instead of forgetting the text', () => {
    const raw = JSON.stringify({ businessName: 'B'.repeat(200), template: 'Hi there' });

    const line = parseDeviceLine(raw);

    expect(line.businessName).toHaveLength(120);
    expect(line.template).toBe('Hi there');
  });

  it('starts empty for nothing saved, junk or the wrong shape', () => {
    expect(parseDeviceLine(null)).toEqual(EMPTY_DEVICE_LINE);
    expect(parseDeviceLine('{oops')).toEqual(EMPTY_DEVICE_LINE);
    expect(parseDeviceLine('{"businessName":42}')).toEqual(EMPTY_DEVICE_LINE);
  });
});

describe('deviceTemplateSource', () => {
  it('uses the suggested text with the business name until the owner writes their own', () => {
    const source = deviceTemplateSource({ businessName: 'Gulf Coast Plumbing', template: null });

    expect(source.template).toContain('Hi, this is Gulf Coast Plumbing.');
    expect(source.afterHoursTemplate).toBeNull();
    expect(source.quietHours).toBeNull();
  });

  it('uses the owner text once they have written one', () => {
    const source = deviceTemplateSource({ businessName: 'X', template: 'Sorry we missed you.' });

    expect(source.template).toBe('Sorry we missed you.');
  });

  it('falls back to the suggestion when the owner clears the text', () => {
    const source = deviceTemplateSource({ businessName: 'X', template: '   ' });

    expect(source.template).toContain('Hi, this is X.');
  });
});
