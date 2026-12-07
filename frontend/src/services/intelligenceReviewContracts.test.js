import { beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from '../utils/axiosConfig';
import TripOpsService from './TripOpsService';
import { DrivingDnaService } from '../pages/DrivingDna/DrivingDnaService';
import { LearningService, reportMetric } from './LearningService';
vi.mock('../utils/axiosConfig', () => ({
  default: { get: vi.fn(), post: vi.fn(), request: vi.fn() },
}));
vi.mock('./vehicleListService', () => ({ getVehicleList: vi.fn() }));
beforeEach(() => {
  vi.clearAllMocks();
  apiClient.get.mockResolvedValue({ data: { data: {} } });
  apiClient.request.mockResolvedValue({ data: { data: { verdict: { verdict: 'UNKNOWN' } } } });
  apiClient.post.mockResolvedValue({ data: { data: { dispute: { _id: 'r1' } } } });
});
describe('Latest backend review contracts', () => {
  it('uses the episode evidence endpoint and sends a verdict with its required key', async () => {
    const { signal } = new AbortController();
    await TripOpsService.breakdownEvidence('episode 1', signal);
    expect(apiClient.get).toHaveBeenCalledWith('/api/ops/v1/downtime/episodes/episode%201/blame', {
      params: {},
      signal,
    });
    await TripOpsService.saveBreakdownVerdict(
      { id: 'e1', component: 'CLUTCH', verdict: 'UNKNOWN', driverId: null, note: '' },
      { idempotencyKey: 'stable-key' },
    );
    expect(apiClient.request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'post',
        url: '/api/ops/v1/downtime/episodes/e1/blame/verdict',
        headers: { 'Idempotency-Key': 'stable-key' },
        data: { component: 'CLUTCH', verdict: 'UNKNOWN', driverId: null, note: '' },
      }),
    );
  });
  it('addresses fair drivers and vehicles separately with the chosen period', async () => {
    const params = { from: '2026-11-02', to: '2026-12-02' };
    await DrivingDnaService.getFairReport('driver', 'd1', params);
    await DrivingDnaService.getFairReport('vehicle', 'v1', params);
    expect(apiClient.get).toHaveBeenNthCalledWith(1, '/api/driving-dna/fair/drivers/d1', {
      params,
      signal: undefined,
    });
    expect(apiClient.get).toHaveBeenNthCalledWith(2, '/api/driving-dna/fair/vehicles/v1', {
      params,
      signal: undefined,
    });
  });
  it('walks every driver page so a later driver can still be selected', async () => {
    apiClient.get
      .mockResolvedValueOnce({
        data: { data: [{ _id: 'd1', firstName: 'Asha' }], meta: { totalPages: 2 } },
      })
      .mockResolvedValueOnce({
        data: { data: [{ _id: 'd2', firstName: 'Ravi' }], meta: { totalPages: 2 } },
      });
    expect(await DrivingDnaService.getSubjects('driver')).toEqual([
      { id: 'd1', name: 'Asha' },
      { id: 'd2', name: 'Ravi' },
    ]);
  });
  it('keeps the existing audit API and sends reports to the learning disputes endpoint', async () => {
    await LearningService.audit({ page: 1 });
    expect(apiClient.get).toHaveBeenCalledWith('/api/learning/audit', {
      params: { page: 1 },
      signal: undefined,
    });
    const payload = {
      subjectType: 'TRIP',
      subjectId: 't1',
      metric: 'TRIP_DISTANCE_KM',
      shownValue: 0,
      note: '',
    };
    await reportMetric(payload);
    expect(apiClient.post).toHaveBeenCalledWith('/api/learning/disputes', payload, {
      signal: undefined,
    });
  });
});
