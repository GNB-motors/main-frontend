import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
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

it('flags a suspicious short completed trip without changing its completed status', () => {
  const trip = {
    _id: 'short',
    status: 'COMPLETE',
    km: { laden: 7 },
    durations: { ladenMin: 900 },
  };
  const status = tripColumns({ showSap: false, rows: [trip] }).columns.find(
    (column) => column.key === 'status',
  );
  render(status.render(trip));
  expect(screen.getByText('Short run · check')).toBeInTheDocument();
  expect(trip.status).toBe('COMPLETE');
});
