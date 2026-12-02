/**
 * Trip Operations API client — every /api/ops/v1 endpoint from the handoff doc
 * (main-backend docs/ops/2026-11-29-operations-and-eway-bill-decisions.md §4),
 * plus the existing branch GST settings routes.
 *
 * - Responses are `{ status, data }`; this unwraps `data` and parses it with the
 *   permissive schemas in schemas/tripOps.schema.js (drift is logged, never an
 *   outage).
 * - Every write sends an `Idempotency-Key`, so a double tap or a retried request
 *   is applied once (§8 rule 9). Forms pass `idempotencyKey` through
 *   pages/TripOps/shared/useOpsMutation.js so a retry of the same form reuses
 *   it; a call without one gets a fresh key.
 * - Edits carry the `rev` the page last read; a newer version on the server is a
 *   409 whose body carries `{ yours, current }` (see pages/TripOps/shared/opsErrors.js).
 * - X-Branch-Id is added by the shared client from the location switcher.
 *
 * The response shapes this client expects are written down, endpoint by
 * endpoint, in pages/TripOps/CONTRACT_ASSUMPTIONS.md.
 */
import apiClient from '../utils/axiosConfig';
import ApiError from '../errors/ApiError';
import { parseSafe } from '../schemas/validate.js';
import { newIdempotencyKey } from '../utils/idempotencyKey';

const BASE = '/api/ops/v1';
const schemas = () => import('../schemas/tripOps.schema.js');

async function get(path, params, signal, schemaName) {
  try {
    const response = await apiClient.get(path, { params, signal });
    const data = response.data?.data ?? response.data ?? null;
    return schemaName ? parseSafe(schemaName, schemas, data) : data;
  } catch (error) {
    if (error?.name === 'CanceledError') throw error;
    throw ApiError.from(error);
  }
}

async function send(method, path, body, { signal, idempotencyKey, params } = {}, schemaName) {
  try {
    const write = method !== 'delete';
    const response = await apiClient.request({
      method,
      url: path,
      data: body,
      params,
      signal,
      headers: write ? { 'Idempotency-Key': idempotencyKey || newIdempotencyKey() } : undefined,
    });
    const data = response.data?.data ?? response.data ?? null;
    return schemaName ? parseSafe(schemaName, schemas, data) : data;
  } catch (error) {
    if (error?.name === 'CanceledError') throw error;
    throw ApiError.from(error);
  }
}

const enc = encodeURIComponent;

export const TripOpsService = {
  // ─── Tags (Setup › Tags, every tag picker) [1–3] ─────────────────────────────
  listTags: (params = {}, signal) => get(`${BASE}/tags`, params, signal, 'tagListSchema'),
  createTag: (body, opts) => send('post', `${BASE}/tags`, body, opts),
  updateTag: ({ id, ...body }, opts) => send('patch', `${BASE}/tags/${enc(id)}`, body, opts),

  // ─── Loads (Trip details) [4–11] ─────────────────────────────────────────────
  tripLoads: (tripKey, signal) =>
    get(`${BASE}/trips/${enc(tripKey)}/loads`, {}, signal, 'tripLoadsSchema'),
  createLoad: (body, opts) => send('post', `${BASE}/loads`, body, opts, 'loadResultSchema'),
  updateLoad: ({ id, ...body }, opts) =>
    send('patch', `${BASE}/loads/${enc(id)}`, body, opts, 'loadResultSchema'),
  /** Returns `{ doc, upload: { url, method, headers, fileKey } }`; PUT the file to `upload.url`. */
  presignLoadDocument: ({ id, ...body }, opts) =>
    send('post', `${BASE}/loads/${enc(id)}/documents`, body, opts),
  savePod: ({ id, ...body }, opts) =>
    send('post', `${BASE}/loads/${enc(id)}/pod`, body, opts, 'loadResultSchema'),
  linkLoad: ({ id, ...body }, opts) =>
    send('post', `${BASE}/loads/${enc(id)}/link`, body, opts, 'loadResultSchema'),
  unlinkLoad: ({ id, rev }, opts) =>
    send('delete', `${BASE}/loads/${enc(id)}/link`, undefined, { ...opts, params: { rev } }),
  unlinkedLoads: (params = {}, signal) =>
    get(`${BASE}/loads`, { unlinked: 1, ...params }, signal, 'loadPageSchema'),

  // ─── Rate cards (Setup › Rate Cards, add-load form) [12–14] ──────────────────
  listRateCards: (params = {}, signal) =>
    get(`${BASE}/rate-cards`, params, signal, 'rateCardPageSchema'),
  createRateCard: (body, opts) => send('post', `${BASE}/rate-cards`, body, opts),
  resolveRate: (params = {}, signal) => get(`${BASE}/rate-cards/resolve`, params, signal),

  // ─── E-way bills [15–20, 48, 49] ─────────────────────────────────────────────
  listEwbs: (params = {}, signal) => get(`${BASE}/gst/ewbs`, params, signal, 'ewbPageSchema'),
  attachEwb: ({ id, ...body }, opts) =>
    send('post', `${BASE}/gst/ewbs/${enc(id)}/attach`, body, opts),
  ignoreEwb: ({ id, ...body }, opts) =>
    send('post', `${BASE}/gst/ewbs/${enc(id)}/ignore`, body, opts),
  updatePartB: ({ id, ...body }, opts) =>
    send('post', `${BASE}/loads/${enc(id)}/ewb/part-b`, body, opts),
  extendEwb: ({ id, ...body }, opts) =>
    send('post', `${BASE}/loads/${enc(id)}/ewb/extend`, body, opts),
  gstBranches: (signal) => get(`${BASE}/gst/branches`, {}, signal, 'gstBranchListSchema'),
  gstBranchStatus: (id, signal) => get(`${BASE}/gst/branches/${enc(id)}/status`, {}, signal),
  syncGstBranch: ({ id }, opts) => send('post', `${BASE}/gst/branches/${enc(id)}/sync`, {}, opts),

  // ─── Passes and vehicle compliance [21–26] ───────────────────────────────────
  addPass: ({ id, ...body }, opts) => send('post', `${BASE}/loads/${enc(id)}/passes`, body, opts),
  updatePass: ({ id, passId, ...body }, opts) =>
    send('patch', `${BASE}/loads/${enc(id)}/passes/${enc(passId)}`, body, opts),
  verifyPass: ({ id, passId, ...body }, opts) =>
    send('post', `${BASE}/loads/${enc(id)}/passes/${enc(passId)}/verify`, body, opts),
  listPasses: (params = {}, signal) => get(`${BASE}/passes`, params, signal, 'passPageSchema'),
  vehicleCompliance: (vehicleId, signal) =>
    get(`${BASE}/vehicles/${enc(vehicleId)}/compliance`, {}, signal),
  saveVehicleCompliance: ({ vehicleId, ...body }, opts) =>
    send('put', `${BASE}/vehicles/${enc(vehicleId)}/compliance`, body, opts),

  // ─── Parties, authorisation, gate, document packs [27–32] ────────────────────
  saveParties: ({ id, ...body }, opts) =>
    send('put', `${BASE}/loads/${enc(id)}/parties`, body, opts, 'loadResultSchema'),
  saveAuthorisation: ({ id, ...body }, opts) =>
    send('put', `${BASE}/loads/${enc(id)}/authorisation`, body, opts, 'loadResultSchema'),
  gateEvents: (id, signal) => get(`${BASE}/loads/${enc(id)}/gate-events`, {}, signal),
  documentPacks: (signal) => get(`${BASE}/document-packs`, {}, signal),
  saveDocumentPacks: (body, opts) => send('put', `${BASE}/document-packs`, body, opts),
  packStatus: (id, signal) => get(`${BASE}/loads/${enc(id)}/pack-status`, {}, signal),

  // ─── Costs and P&L [33–36, 46, 47] ───────────────────────────────────────────
  addTripCost: ({ tripKey, ...body }, opts) =>
    send('post', `${BASE}/trips/${enc(tripKey)}/costs`, body, opts),
  updateTripCost: ({ tripKey, costId, ...body }, opts) =>
    send('patch', `${BASE}/trips/${enc(tripKey)}/costs/${enc(costId)}`, body, opts),
  deleteTripCost: ({ tripKey, costId }, opts) =>
    send('delete', `${BASE}/trips/${enc(tripKey)}/costs/${enc(costId)}`, undefined, opts),
  tripPnl: (tripKey, signal) =>
    get(`${BASE}/trips/${enc(tripKey)}/pnl`, {}, signal, 'tripPnlSchema'),
  listCosts: (params = {}, signal) => get(`${BASE}/costs`, params, signal, 'costPageSchema'),
  costSummary: (params = {}, signal) => get(`${BASE}/costs/summary`, params, signal),

  // ─── Vehicle downtime [37–45] ────────────────────────────────────────────────
  openDowntime: (params = {}, signal) =>
    get(`${BASE}/downtime/open`, params, signal, 'downtimeListSchema'),
  downtimeHistory: (params = {}, signal) =>
    get(`${BASE}/downtime`, params, signal, 'downtimePageSchema'),
  downtimeEpisode: (id, signal) => get(`${BASE}/downtime/${enc(id)}`, {}, signal),
  openEpisode: (body, opts) => send('post', `${BASE}/downtime`, body, opts),
  setDowntimeStage: ({ id, ...body }, opts) =>
    send('post', `${BASE}/downtime/${enc(id)}/stage`, body, opts),
  addDowntimePromise: ({ id, ...body }, opts) =>
    send('post', `${BASE}/downtime/${enc(id)}/promise`, body, opts),
  closeDowntime: ({ id, ...body }, opts) =>
    send('post', `${BASE}/downtime/${enc(id)}/close`, body, opts),
  setDowntimeCause: ({ id, ...body }, opts) =>
    send('patch', `${BASE}/downtime/${enc(id)}/cause`, body, opts),
  downtimeStats: (params = {}, signal) => get(`${BASE}/downtime/stats`, params, signal),

  breakdownEvidence: (id, signal) => get(`${BASE}/downtime/episodes/${enc(id)}/blame`, {}, signal),
  saveBreakdownVerdict: ({ id, ...body }, opts) =>
    send('post', `${BASE}/downtime/episodes/${enc(id)}/blame/verdict`, body, opts),

  // ─── Branch GST settings (existing routes, Settings › Locations) ─────────────
  branchGst: (id, signal) => get(`/api/branches/${enc(id)}/gst`, {}, signal),
  saveBranchGst: ({ id, ...body }) => send('patch', `/api/branches/${enc(id)}/gst`, body),
};

export default TripOpsService;
