import { describe, expect, it } from 'vitest';
import { toTruckRows, truckStatus } from './truckStatus';

const NOW = new Date('2026-03-15T06:00:00.000Z');
const LATER = '2027-03-15';
const paper = (expiryDate) => ({ uploaded: true, expiryDate });
const good = {
  LICENCE: paper(LATER),
  RC: paper(LATER),
  INSURANCE: paper(LATER),
  FITNESS: paper(LATER),
  PUCC: paper(LATER),
  ROAD_TAX: paper(LATER),
  NATIONAL_PERMIT: paper(LATER),
};
const status = (changes = {}, options) =>
  truckStatus({ documents: { ...good, ...changes } }, { now: NOW, ...options });

describe('truckStatus', () => {
  it('is OK when every date is known and more than 30 days away', () => {
    expect(status()).toMatchObject({ key: 'OK', reasons: [] });
  });

  it.each(['LICENCE', 'RC', 'INSURANCE', 'FITNESS', 'PUCC', 'ROAD_TAX'])('needs %s', (key) => {
    expect(status({ [key]: undefined }).key).toBe('UNKNOWN');
    expect(status({ [key]: paper('2026-04-14') }).key).toBe('SOON'); // 30 days
    expect(status({ [key]: paper('2026-04-15') }).key).toBe('OK'); // 31 days
    expect(status({ [key]: paper('2026-03-14') }).key).toBe('EXPIRED');
  });

  it('needs one permit, and takes the better one', () => {
    expect(status({ PERMIT: paper('2026-01-01') }).key).toBe('OK');
    expect(status({ NATIONAL_PERMIT: undefined, PERMIT: paper(LATER) }).key).toBe('OK');
    expect(status({ NATIONAL_PERMIT: undefined })).toMatchObject({
      key: 'UNKNOWN',
      reasons: ['Permit: date not known'],
    });
    expect(status({ NATIONAL_PERMIT: undefined, PERMIT: paper('2026-01-01') })).toMatchObject({
      key: 'EXPIRED',
      reasons: ['State permit expired on 01 Jan 2026'],
    });
  });

  it('is not OK when a paper was checked but nobody gave its date', () => {
    expect(status({ RC: { uploaded: true, isVerified: true } }).key).toBe('UNKNOWN');
  });

  it('lets the worst paper decide and names it first', () => {
    const result = status({
      RC: undefined,
      PUCC: paper('2026-03-20'),
      INSURANCE: paper('2026-03-01'),
    });
    expect(result.key).toBe('EXPIRED');
    expect(result.reasons).toEqual([
      'Insurance expired on 01 Mar 2026',
      'PUCC expires on 20 Mar 2026',
      'RC: date not known',
    ]);
  });
});

describe('toTruckRows', () => {
  const documents = Object.fromEntries(Object.entries(good).filter(([key]) => key !== 'LICENCE'));
  const rows = [
    { _id: 't1', documents },
    { _id: 't2', documents },
  ];
  const far = new Date(Date.now() + 400 * 86400000).toISOString();
  const fresh = rows.map((row) => ({
    ...row,
    documents: Object.fromEntries(Object.keys(documents).map((key) => [key, paper(far)])),
  }));

  it('puts the driver and the licence on the truck they belong to', () => {
    const links = [
      { vehicleId: 't1', driver: { id: 'd1', name: 'A' }, licence: { expiryDate: far } },
    ];
    const [first, second] = toTruckRows(fresh, { links, withDrivers: true });
    expect(first).toMatchObject({ driver: { id: 'd1' }, compliance: { key: 'OK' } });
    expect(second.driver).toBeNull();
    expect(second.compliance.reasons).toEqual(['Licence: no driver linked']);
  });

  it('does not say "no driver" when the drivers did not load', () => {
    const [first] = toTruckRows(fresh, { links: null, withDrivers: true });
    expect(first.driver).toBeUndefined();
    expect(first.compliance).toMatchObject({
      key: 'UNKNOWN',
      reasons: ['Licence: could not be loaded'],
    });
  });

  it('leaves the licence out for somebody who may not see employees', () => {
    const [first] = toTruckRows(fresh, { links: null, withDrivers: false });
    expect(first.compliance.key).toBe('OK');
    expect(first.documents.LICENCE).toBeUndefined();
  });
});
