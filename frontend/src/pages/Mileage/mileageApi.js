import apiClient from '../../utils/axiosConfig';
import ApiError from '../../errors/ApiError';
import { getVehicleList } from '../../services/vehicleListService';
import { parseSafe } from '../../schemas/validate';
import { getDailyFuel } from '../../services/fleetViewService';
import { MileageService } from './MileageService';
import { rangeDays, rangeToParams } from './mileageDates';
import { MileageTrackingService } from '../MileageTracking/MileageTrackingService';

/**
 * The hub's reads. Each takes the hub's calendar range where its endpoint
 * accepts one, passes the AbortSignal through, and checks the body against
 * its schema (a drift is logged, never turned into an outage).
 */
const hubSchemas = () => import('../../schemas/mileageHub.schema.js');
const get = (url, params, signal, schema) =>
  apiClient
    .get(url, { params, signal })
    .then((res) => parseSafe(schema, hubSchemas, res.data ?? null));

const makesOf = (range) => range.manufacturers?.split(',') ?? [];
const feedPage = (range, params, signal) =>
  get(
    '/api/fuel-logs/unified',
    { ...rangeToParams(range), ...params },
    signal,
    'unifiedFeedSchema',
  );

const feedTotals = [
  'total',
  'verified',
  'unverified',
  'slipOnly',
  'flagged',
  'sensorGlitch',
  'totalSpendInr',
  'totalLitres',
  'unassessed',
];

async function unifiedFeed(range, params, signal) {
  const makes = makesOf(range);
  if (!makes.length) return feedPage(range, params, signal);

  // The API accepts one manufacturer. Merge sorted prefixes before taking the
  // requested page so a busy make cannot crowd out another make's newer rows.
  const { page = 1, limit = 20 } = params;
  const end = page * limit;
  const batchSize = Math.min(end, 200);
  const groups = await Promise.all(
    makes.map(async (manufacturer) => {
      const scope = { ...range, manufacturer };
      const first = await feedPage(scope, { ...params, page: 1, limit: batchSize }, signal);
      const rows = [...(first?.data ?? [])];
      const pagesNeeded = Math.ceil(Math.min(end, first?.meta?.total ?? rows.length) / batchSize);
      for (let nextPage = 2; nextPage <= pagesNeeded; nextPage++) {
        const next = await feedPage(scope, { ...params, page: nextPage, limit: batchSize }, signal);
        rows.push(...(next?.data ?? []));
      }
      return { rows, meta: first?.meta ?? {} };
    }),
  );
  const direction = params.sort === 'asc' ? 1 : -1;
  const rows = groups.flatMap((group) => group.rows);
  rows.sort(
    (left, right) =>
      direction *
      (Date.parse(left.at) - Date.parse(right.at) ||
        String(left.id).localeCompare(String(right.id))),
  );
  const meta = Object.fromEntries(
    feedTotals.map((key) => [
      key,
      groups.reduce((total, group) => total + (Number(group.meta[key]) || 0), 0),
    ]),
  );
  return {
    data: rows.slice(end - limit, end),
    meta: {
      ...meta,
      page,
      limit,
      totalPages: Math.ceil(meta.total / limit) || 1,
      truncated: groups.some((group) => group.meta.truncated),
    },
  };
}

const modelForMake = (range) =>
  MileageTrackingService.getModelComparison(rangeToParams(range)).then((data) =>
    parseSafe('modelComparisonSchema', hubSchemas, data ?? null),
  );

async function modelComparison(range) {
  const makes = makesOf(range);
  if (!makes.length) return modelForMake(range);
  const groups = await Promise.all(
    makes.map((manufacturer) => modelForMake({ ...range, manufacturer })),
  );
  return {
    data: groups.flatMap((group) => group?.data ?? []),
    meta: {
      excludedCycleCount: groups.reduce(
        (sum, group) => sum + (group?.meta?.excludedCycleCount ?? 0),
        0,
      ),
    },
  };
}

export const MileageApi = {
  pumpOptions: (refuelId, signal) =>
    apiClient
      .get(`/api/fuel-logs/${encodeURIComponent(refuelId)}/pump-options`, { signal })
      .then((res) => res.data.data),
  savePump: (refuelId, body) =>
    apiClient
      .post(`/api/fuel-logs/${encodeURIComponent(refuelId)}/pump`, body)
      .then((res) => res.data.data),
  unifiedFeed,
  // Shares the By-model view's per-manufacturer request.
  modelComparison,
  // Optional from/to bounds match the closing full-tank timestamp, inclusive.
  intervals: (params, signal) => get('/api/mileage/intervals', params, signal, 'intervalsSchema'),
  fuelCycles: (range, signal) =>
    get('/api/reports/fuel-cycles', rangeToParams(range), signal, 'fuelCyclesSchema'),
  billVsTank: (range, params, signal) =>
    get(
      '/api/fuel-comparison/records',
      { ...rangeToParams(range), ...params },
      signal,
      'billVsTankSchema',
    ),
  updateBill: ({ id, ...body }, { signal } = {}) =>
    apiClient.put(`/api/mileage/fuel-log/${id}`, body, { signal }).then((res) => res.data),
  deleteBill: (id, { signal } = {}) =>
    apiClient.delete(`/api/mileage/fuel-log/${id}`, { signal }).then((res) => res.data),
  vehicles: (signal) => getVehicleList({ signal }),
  telematicsUsage: async (registration, range, signal) => {
    let pairedError;
    try {
      const result = await MileageService.getMileage(
        {
          ...rangeToParams(range),
          groupBy: 'truck',
          vehicle: registration,
          telemetry: true,
        },
        signal,
      );
      if (!Array.isArray(result?.telemetry)) throw new Error('Paired telemetry unavailable');
      const plateKey = (value) =>
        String(value || '')
          .replace(/[^a-z0-9]/gi, '')
          .toUpperCase();
      const row = result.telemetry.find(
        (item) => plateKey(item.registrationNumber) === plateKey(registration),
      );
      if (row) return { km: row.km, litres: row.dieselL, kmPerL: row.kmPerL, source: 'paired' };
    } catch (error) {
      if (signal?.aborted || error?.code === 'ERR_CANCELED') throw error;
      pairedError = error;
    }

    // Digest returns the last seven days ending at the chosen date. Keep
    // those litres separate from paired mileage and count the coverage.
    const days = rangeDays(range.from, range.to);
    if (days > 0) {
      const digest = await getDailyFuel({ day: range.to, trucks: [registration], signal });
      const observed = (digest?.items || []).filter(
        (row) =>
          row.day >= range.from &&
          row.day <= range.to &&
          row.measuredTrucks === 1 &&
          Number.isFinite(row.litres),
      );
      if (observed.length)
        return {
          litres: observed.reduce((total, row) => total + row.litres, 0),
          source: 'digest',
          measuredDays: observed.length,
          days,
          partial: observed.some((row) => row.partial),
        };
    }
    if (pairedError) throw pairedError;
    return null;
  },
  expected: (range, vehicleId, signal) =>
    get(
      '/api/fuel-model/expected',
      { vehicleId, ...rangeToParams({ from: range.from, to: range.to }) },
      signal,
      'expectedFuelSchema',
    ),
  /**
   * GET /api/mileage-rollup — the ONE fleet km/L rollup.
   *
   * The hub sends exact IST calendar bounds. The backend recomputes over
   * cycles completed in that range, using the same rule as the Mileage KPI.
   */
  rollup: (range, signal) =>
    get('/api/mileage-rollup', rangeToParams(range), signal, 'mileageRollupSchema').then(
      (body) => body?.data ?? body,
    ),
  pumpLedger: (range, signal) =>
    apiClient.get('/api/fuel-integrity/pump-ledger', { params: rangeToParams(range), signal }).then(
      (res) =>
        parseSafe(
          'pumpLedgerSchema',
          () => import('../../schemas/pumpLedger.schema.js'),
          res.data?.data ?? null,
        ),
      (error) => {
        throw ApiError.from(error);
      },
    ),
};
