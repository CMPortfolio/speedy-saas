import { describe, expect, it } from 'vitest';

import {
  addDeviceCustomers,
  customersForDay,
  forgetDeviceCustomers,
  parseDeviceCustomers,
  removeDeviceCustomer,
  toImportLines,
  type DeviceCustomer,
} from '@/features/rain-day/device-customers';

const MARIA: DeviceCustomer = { id: 'a', name: 'Maria Lopez', phone: '+12395551100', day: 2 };
const PAT: DeviceCustomer = { id: 'b', name: 'Pat Ruiz', phone: '+12395551101', day: 3 };

describe('parseDeviceCustomers', () => {
  it('reads a saved list', () => {
    expect(parseDeviceCustomers(JSON.stringify([MARIA, PAT]))).toEqual([MARIA, PAT]);
  });

  it('keeps the good entries when one saved entry is broken', () => {
    const raw = JSON.stringify([MARIA, { name: 'x', phone: '1', day: 9 }, PAT]);

    expect(parseDeviceCustomers(raw)).toEqual([MARIA, PAT]);
  });

  it('shortens a name that is too long instead of losing the customer', () => {
    const raw = JSON.stringify([{ ...MARIA, name: 'M'.repeat(200) }]);

    expect(parseDeviceCustomers(raw)[0]?.name).toHaveLength(120);
  });

  it('starts empty for nothing saved, junk or the wrong shape', () => {
    expect(parseDeviceCustomers(null)).toEqual([]);
    expect(parseDeviceCustomers('[oops')).toEqual([]);
    expect(parseDeviceCustomers('[{"name":"x","phone":"1","day":9}]')).toEqual([]);
  });
});

describe('addDeviceCustomers', () => {
  it('adds new customers with an id', () => {
    const added = addDeviceCustomers(
      [MARIA],
      [{ name: 'Sam Ortiz', phone: '+12395551102', day: 2 }],
    );

    expect(added).toHaveLength(2);
    expect(added[1]).toMatchObject({ name: 'Sam Ortiz', phone: '+12395551102', day: 2 });
    expect(added[1]?.id).toEqual(expect.any(String));
  });

  it('keeps one entry per phone number, the newest wins', () => {
    const added = addDeviceCustomers([MARIA], [{ name: 'Maria L.', phone: MARIA.phone, day: 4 }]);

    expect(added).toHaveLength(1);
    expect(added[0]).toMatchObject({ name: 'Maria L.', day: 4 });
  });
});

describe('removeDeviceCustomer', () => {
  it('takes one customer off the list', () => {
    expect(removeDeviceCustomer([MARIA, PAT], 'a')).toEqual([PAT]);
  });
});

describe('customersForDay', () => {
  it('lists only customers whose usual day matches, ready for the send list', () => {
    expect(customersForDay([MARIA, PAT], 2)).toEqual([
      { id: 'a', name: 'Maria Lopez', phone: '+12395551100', skip: null },
    ]);
  });

  it('marks numbers outside the US as skipped', () => {
    const toronto: DeviceCustomer = { id: 'c', name: 'Lee', phone: '+14165551234', day: 2 };

    expect(customersForDay([toronto], 2)[0]?.skip).toBe('non_us');
  });
});

describe('forgetDeviceCustomers', () => {
  it('drops the customers that are now saved to the account and keeps the rest', () => {
    expect(forgetDeviceCustomers([MARIA, PAT], [MARIA.phone])).toEqual([PAT]);
  });
});

describe('toImportLines', () => {
  it('writes the list the way the import box reads it', () => {
    expect(toImportLines([MARIA, PAT])).toBe(
      'Maria Lopez, +12395551100, Tuesday\nPat Ruiz, +12395551101, Wednesday\n',
    );
  });
});
