import apiClient from '../utils/axiosConfig';
import ApiError from '../errors/ApiError';

/**
 * FleetDataService — the Phase-3 read APIs: previously-invisible collections
 * (live statuses, push alerts, fuel ₹ spend, DEF ledger, FleetEdge coverage,
 * vehicle 360 aggregate, audit trail, service predictions).
 */
const get = async (path, params = {}, signal) => {
  try {
    const response = await apiClient.get(path, { params, signal });
    return response.data?.data || {};
  } catch (error) {
    if (error?.code === 'ERR_CANCELED') throw error;
    throw ApiError.from(error);
  }
};

const put = async (path, body = {}, signal) => {
  try {
    const response = await apiClient.put(path, body, { signal });
    return response.data?.data || {};
  } catch (error) {
    if (error?.code === 'ERR_CANCELED') throw error;
    throw ApiError.from(error);
  }
};

/**
 * An AbortSignal, or an object carrying one, is not a params bag. Used where a
 * method grew a params argument: a caller on the old `(arg, signal)` shape must
 * keep its abort rather than have its signal serialized into the query string.
 */
const isAbortSignal = (value) =>
  Boolean(value) &&
  typeof value === 'object' &&
  (typeof value.aborted === 'boolean' || typeof value.addEventListener === 'function');

export const FleetDataService = {
  /** Latest live-status reading per vehicle (fuel%, DEF%, odo, engine hrs, service, staleness). */
  getFleetHealth: (signal) => get('/api/vehicle-health', {}, signal),

  /** One vehicle's latest reading + history for trend charts. */
  getVehicleHealth: (registrationNumber, params = {}, signal) =>
    get(`/api/vehicle-health/${encodeURIComponent(registrationNumber)}`, params, signal),

  /** Native FleetEdge alert timeline (paginated). */
  getFleetAlerts: (params = {}, signal) => get('/api/fleet-alerts', params, signal),

  /** Alert counts grouped by type for filter chips. */
  getFleetAlertSummary: (params = {}, signal) => get('/api/fleet-alerts/summary', params, signal),

  /** AdBlue/DEF claimed-vs-consumed ledger per vehicle. */
  getDefLedger: (signal) => get('/api/def-ledger', {}, signal),

  /** FleetEdge directory vs fleet master join (the onboarding gap). */
  getFleetCoverage: (signal) => get('/api/fleet-coverage', {}, signal),

  /**
   * Vehicle 360 aggregate. `at` resolves the driver for a past instant.
   *
   * Accepts both `(reg, params, signal)` and the older `(reg, signal)`: an
   * AbortSignal as the second argument is read as the signal, so a caller
   * written against the old signature keeps its abort instead of quietly
   * sending the signal as query params and never cancelling.
   */
  getVehicleProfile: (registrationNumber, params = {}, signal) =>
    get(
      `/api/vehicle-profile/${encodeURIComponent(registrationNumber)}`,
      isAbortSignal(params) ? {} : params,
      isAbortSignal(params) ? params : signal,
    ),

  /**
   * Usage ledger: our distance/km-L, the odometer's own distance, and the SAP
   * lane values — each block naming its own source and window. Never blended
   * by the server, so nothing here has to undo that.
   */
  getVehicleUsage: (registrationNumber, params = {}, signal) =>
    get(`/api/vehicle-profile/${encodeURIComponent(registrationNumber)}/usage`, params, signal),

  /** Driving-DNA profile(s); pass vehicleId to narrow to one truck. */
  getDrivingDna: (params = {}, signal) => get('/api/driving-dna', params, signal),

  /** Optimal-speed profile(s); pass vehicleId to narrow to one truck. */
  getOptimalSpeed: (params = {}, signal) => get('/api/optimal-speed', params, signal),

  /** Service predictions, riskiest first. */
  getMaintenancePredictions: (params = {}, signal) =>
    get('/api/maintenance-predictions', params, signal),

  /** Acknowledge a service prediction (e.g. an overdue row) as reviewed. */
  acknowledgePrediction: (id, signal) =>
    put(`/api/maintenance-predictions/${encodeURIComponent(id)}/ack`, {}, signal),

  /** Org audit trail (owner only). */
  getAuditLogs: (params = {}, signal) => get('/api/audit-logs', params, signal),

  /** Latest driver fuel-efficiency leaderboard (km/L), ranked. */
  getDriverLeaderboard: (params = {}, signal) => get('/api/driver-leaderboard', params, signal),
};

export default FleetDataService;
