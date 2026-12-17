import { describe, expect, it } from 'vitest';

import { foundAs, routeText } from '@/features/route/route-text';
import { FLAG_WAIT_MS, HEADLINES, toVariant } from '@/lib/value-prop';

describe('FLAG_WAIT_MS', () => {
  it('waits 1.5 s for the value-prop flag before settling on A', () => {
    expect(FLAG_WAIT_MS).toBe(1500);
  });
});

describe('toVariant', () => {
  it('maps the flag value to A, B or C, falling back to A', () => {
    expect(toVariant('B')).toBe('B');
    expect(toVariant('c')).toBe('C');
    expect(toVariant('control')).toBe('A');
    expect(toVariant(undefined)).toBe('A');
    expect(toVariant(true)).toBe('A');
    expect(toVariant('D')).toBe('A');
  });

  it('has the three headlines from the spec, each 5 words or fewer', () => {
    expect(HEADLINES).toEqual({
      A: 'Fewer miles. More jobs.',
      B: 'Cut your gas bill.',
      C: 'Fit one more job in.',
    });
    for (const h of Object.values(HEADLINES)) expect(h.split(/\s+/).length).toBeLessThanOrEqual(5);
  });
});

describe('routeText', () => {
  it('lists stops in order with leg times, totals and the Maps link', () => {
    const text = routeText({
      stops: [
        { label: '1200 5th Ave S, Naples' },
        { label: 'Estero job', leg: { seconds: 1500, meters: 20000 } },
        { label: 'Back to start', leg: { seconds: 1560, meters: 21000 } },
      ],
      totals: { seconds: 3060, meters: 41000 },
      estimated: true,
      mapsUrl: 'https://www.google.com/maps/dir/?api=1',
    });
    expect(text).toBe(
      [
        'Fastest route',
        'Start: 1200 5th Ave S, Naples',
        '1. Estero job (25 min, 12.4 mi)',
        '2. Back to start (26 min, 13 mi)',
        'Total: 51 min, 25.5 mi (estimated)',
        'Google Maps: https://www.google.com/maps/dir/?api=1',
      ].join('\n'),
    );
  });
});

describe('foundAs', () => {
  it('is null when the match reads the same as what was typed', () => {
    expect(foundAs('1200 5th Ave S, Naples', '1200 5th ave s naples')).toBeNull();
    expect(foundAs('  Naples shop ', 'Naples shop')).toBeNull();
  });

  it('ignores the abbreviations and ZIP Nominatim adds', () => {
    expect(
      foundAs('1500 5th Ave S, Naples, FL', '1500 5th Avenue South, Naples, FL 34102'),
    ).toBeNull();
    expect(
      foundAs(
        '27300 Riverview Center Blvd',
        '27300 Riverview Center Boulevard, Bonita Springs, FL 34134',
      ),
    ).toBeNull();
    expect(foundAs('1500 S 5th Ave, Naples', '1500 South 5th Avenue, Naples, FL 34102')).toBeNull();
  });

  it('shows the match when the house number differs', () => {
    expect(foundAs('1500 5th Ave S, Naples, FL', '1550 5th Avenue South, Naples, FL 34102')).toBe(
      '1550 5th Avenue South, Naples, FL 34102',
    );
  });

  it('shows the match when the street name or the typed town differs', () => {
    expect(
      foundAs('1500 5th Ave S, Naples', '1500 6th Avenue South, Naples, FL 34102'),
    ).not.toBeNull();
    expect(foundAs('1500 5th Ave S, Naples, FL', '1500 5th Avenue South, Tampa, FL 33606')).toBe(
      '1500 5th Avenue South, Tampa, FL 33606',
    );
    expect(foundAs('HQ', 'Naples shop')).toBe('Naples shop');
  });

  it('is the resolved address when it differs', () => {
    expect(foundAs('400 Santa Barbara Blvd N', 'Santa Barbara Boulevard North, Cape Coral')).toBe(
      'Santa Barbara Boulevard North, Cape Coral',
    );
  });
});
