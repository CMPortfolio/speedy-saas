import { describe, expect, it } from 'vitest';

import {
  MAX_ADDRESS_LENGTH,
  MAX_STOPS,
  parseCsv,
  parsePaste,
  TEMPLATE_CSV,
} from '@/features/route/parse-stops';

describe('parsePaste', () => {
  it('takes one address per line, trims, drops blank lines', () => {
    const out = parsePaste('  123 Main St, Naples, FL \n\n456 Oak Ave, Fort Myers, FL\n   \n');
    expect(out.stops).toEqual([
      { address: '123 Main St, Naples, FL' },
      { address: '456 Oak Ave, Fort Myers, FL' },
    ]);
    expect(out.dropped).toBe(0);
    expect(out.truncated).toBe(0);
  });

  it('keeps the first 10 and counts the rest as dropped', () => {
    const text = Array.from({ length: 13 }, (_, i) => `${i + 1} Main St`).join('\n');
    const out = parsePaste(text);
    expect(out.stops).toHaveLength(MAX_STOPS);
    expect(out.stops[9]!.address).toBe('10 Main St');
    expect(out.dropped).toBe(3);
  });

  it('cuts an address to 200 characters and counts it', () => {
    const out = parsePaste('x'.repeat(250));
    expect(out.stops[0]!.address).toHaveLength(MAX_ADDRESS_LENGTH);
    expect(out.truncated).toBe(1);
  });

  it('respects room left when stops are already on the page', () => {
    const out = parsePaste('a\nb\nc', 2);
    expect(out.stops.map((s) => s.address)).toEqual(['a', 'b']);
    expect(out.dropped).toBe(1);
  });
});

describe('parseCsv', () => {
  it('reads the downloadable template (name,address,minutes)', () => {
    const csv = `${TEMPLATE_CSV}"Gulf Pool Co","4100 Tamiami Trl N, Naples, FL 34103",45\n`;
    const out = parseCsv(csv);
    expect(out.stops.at(-1)).toEqual({
      name: 'Gulf Pool Co',
      address: '4100 Tamiami Trl N, Naples, FL 34103',
      minutes: 45,
    });
    expect(out.stops.every((s) => s.address.length > 0)).toBe(true);
  });

  it('the template itself parses to its example rows, with sample minutes', () => {
    expect(TEMPLATE_CSV.split('\n')[0]).toBe('name,address,minutes');
    const out = parseCsv(TEMPLATE_CSV);
    expect(out.stops.length).toBeGreaterThan(0);
    expect(out.stops[0]!.name).toBeTruthy();
    expect(out.stops.every((s) => typeof s.minutes === 'number')).toBe(true);
  });

  it('reads a job length column by any of its names, case-insensitive', () => {
    for (const header of ['minutes', 'Duration', 'Job Minutes', 'JOB LENGTH']) {
      const out = parseCsv(`address,${header}\n"1 Main St, Naples",90\n`);
      expect(out.stops).toEqual([{ address: '1 Main St, Naples', minutes: 90 }]);
    }
  });

  it('a job length that is not a whole number from 0 to 600 is not set', () => {
    const rows = ['0', '600', '601', '-5', '1.5', '45 min', '', 'abc', ' 30 '];
    const csv = ['address,minutes', ...rows.map((m, i) => `"${i} Main St",${m}`)].join('\n');
    expect(parseCsv(csv).stops.map((s) => s.minutes ?? null)).toEqual([
      0,
      600,
      null,
      null,
      null,
      null,
      null,
      null,
      30,
    ]);
  });

  it('joins unquoted commas back into the address for name,address files', () => {
    const out = parseCsv('name,address\nSmith,12 Pine Rd, Naples, FL 34102\n');
    expect(out.stops).toEqual([{ name: 'Smith', address: '12 Pine Rd, Naples, FL 34102' }]);
  });

  it('joins spilled commas back when only single-cell columns (minutes) follow the address', () => {
    const out = parseCsv('name,address,minutes\nSmith,1200 5th Ave S, Naples, FL 34102,45\n');
    expect(out.stops).toEqual([
      { name: 'Smith', address: '1200 5th Ave S, Naples, FL 34102', minutes: 45 },
    ]);
    const blank = parseCsv('name,address,minutes\nSmith,1200 5th Ave S, Naples,\n');
    expect(blank.stops).toEqual([{ name: 'Smith', address: '1200 5th Ave S, Naples' }]);
  });

  it('only joins spilled commas back when the address is the last column', () => {
    // Address first, name after: an unquoted comma can't be told apart, so it isn't guessed.
    const out = parseCsv('address,name\n12 Pine Rd, Naples,Smith\n');
    expect(out.stops).toEqual([{ name: 'Naples', address: '12 Pine Rd' }]);
  });

  it('accepts a single address column, any case, and "street address"', () => {
    expect(parseCsv('Address\n12 Pine Rd, Naples, FL\n').stops).toEqual([
      { address: '12 Pine Rd, Naples, FL' },
    ]);
    expect(parseCsv('Street Address\n"9 Elm St, Estero, FL"\n').stops).toEqual([
      { address: '9 Elm St, Estero, FL' },
    ]);
  });

  it('builds the address from HubSpot export columns', () => {
    const csv = [
      'First Name,Last Name,Street Address,City,State/Region,Postal Code,Email',
      'Ana,Ruiz,"27300 Riverview Center Blvd",Bonita Springs,FL,34134,ana@example.com',
      'Bo,Lee,1 Main St,Cape Coral,,,bo@example.com',
    ].join('\n');
    expect(parseCsv(csv).stops).toEqual([
      { name: 'Ana Ruiz', address: '27300 Riverview Center Blvd, Bonita Springs, FL 34134' },
      { name: 'Bo Lee', address: '1 Main St, Cape Coral' },
    ]);
  });

  it('with no header treats each line as one address', () => {
    expect(parseCsv('12 Pine Rd, Naples, FL\n9 Elm St, Estero, FL\n').stops).toEqual([
      { address: '12 Pine Rd, Naples, FL' },
      { address: '9 Elm St, Estero, FL' },
    ]);
  });

  it('skips rows with no address, caps at 10 and at 200 characters', () => {
    const rows = Array.from({ length: 12 }, (_, i) => `n${i},${i} Main St`);
    const out = parseCsv(['name,address', 'empty,', ...rows, `long,${'y'.repeat(300)}`].join('\n'));
    expect(out.stops).toHaveLength(10);
    expect(out.dropped).toBe(3);
    const long = parseCsv(`address\n${'y'.repeat(300)}`);
    expect(long.stops[0]!.address).toHaveLength(200);
    expect(long.truncated).toBe(1);
  });

  it('ignores a byte order mark and CRLF line ends', () => {
    expect(parseCsv('﻿address\r\n1 Main St\r\n').stops).toEqual([{ address: '1 Main St' }]);
  });
});
