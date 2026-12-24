import { expect, it, vi } from 'vitest';
import apiClient from '../../utils/axiosConfig';
import { MileageApi } from './mileageApi';

vi.mock('../../utils/axiosConfig', () => ({ default: { get: vi.fn() } }));
vi.mock('../../schemas/validate', () => ({ parseSafe: (_name, _loader, body) => body }));

it('keeps earlier opening fills in the full-tank report read so closing dates can select the round', async () => {
  apiClient.get.mockResolvedValue({ data: { data: { rows: [] } } });
  await MileageApi.fuelCycles({ from: '2026-11-20', to: '2026-12-19', manufacturer: 'TATA' });
  expect(apiClient.get).toHaveBeenLastCalledWith('/api/reports/fuel-cycles', {
    params: { to: '2026-12-19T18:29:59.999Z', manufacturer: 'TATA', basis: 'REGISTER_MAIN' },
    signal: undefined,
  });
});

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

it("reads the whole fleet's telematics mileage in one request for the exact IST range", async () => {
  const body = {
    window: { from: '2026-12-06T18:30:00.000Z', to: '2026-12-08T18:29:59.999Z' },
    vehicles: [{ registrationNumber: 'WB11J8563', odometerKm: 410, fuelL: 180, kmPerL: 2.28 }],
  };
  apiClient.get.mockResolvedValue({ data: { status: 'success', data: body } });
  const { signal } = new AbortController();
  expect(
    await MileageApi.telematicsMileage({ from: '2026-12-07', to: '2026-12-08' }, signal),
  ).toEqual(body);
  expect(apiClient.get).toHaveBeenCalledWith('/api/fleet-view/mileage/telematics', {
    params: { from: '2026-12-06T18:30:00.000Z', to: '2026-12-08T18:29:59.999Z' },
    signal,
  });
  expect(apiClient.get).not.toHaveBeenCalledWith('/api/owner-report/fuel-trend', expect.anything());
});
