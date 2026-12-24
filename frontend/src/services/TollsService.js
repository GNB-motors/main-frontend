/**
 * Tolls API client.
 *
 * Thin wrapper over the configured axios instance: unwrap `{ success, data }`,
 * re-throw as ApiError so pages can toast `err.message`, and let cancellations
 * propagate untouched.
 *
 * There is no feature flag here. Tolls is not a dark surface — it is what fills
 * the toll ledger, and a link that quietly vanished when a flag was off would be
 * the same kind of lie as a toll that vanished.
 */
import apiClient from '../utils/axiosConfig';
import ApiError from '../errors/ApiError';

async function get(path, params, signal) {
  try {
    const response = await apiClient.get(path, { params, signal });
    return response.data?.data ?? response.data ?? null;
  } catch (error) {
    if (error?.name === 'CanceledError') throw error;
    throw ApiError.from(error);
  }
}

async function send(method, path, body) {
  try {
    const response = await apiClient.request({ method, url: path, data: body });
    return response.data?.data ?? response.data ?? null;
  } catch (error) {
    throw ApiError.from(error);
  }
}

const BATCH_SIZE = 500;
const MAX_CROSSINGS = 25000;
const MAX_PLAZAS = 5000;
const readError = (message) => Object.assign(new Error(message), { name: 'TollsReadError' });

/** Complete the selected dates before filtering/sorting. Never publish a partial total. */
async function listAllCrossings(params = {}, signal) {
  const rows = new Map();
  const seen = new Set();
  let cursor;
  for (let batch = 0; batch < MAX_CROSSINGS / BATCH_SIZE; batch += 1) {
    signal?.throwIfAborted?.();
    if (cursor && seen.has(cursor))
      throw readError('The crossing list could not be fully loaded. Try again.');
    if (cursor) seen.add(cursor);
    const data = await get(
      '/api/tolls/ledger/crossings',
      { ...params, limit: BATCH_SIZE, ...(cursor ? { cursor } : {}) },
      signal,
    );
    if (!Array.isArray(data?.rows))
      throw readError('The crossing list could not be read. Try again.');
    if (data.total > MAX_CROSSINGS)
      throw readError(
        'This range has too many crossings to show together. Choose a truck or fewer dates.',
      );
    for (const row of data.rows) {
      if (!row?._id) throw readError('The crossing list could not be read. Try again.');
      rows.set(String(row._id), row);
    }
    if (rows.size > MAX_CROSSINGS)
      throw readError(
        'This range has too many crossings to show together. Choose a truck or fewer dates.',
      );
    cursor = data.nextCursor;
    if (!cursor) return [...rows.values()];
    if (!data.rows.length)
      throw readError('The crossing list could not be fully loaded. Try again.');
  }
  throw readError(
    'This range has too many crossings to show together. Choose a truck or fewer dates.',
  );
}

/** The published national master is small; load it fully for global search and charts. */
async function listAllPlazas(signal) {
  const rows = [];
  for (let page = 1; page <= MAX_PLAZAS / BATCH_SIZE; page += 1) {
    signal?.throwIfAborted?.();
    const data = await get('/api/toll-data/rates', { page, limit: BATCH_SIZE }, signal);
    if (!Array.isArray(data?.records) || !Number.isFinite(data.total))
      throw readError('The tariff list could not be read. Try again.');
    if (data.total > MAX_PLAZAS)
      throw readError('The tariff list is too large to show together. Please try again later.');
    rows.push(...data.records);
    if (rows.length > MAX_PLAZAS)
      throw readError('The tariff list is too large to show together. Please try again later.');
    if (rows.length >= data.total) return rows;
    if (!data.records.length)
      throw readError('The tariff list could not be fully loaded. Try again.');
  }
  throw readError('The tariff list is too large to show together. Please try again later.');
}

export const TollsService = {
  listAllCrossings,
  listAllPlazas,
  getPlazaLedger: async (params = {}, signal) => {
    const data = await get('/api/tolls/ledger/plazas', params, signal);
    if (!Array.isArray(data?.rows) || !data?.summary)
      throw readError('The toll report could not be read. Try again.');
    return data;
  },
  getPlazaLedgerDetail: async (placeId, params = {}, signal) => {
    const data = await get(
      `/api/tolls/ledger/plazas/${encodeURIComponent(placeId)}`,
      params,
      signal,
    );
    if (!data?.plaza || !Array.isArray(data?.trips))
      throw readError('The toll details could not be read. Try again.');
    return data;
  },
  // ─── Plaza master ────────────────────────────────────────────────────────────
  /** Published tariffs already imported for trip toll pricing. */
  listPlazas: async (params = {}, signal) => {
    const data = await get('/api/toll-data/rates', params, signal);
    return { ...data, rows: data?.records || [] };
  },

  getPlaza: (code, signal) => get(`/api/tolls/plazas/${encodeURIComponent(code)}`, {}, signal),

  /** Rate card, return rule, or a review decision. Anything a person owns. */
  updatePlaza: (code, body) => send('put', `/api/tolls/plazas/${encodeURIComponent(code)}`, body),

  // ─── Crossings and the money ─────────────────────────────────────────────────
  /** Active trip crossing evidence, including unpriced passes. */
  getCrossings: (params = {}, signal) => get('/api/tolls/ledger/crossings', params, signal),

  /**
   * A toll quote between two points: { fromLat, fromLng, toLat, toLng }.
   * The road engine can be down — that is an error the caller must report as
   * "unavailable", never as ₹0.
   */
  quote: (params = {}, signal) => get('/api/route-tolls/quote', params, signal),

  /** Per-vehicle toll money, known and unknown apart. */
  getReport: (params = {}, signal) => get('/api/tolls/ledger/report', params, signal),

  /** Driver totals from the same reconciled ledger as the vehicle report. */
  getRanking: (params = {}, signal) => get('/api/tolls/ledger/report', params, signal),
};

export default TollsService;
