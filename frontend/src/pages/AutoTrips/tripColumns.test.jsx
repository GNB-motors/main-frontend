import { describe, expect, it } from 'vitest';
import tripColumns from './tripColumns';

const rows = [{ _id: 't1', registrationNumber: 'WB1', status: 'OPEN', driver: { name: 'A' } }];
const keys = (opts) =>
  tripColumns({ showSap: false, rows, searchParams: new URLSearchParams(), ...opts }).columns.map(
    (c) => c.key,
  );

describe('trip list load columns', () => {
  it('leaves the load columns out unless trip loads are on', () => {
    expect(keys({})).not.toContain('loadTonnes');
  });

  it('shows tonnes, freight and missing papers with loads, margin only with costs too', () => {
    expect(keys({ showLoads: true })).toEqual(
      expect.arrayContaining(['loadTonnes', 'loadFreight', 'loadMissingDocs']),
    );
    expect(keys({ showLoads: true })).not.toContain('loadMargin');
    expect(keys({ showLoads: true, showMargin: true })).toContain('loadMargin');
  });
});
