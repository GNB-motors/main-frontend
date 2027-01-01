import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../utils/axiosConfig', () => ({ default: { get: vi.fn() } }));
vi.mock('../../services/fleetViewService', () => ({
  default: {
    getIntelligenceSummary: vi.fn(),
    getIntelligenceIssues: vi.fn(),
    getPlaceQuestions: vi.fn(),
  },
}));

import apiClient from '../../utils/axiosConfig';
import fleetViewService from '../../services/fleetViewService';
import IntelligenceService from './IntelligenceService';

describe('IntelligenceService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('asks the shared service for the summary of the period', async () => {
    fleetViewService.getIntelligenceSummary.mockResolvedValue({ tiles: [] });
    const { signal } = new AbortController();

    await IntelligenceService.getSummary({ from: '2026-10-27', to: '2026-11-02', signal });

    expect(fleetViewService.getIntelligenceSummary).toHaveBeenCalledWith({
      from: '2026-10-27',
      to: '2026-11-02',
      signal,
    });
  });

  it('asks the shared service for the issues of the period', async () => {
    fleetViewService.getIntelligenceIssues.mockResolvedValue({ items: [] });

    await IntelligenceService.getIssues({ from: '2026-10-27', to: '2026-11-02' });

    expect(fleetViewService.getIntelligenceIssues).toHaveBeenCalledWith({
      from: '2026-10-27',
      to: '2026-11-02',
      page: 1,
      limit: 200,
    });
  });

  it('asks the API for the report cards of one subject', async () => {
    apiClient.get.mockResolvedValue({ data: { items: [] } });

    await IntelligenceService.getReportCards({
      subject: 'driver',
      from: '2026-10-27',
      to: '2026-11-02',
    });

    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/intelligence/report-cards',
      expect.objectContaining({
        params: { subject: 'driver', from: '2026-10-27', to: '2026-11-02' },
      }),
    );
  });

  it('asks the API for the instances of one kind, with the page', async () => {
    apiClient.get.mockResolvedValue({ data: { items: [], total: 0 } });

    await IntelligenceService.getInstances({
      kind: 'idle',
      from: '2026-10-27',
      to: '2026-11-02',
      page: 2,
      limit: 25,
    });

    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/intelligence/instances',
      expect.objectContaining({
        params: {
          kind: 'idle',
          from: '2026-10-27',
          to: '2026-11-02',
          vehicle: undefined,
          driver: undefined,
          page: 2,
          limit: 25,
        },
      }),
    );
  });

  it('reads the mileage from the trucks’ own counters, with the full-tank cycles beside it', async () => {
    apiClient.get.mockImplementation(async (url) =>
      url.endsWith('/telematics')
        ? {
            data: {
              data: {
                vehicles: [{ registrationNumber: 'WB01AB7001', kmPerL: 2.64 }],
                meta: { total: 1 },
              },
            },
          }
        : { data: { data: { items: [], totals: {} } } },
    );

    const data = await IntelligenceService.getMileage({ from: '2026-10-27', to: '2026-11-02' });

    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/fleet-view/mileage/telematics',
      expect.objectContaining({
        params: {
          from: '2026-10-27',
          to: '2026-11-02',
          vehicle: undefined,
          page: 1,
          limit: 200,
        },
      }),
    );
    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/fleet-view/mileage',
      expect.objectContaining({
        params: { groupBy: 'truck', from: '2026-10-27', to: '2026-11-02', vehicle: undefined },
      }),
    );
    expect(data).toEqual({
      trucks: [{ registrationNumber: 'WB01AB7001', kmPerL: 2.64 }],
      cycles: [],
      cyclesFailed: false,
    });
  });

  it('keeps the trucks’ mileage when only the full-tank cycles fail', async () => {
    apiClient.get.mockImplementation(async (url) => {
      if (!url.endsWith('/telematics')) throw Object.assign(new Error('down'), { status: 500 });
      return { data: { data: { vehicles: [{ registrationNumber: 'A' }], meta: { total: 1 } } } };
    });
    expect(await IntelligenceService.getMileage({ from: 'a', to: 'b' })).toMatchObject({
      trucks: [{ registrationNumber: 'A' }],
      cyclesFailed: true,
    });
  });

  it('fails when the trucks’ mileage cannot be read', async () => {
    apiClient.get.mockImplementation(async (url) => {
      if (url.endsWith('/telematics')) throw Object.assign(new Error('down'), { status: 500 });
      return { data: { data: { items: [], totals: {} } } };
    });
    await expect(IntelligenceService.getMileage({ from: 'a', to: 'b' })).rejects.toBeTruthy();
  });

  it('asks the API for the visits of the period', async () => {
    apiClient.get.mockResolvedValue({ data: { items: [] } });

    await IntelligenceService.getTripsHistory({ from: '2026-10-27', to: '2026-11-02', limit: 200 });

    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/fleet-view/trips/history',
      expect.objectContaining({
        params: expect.objectContaining({ from: '2026-10-27', to: '2026-11-02' }),
      }),
    );
  });

  it('passes the abort signal to the API', async () => {
    apiClient.get.mockResolvedValue({ data: { items: [] } });
    const { signal } = new AbortController();

    await IntelligenceService.getAutoTrips({ from: 'a', to: 'b', signal });

    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/auto-trips',
      expect.objectContaining({ signal }),
    );
  });

  it('turns a failed request into a typed error', async () => {
    apiClient.get.mockRejectedValue({ response: { status: 404, data: { requestId: 'r-1' } } });

    await expect(IntelligenceService.getAutoTrips({ from: 'a', to: 'b' })).rejects.toMatchObject({
      status: 404,
    });
  });
  it('loads every issue page before returning counts and groups', async () => {
    fleetViewService.getIntelligenceIssues
      .mockResolvedValueOnce({
        items: Array.from({ length: 200 }, (_, id) => ({ id })),
        total: 201,
      })
      .mockResolvedValueOnce({ items: [{ id: 'last-page' }], total: 201 });
    const result = await IntelligenceService.getIssues({ from: '2026-09-01', to: '2026-09-07' });
    expect(result.items).toHaveLength(201);
    expect(result.items[200].id).toBe('last-page');
    expect(fleetViewService.getIntelligenceIssues).toHaveBeenLastCalledWith({
      from: '2026-09-01',
      to: '2026-09-07',
      page: 2,
      limit: 200,
    });
  });

  it('loads trips beyond the first page without exceeding the API limit', async () => {
    apiClient.get
      .mockResolvedValueOnce({
        data: { items: Array.from({ length: 200 }, (_, id) => ({ id })), total: 201 },
      })
      .mockResolvedValueOnce({ data: { items: [{ id: 'last-trip' }], total: 201 } });
    const result = await IntelligenceService.getAutoTrips({ from: 'a', to: 'b' });
    expect(result.items).toHaveLength(201);
    expect(apiClient.get).toHaveBeenLastCalledWith(
      '/api/auto-trips',
      expect.objectContaining({
        params: { from: 'a', to: 'b', page: 2, limit: 200 },
      }),
    );
  });

  it('reads time-weighted cruise share for the selected period and truck', async () => {
    apiClient.get.mockResolvedValue({ data: { items: [] } });
    await IntelligenceService.getCruiseShare({
      from: '2026-10-27',
      to: '2026-11-02',
      vehicle: 'WB11A1234',
    });
    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/intelligence/cruise-share',
      expect.objectContaining({
        params: { from: '2026-10-27', to: '2026-11-02', vehicle: 'WB11A1234' },
      }),
    );
  });
});
