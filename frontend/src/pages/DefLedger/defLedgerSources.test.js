import { describe, expect, it } from 'vitest';
import { ledgerForSource, withLedgerSources } from './defLedgerSources';

describe('DEF ledger source mapping', () => {
  it('uses the actual provider, so a Tata truck on WheelsEye is not assigned to FleetEdge', () => {
    const result = withLedgerSources(
      {
        vehicles: [
          { registrationNumber: 'TATA1', manufacturer: 'TATA' },
          { registrationNumber: 'NO-SOURCE', manufacturer: 'VOLVO' },
        ],
      },
      [{ registrationNumber: 'TATA1', provider: 'WHEELSEYE' }],
    );
    expect(result.sources).toEqual([{ value: 'WHEELSEYE', label: 'WheelsEye' }]);
    expect(result.vehicles.map((vehicle) => vehicle.source)).toEqual(['WHEELSEYE', null]);
  });

  it('preserves unknown litres as unknown when selecting a source', () => {
    const result = ledgerForSource(
      {
        sources: [{ value: 'IALERT', label: 'Ashok Leyland iALERT' }],
        vehicles: [{ source: 'IALERT', status: 'NO_DATA', claimsTracked: false }],
      },
      'IALERT',
    );
    expect(result.totals).toMatchObject({
      vehicles: 1,
      withData: 0,
      telemetryDefL: null,
      claimedAdblueL: null,
    });
  });
});
