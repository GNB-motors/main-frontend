import { beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from '../../utils/axiosConfig';
import FleetDataService from '../FleetDataService';

vi.mock('../../utils/axiosConfig', () => ({ default: { get: vi.fn() } }));

const ok = (data) => Promise.resolve({ data: { status: 'success', data } });
const ledger = {
  claimsTracked: false,
  totals: { vehicles: 2, withData: 2, flagged: 1 },
  vehicles: [
    {
      vehicleId: 'a',
      registrationNumber: 'WB11A1111',
      status: 'COMPLIANT',
      telemetryDefL: 12,
      sensorFillL: 20,
      claimsTracked: false,
    },
    {
      vehicleId: 'b',
      registrationNumber: 'WB11B2222',
      status: 'FLAGGED',
      telemetryDefL: 30,
      sensorFillL: 40,
      claimsTracked: false,
    },
  ],
};
const positions = [
  { registrationNumber: 'WB 11 A 1111', provider: null },
  { registrationNumber: 'WB11B2222', provider: 'IALERT' },
  { registrationNumber: 'OUTSIDE-LEDGER', provider: 'WHEELSEYE' },
];

describe('DEF source compatibility', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiClient.get.mockImplementation((url) => {
      if (url === '/api/def-ledger') return ok(ledger);
      if (url === '/api/livetracking/positions') return ok({ records: positions });
      throw new Error(`Unexpected request: ${url}`);
    });
  });

  it('populates sources when the deployed DEF payload omits them, without offering other fleet sources', async () => {
    const signal = new AbortController().signal;
    const result = await FleetDataService.getDefLedger(signal);
    expect(result.sources).toEqual([
      { value: 'FLEETEDGE', label: 'Tata FleetEdge' },
      { value: 'IALERT', label: 'Ashok Leyland iALERT' },
    ]);
    expect(result.vehicles.map((vehicle) => vehicle.source)).toEqual(['FLEETEDGE', 'IALERT']);
    expect(apiClient.get).toHaveBeenCalledWith('/api/livetracking/positions', {
      params: {},
      signal,
    });
  });

  it('filters rows and totals on the current API without sending an unsupported source query', async () => {
    const signal = new AbortController().signal;
    const result = await FleetDataService.getDefLedger(signal, { source: 'IALERT' });
    expect(apiClient.get).toHaveBeenCalledWith('/api/def-ledger', { params: {}, signal });
    expect(result.vehicles.map((vehicle) => vehicle.registrationNumber)).toEqual(['WB11B2222']);
    expect(result.totals).toMatchObject({
      vehicles: 1,
      flagged: 1,
      telemetryDefL: 30,
      sensorFillL: 40,
      claimedAdblueL: null,
    });
    expect(result.sources).toHaveLength(2);
  });

  it('uses native source metadata without requesting the live fallback', async () => {
    apiClient.get.mockResolvedValue(
      ok({
        ...ledger,
        sources: [{ value: 'WHEELSEYE', label: 'WheelsEye' }],
        vehicles: [{ ...ledger.vehicles[0], source: 'WHEELSEYE', manufacturer: 'TATA' }],
      }),
    );
    const result = await FleetDataService.getDefLedger(undefined, { source: 'WHEELSEYE' });
    expect(result.vehicles).toHaveLength(1);
    expect(result.sources[0].label).toBe('WheelsEye');
    expect(apiClient.get).toHaveBeenCalledTimes(1);
  });
});
