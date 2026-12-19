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

export const TollsService = {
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
