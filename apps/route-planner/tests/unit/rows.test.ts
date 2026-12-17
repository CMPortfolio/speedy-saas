import { describe, expect, it } from 'vitest';

import { filledRows, importNotice, mergeImported, newRow, roomLeft } from '@/features/planner/rows';

describe('rows', () => {
  it('fills empty rows first, then appends, never past 10', () => {
    const rows = [newRow('a'), newRow(''), newRow('')];
    const merged = mergeImported(rows, [{ address: 'b', name: 'Bo' }, { address: 'c' }]);
    expect(merged.map((r) => r.address)).toEqual(['a', 'b', 'c']);
    expect(merged[1]!.name).toBe('Bo');
    const many = Array.from({ length: 12 }, (_, i) => ({ address: `s${i}` }));
    expect(mergeImported([newRow('a')], many)).toHaveLength(10);
  });

  it('carries job minutes from an import; pasted and 0-minute rows are not set', () => {
    const merged = mergeImported(
      [],
      [{ address: 'a', minutes: 45 }, { address: 'b' }, { address: 'c', minutes: 0 }],
    );
    expect(merged.map((r) => r.minutes)).toEqual([45, null, null]);
    expect(newRow('x').minutes).toBeNull();
  });

  it('counts room and filled rows ignoring blanks', () => {
    const rows = [newRow('a'), newRow(' '), newRow('b')];
    expect(roomLeft(rows)).toBe(8);
    expect(filledRows(rows).map((r) => r.address)).toEqual(['a', 'b']);
  });

  it('gives unique ids', () => {
    expect(newRow().id).not.toBe(newRow().id);
  });

  it('says what was dropped or cut', () => {
    expect(importNotice({ stops: [], dropped: 0, truncated: 0 })).toBeNull();
    expect(importNotice({ stops: [], dropped: 3, truncated: 0 })).toBe(
      'Route Planner takes up to 10 stops, so 3 were left out.',
    );
    expect(importNotice({ stops: [], dropped: 1, truncated: 2 })).toBe(
      'Route Planner takes up to 10 stops, so 1 was left out. 2 addresses were cut to 200 characters.',
    );
  });
});
