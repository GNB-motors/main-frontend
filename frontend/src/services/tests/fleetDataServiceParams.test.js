import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../utils/axiosConfig', () => ({ default: { get: vi.fn(), put: vi.fn() } }));

import apiClient from '../../utils/axiosConfig';
import { FleetDataService } from '../FleetDataService';

// getVehicleProfile grew a params argument for `?at=`. A caller still written
// against the old `(reg, signal)` shape must keep its abort: without the
// signal-as-second-argument check the AbortSignal is serialized into the query
// string as `[object AbortSignal]` and the request can never be cancelled.
describe('FleetDataService — params grew, the abort must not', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiClient.get.mockResolvedValue({ data: { data: { ok: true } } });
  });

  const abortController = () => new AbortController();

  it('passes params and signal through on the new signature', async () => {
    const c = abortController();
    await FleetDataService.getVehicleProfile('WB25V8040', { at: '2026-10-01' }, c.signal);
    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/vehicle-profile/WB25V8040',
      { params: { at: '2026-10-01' }, signal: c.signal },
    );
  });

  it('still honours the old (reg, signal) call instead of sending the signal as params', async () => {
    const c = abortController();
    await FleetDataService.getVehicleProfile('WB25V8040', c.signal);
    const [, config] = apiClient.get.mock.calls[0];
    expect(config.signal).toBe(c.signal);
    expect(config.params).toEqual({});
  });

  it('reads params and no signal when the caller gives params alone', async () => {
    await FleetDataService.getVehicleProfile('WB25V8040', { at: '2026-10-01' });
    expect(apiClient.get).toHaveBeenCalledWith('/api/vehicle-profile/WB25V8040', {
      params: { at: '2026-10-01' },
      signal: undefined,
    });
  });

  it('encodes the plate, so a spaced registration number is not split by the router', async () => {
    await FleetDataService.getVehicleProfile('ZZ 00 ZZ 0001');
    expect(apiClient.get.mock.calls[0][0]).toBe('/api/vehicle-profile/ZZ%2000%20ZZ%200001');
  });
});