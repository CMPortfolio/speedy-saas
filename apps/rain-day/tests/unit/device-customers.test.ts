import { describe, expect, it } from 'vitest';

import {
  addDeviceCustomers,
  customersForDay,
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

describe('toImportLines', () => {
  it('writes the list the way the import box reads it', () => {
    expect(toImportLines([MARIA, PAT])).toBe(
      'Maria Lopez, +12395551100, Tuesday\nPat Ruiz, +12395551101, Wednesday\n',
    );
  });
});
