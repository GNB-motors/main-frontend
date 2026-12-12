import { expect, it, vi } from 'vitest';
import apiClient from '../../utils/axiosConfig';
import { MileageApi } from './mileageApi';

vi.mock('../../utils/axiosConfig', () => ({ default: { get: vi.fn() } }));
vi.mock('../../schemas/validate', () => ({ parseSafe: (_name, _loader, body) => body }));

it('asks for the exact selected IST month, rather than a days count anchored to today', async () => {
  const body = { kmPerLitre: { fleet: { kmPerL: 4 } } };
  apiClient.get.mockResolvedValue({ data: { status: 'success', data: body } });
  const { signal } = new AbortController();
  expect(
    await MileageApi.rollup({ from: '2026-09-01', to: '2026-09-30', manufacturer: 'TATA' }, signal),
  ).toEqual(body);
  expect(apiClient.get).toHaveBeenCalledWith('/api/mileage-rollup', {
    params: {
      from: '2026-08-31T18:30:00.000Z',
      to: '2026-09-30T18:29:59.999Z',
      manufacturer: 'TATA',
    },
    signal,
  });
});

it('merges selected makes before paginating and totals the whole selection', async () => {
  const rowsByMake = {
    TATA: ['11', '09', '07'],
    EICHER: ['12', '10', '08'],
  };
  apiClient.get.mockImplementation((_, { params }) =>
    Promise.resolve({
      data: {
        data: rowsByMake[params.manufacturer].slice(0, params.limit).map((day) => ({
          id: day,
          at: `2026-12-${day}T01:00:00Z`,
        })),
        meta: { total: 3, flagged: 1, totalSpendInr: 100 },
      },
    }),
  );

  const result = await MileageApi.unifiedFeed(
    { from: '2026-12-01', to: '2026-12-12', manufacturers: 'EICHER,TATA' },
    { page: 2, limit: 2 },
  );
  expect(result.data.map((row) => row.id)).toEqual(['10', '09']);
  expect(result.meta).toMatchObject({ total: 6, flagged: 2, totalSpendInr: 200, totalPages: 3 });
});

it('shows the exact Digest fuel for a truck when the paired read has no usable mileage', async () => {
  apiClient.get.mockImplementation((url) =>
    url === '/api/fleet-view/mileage'
      ? Promise.resolve({ data: { data: { telemetry: [] } } })
      : Promise.resolve({
          data: {
            data: {
              items: [
                { day: '2026-12-08', litres: 90, measuredTrucks: 1, partial: true },
                { day: '2026-12-07', litres: 75, measuredTrucks: 1, partial: false },
                { day: '2026-12-06', litres: 200, measuredTrucks: 1 },
              ],
            },
          },
        }),
  );
  const result = await MileageApi.telematicsUsage('WB11J8563', {
    from: '2026-12-07',
    to: '2026-12-08',
  });
  expect(result).toEqual({
    litres: 165,
    source: 'digest',
    measuredDays: 2,
    days: 2,
    partial: true,
  });
  expect(apiClient.get).toHaveBeenCalledWith(
    '/api/owner-report/fuel-trend',
    expect.objectContaining({
      params: expect.objectContaining({ day: '2026-12-08', trucks: 'WB11J8563' }),
    }),
  );
});
