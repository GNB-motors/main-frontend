import apiClient from '../../utils/axiosConfig';
import ApiError from '../../errors/ApiError';
import { getVehicleList } from '../../services/vehicleListService';
import { parseSafe } from '../../schemas/validate';
import { MileageService } from './MileageService';
import { rangeToParams } from './mileageDates';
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

/** `range.manufacturer` may name several makes, as a comma list, on every read. */
const unifiedFeed = (range, params, signal) =>
  get(
    '/api/fuel-logs/unified',
    { ...rangeToParams(range), ...params },
    signal,
    'unifiedFeedSchema',
  );

const modelComparison = (range) =>
  MileageTrackingService.getModelComparison(rangeToParams(range)).then((data) =>
    parseSafe('modelComparisonSchema', hubSchemas, data ?? null),
  );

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
  modelComparison,
  // Optional from/to bounds match the closing full-tank timestamp, inclusive.
  intervals: (params, signal) => get('/api/mileage/intervals', params, signal, 'intervalsSchema'),
  fuelCycles: (range, signal) =>
    // This API filters by opening date. Read through the selected end, then
    // select closing dates in fullTankRows so earlier openers are retained.
    get(
      '/api/reports/fuel-cycles',
      { ...rangeToParams({ ...range, from: null }), basis: 'REGISTER_MAIN' },
      signal,
      'fuelCyclesSchema',
    ),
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
  /**
   * GET /api/fleet-view/mileage/telematics — every truck's odometer km, GPS km,
   * litres and km/L for the exact IST range, in one read.
   */
  telematicsMileage: (range, signal, query = {}) =>
    get(
      '/api/fleet-view/mileage/telematics',
      {
        ...rangeToParams(range),
        ...query,
      },
      signal,
      'telematicsMileageSchema',
    ).then((body) => body?.data ?? body),
  /** GET /api/fleet-view/mileage/telematics/days — one truck's days, each empty one with its reason. */
  telematicsDays: (range, vehicle, signal) =>
    get(
      '/api/fleet-view/mileage/telematics/days',
      { ...rangeToParams({ from: range.from, to: range.to }), vehicle },
      signal,
      'telematicsDaysSchema',
    ).then((body) => body?.data ?? body),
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
