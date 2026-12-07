import apiClient from '../utils/axiosConfig';
import { parseSafe } from '../schemas/validate.js';

const BASE = '/api/auto-trips';
const schemas = () => import('../schemas/autoTrip.schema.js');

const unwrap = (response) => response.data?.data ?? response.data;
const parsed = async (name, response) => parseSafe(name, schemas, unwrap(response));

/**
 * Auto Trips API. Open to every org user (no per-org flag); trips exist once the
 * server's nightly detection has run. Trips are detected from GPS stops and confirmed
 * pickup/drop places — never declared.
 */
export const AutoTripService = {
  /**
   * The trips list. The counts may arrive beside `data` (the trips list puts
   * them there) or inside it; both land on `counts`/`tabCounts` here so the
   * page reads one place.
   */
  list: async (params = {}, { signal } = {}) => {
    const response = await apiClient.get(BASE, { params, signal });
    const body = await parseSafe('autoTripListSchema', schemas, unwrap(response));
    const side = response?.data;
    if (body && side && side !== body && typeof side === 'object') {
      if (side.counts && !body.counts) body.counts = side.counts;
      if (side.tabCounts && !body.tabCounts) body.tabCounts = side.tabCounts;
    }
    return body;
  },

  /** Our trips vs the org's own trip register (latest per algorithm + daily series). */
  registerMatch: async ({ signal } = {}) =>
    unwrap(await apiClient.get('/api/reports/register-match', { signal })),

  coverage: async ({ signal } = {}) =>
    parsed('autoTripCoverageSchema', await apiClient.get(`${BASE}/coverage`, { signal })),

  oilAverage: async (params = {}, { signal } = {}) =>
    parsed(
      'autoTripOilAverageSchema',
      await apiClient.get(`${BASE}/oil-average`, { params, signal }),
    ),

  get: async (id, { signal } = {}) =>
    parsed('autoTripDetailSchema', await apiClient.get(`${BASE}/${id}`, { signal })),

  /** GPS track to replay a trip: left plant → last drop (next pickup / now while open). */
  track: async (id, { signal, scope } = {}) =>
    parsed(
      'autoTripTrackSchema',
      await apiClient.get(`${BASE}/${id}/track`, { signal, params: scope ? { scope } : undefined }),
    ),
  /** Toll plazas the truck drove through on the replay window, with when (fares for managers). */
  tolls: async (id, { signal } = {}) =>
    parsed('autoTripTollsSchema', await apiClient.get(`${BASE}/${id}/tolls`, { signal })),

  /**
   * The litres this trip burnt, and the fuel that left the tank without the
   * engine burning it (the drain alerts inside the trip's window).
   */
  fuelSummary: async (id, { signal } = {}) =>
    parsed(
      'autoTripFuelSummarySchema',
      await apiClient.get(`${BASE}/${id}/fuel-summary`, { signal }),
    ),

  /**
   * How long this trip's truck sat idling inside the trip window: total idle
   * minutes vs the EXCESS (wasted) share, and the ₹ on the priced excess stops.
   */
  idling: async (id, { signal } = {}) =>
    unwrap(await apiClient.get(`${BASE}/${id}/idling`, { signal })),

  /**
   * Answer for one fuel drop of the trip: FALSE (false alarm), CONFIRMED, or
   * WITHDRAWN (take the answer back). The key holds colons, so it is encoded.
   */
  reviewFuelIncident: async ({ id, key, review }, { signal } = {}) =>
    parsed(
      'autoTripFuelIncidentReviewSchema',
      await apiClient.put(
        `${BASE}/${id}/fuel-incidents/${encodeURIComponent(key)}/review`,
        { review },
        { signal },
      ),
    ),

  /** Add a trip the detector missed; the server builds it from the truck's GPS in the window. */
  addManual: async (body, { signal } = {}) =>
    parsed('autoTripSchema', await apiClient.post(`${BASE}/manual`, body, { signal })),

  /** Queue a re-read of a truck's last 30 days of GPS, so its past trips are detected. */
  backfill: async ({ vehicleId }, { signal } = {}) =>
    unwrap(await apiClient.post(`${BASE}/vehicles/${vehicleId}/backfill`, {}, { signal })),

  confirm: async ({ id }, { signal } = {}) =>
    unwrap(await apiClient.post(`${BASE}/${id}/confirm`, {}, { signal })),

  // Returns { trip, recompute } once the backend ships the contract shape; the
  // caller reads `.trip` with a fallback so it works before and after.
  drop: async ({ id, ...body }, { signal } = {}) =>
    unwrap(await apiClient.post(`${BASE}/${id}/drop`, body, { signal })),

  // reallocateAs (UNATTRIBUTED | REPOSITION | PERSONAL) is optional; the trip's km
  // are re-allocated, never dropped. Omitted → backend default (UNATTRIBUTED).
  dismiss: async ({ id, reason, reallocateAs }, { signal } = {}) =>
    unwrap(
      await apiClient.post(
        `${BASE}/${id}/dismiss`,
        {
          ...(reason ? { reason } : {}),
          ...(reallocateAs ? { reallocateAs } : {}),
        },
        { signal },
      ),
    ),
};

export default AutoTripService;
