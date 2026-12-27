import apiClient from '../utils/axiosConfig';
import ApiError from '../errors/ApiError';
import { parseSafe } from '../schemas/validate.js';
import { ledgerForSource, withLedgerSources } from '../pages/DefLedger/defLedgerSources.js';

const importDefLedger = () => import('../schemas/defLedger.schema.js');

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

export const FleetDataService = {
  /** Latest live-status reading per vehicle (fuel%, DEF%, odo, engine hrs, service, staleness). */
  getFleetHealth: (signal) => get('/api/vehicle-health', {}, signal),

  /** Most recent provider status for a selected VIN. */
  getLatestVehicleStatus: (vin, signal) =>
    get('/api/fleet-insights/status', { vin, limit: 1 }, signal),

  /** One vehicle's latest reading + history for trend charts. */
  getVehicleHealth: (registrationNumber, params = {}, signal) =>
    get(`/api/vehicle-health/${encodeURIComponent(registrationNumber)}`, params, signal),

  /** AdBlue/DEF claimed-vs-consumed ledger per vehicle. */
  getDefLedger: async (signal, params = {}) => {
    const { source, ...scope } = params;
    // Older deployments reject the new `source` query and omit source metadata.
    // The full ledger is already bounded to the authorized registered fleet.
    let data = await get('/api/def-ledger', scope, signal);
    if (!Array.isArray(data.sources) || (!data.sources.length && data.vehicles?.length)) {
      const live = await get('/api/livetracking/positions', {}, signal);
      const positions = await parseSafe(
        'livePositionListSchema',
        () => import('../schemas/livePosition.schema.js'),
        live.records || [],
      );
      data = withLedgerSources(data, positions);
    }
    const parsed = await parseSafe('DefLedgerSchema', importDefLedger, data);
    return ledgerForSource(parsed, source);
  },

  /** Every truck once: in the fleet, on which GPS accounts, and its last signal. */
  getFleetCoverage: async (signal) =>
    parseSafe(
      'FleetCoverageSchema',
      () => import('../schemas/fleetCoverage.schema.js'),
      await get('/api/fleet-coverage', {}, signal),
    ),

  /** Trucks that are not sending, and why (one reason per truck). */
  getFleetSignal: (signal) => get('/api/fleet-coverage/signal', {}, signal),

  /** Vehicle 360 aggregate. */
  getVehicleProfile: (registrationNumber, signal) =>
    get(`/api/vehicle-profile/${encodeURIComponent(registrationNumber)}`, {}, signal),

  getVehicleOverview: (registrationNumber, signal) =>
    get(`/api/vehicle-profile/${encodeURIComponent(registrationNumber)}/overview`, {}, signal),

  /**
   * Trucks whose odometer ran further than the road explains, for the whole
   * fleet in one read. `to` is exclusive; the period is at most 31 days.
   */
  getFleetOdometerVariance: async ({ from, to }, signal) =>
    parseSafe(
      'OdometerVarianceSchema',
      () => import('../schemas/odometerVariance.schema.js'),
      await get('/api/vehicle-profile/fleet/odometer-variance', { from, to }, signal),
    ),

  /**
   * The whole vehicle screen in one read: profile, health and overview.
   * Answers 404 until the backend has the route; the page then falls back to
   * the separate calls.
   */
  getVehicleScreen: (registrationNumber, signal) =>
    get(`/api/vehicle-profile/${encodeURIComponent(registrationNumber)}/screen`, {}, signal),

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

  /** Detected trips (plant → plant) for one vehicle. */
  getAutoTrips: (params = {}, signal) => get('/api/auto-trips', params, signal),

  /** Warehouse-to-warehouse cycles for one vehicle; the OPEN one is the truck's live cycle. */
  getVehicleTours: (params = {}, signal) => get('/api/vehicle-tours', params, signal),

  /** Tyre set status for one vehicle: km run, ₹/km, life used, projected replacement. */
  getVehicleTelemetry: (reg, signal) =>
    get(`/api/vehicle-profile/${encodeURIComponent(reg)}/telemetry`, {}, signal),

  getTyreStatus: (params = {}, signal) => get('/api/tyres/status', params, signal),

  /** Service centres near a position, costed by our road engine (lat/lng required). */
  getServiceCentres: (params = {}, signal) => get('/api/service-centres/recommend', params, signal),
};

export default FleetDataService;
