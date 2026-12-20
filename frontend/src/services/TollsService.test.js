import { beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from '../utils/axiosConfig';
import TollsService from './TollsService';

vi.mock('../utils/axiosConfig', () => ({ default: { get: vi.fn() } }));
const ok = (data) => ({ data: { status: 'success', data } });
beforeEach(() => vi.resetAllMocks());

describe('complete toll datasets', () => {
  it('follows cursors and deduplicates records before returning the whole month', async () => {
    apiClient.get
      .mockResolvedValueOnce(
        ok({ rows: [{ _id: 'a' }, { _id: 'b' }], total: 3, nextCursor: 'next' }),
      )
      .mockResolvedValueOnce(
        ok({ rows: [{ _id: 'b' }, { _id: 'c' }], total: 3, nextCursor: null }),
      );
    const controller = new AbortController();
    expect(
      await TollsService.listAllCrossings(
        { month: '2026-12', vehicleId: 'truck-1' },
        controller.signal,
      ),
    ).toEqual([{ _id: 'a' }, { _id: 'b' }, { _id: 'c' }]);
    expect(apiClient.get).toHaveBeenLastCalledWith('/api/tolls/ledger/crossings', {
      params: { month: '2026-12', vehicleId: 'truck-1', limit: 500, cursor: 'next' },
      signal: controller.signal,
    });
  });

  it('rejects a failed later page instead of returning partial data', async () => {
    apiClient.get
      .mockResolvedValueOnce(ok({ rows: [{ _id: 'a' }], total: 2, nextCursor: 'next' }))
      .mockRejectedValueOnce(new Error('Second page failed'));
    await expect(TollsService.listAllCrossings({ month: '2026-12' })).rejects.toThrow(
      'Second page failed',
    );
  });

  it('stops a repeated cursor rather than looping indefinitely', async () => {
    apiClient.get.mockResolvedValue(ok({ rows: [{ _id: 'a' }], total: 2, nextCursor: 'same' }));
    await expect(TollsService.listAllCrossings()).rejects.toMatchObject({ name: 'TollsReadError' });
    expect(apiClient.get).toHaveBeenCalledTimes(2);
  });

  it('cancels before fetching another page when the month changes', async () => {
    const controller = new AbortController();
    apiClient.get.mockImplementationOnce(async () => {
      controller.abort();
      return ok({ rows: [{ _id: 'a' }], total: 2, nextCursor: 'next' });
    });
    await expect(TollsService.listAllCrossings({}, controller.signal)).rejects.toMatchObject({
      name: 'AbortError',
    });
    expect(apiClient.get).toHaveBeenCalledTimes(1);
  });

  it('refuses an oversized month with an actionable message', async () => {
    apiClient.get.mockResolvedValue(ok({ rows: [{ _id: 'a' }], total: 25001, nextCursor: 'next' }));
    await expect(TollsService.listAllCrossings()).rejects.toMatchObject({
      name: 'TollsReadError',
      message: expect.stringContaining('Choose a truck'),
    });
  });

  it('loads the full published tariff master for search and charts', async () => {
    apiClient.get
      .mockResolvedValueOnce(ok({ records: [{ sourceKey: 'nhai:1' }], total: 2 }))
      .mockResolvedValueOnce(ok({ records: [{ sourceKey: 'nhai:2' }], total: 2 }));
    expect(await TollsService.listAllPlazas()).toHaveLength(2);
    expect(apiClient.get).toHaveBeenLastCalledWith('/api/toll-data/rates', {
      params: { page: 2, limit: 500 },
      signal: undefined,
    });
  });

  it('does not treat a prematurely empty tariff page as the full master', async () => {
    apiClient.get
      .mockResolvedValueOnce(ok({ records: [{ sourceKey: 'nhai:1' }], total: 2 }))
      .mockResolvedValueOnce(ok({ records: [], total: 2 }));
    await expect(TollsService.listAllPlazas()).rejects.toMatchObject({ name: 'TollsReadError' });
  });
});
