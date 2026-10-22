import apiClient from '../utils/axiosConfig';
import ApiError from '../errors/ApiError';

/**
 * Predictive ETA (features plan §3).
 *
 * These are the reads that finally make ETA v2 non-dark: the Live page's detail
 * rail and the trip page both call `getVehicleEta`, which returns a PREDICTION
 * with its confidence and its evidence — or a worded reason why there is none.
 *
 * There is deliberately no client-side default speed and no client-side
 * fallback time. The backend is the only place that knows how long a road takes,
 * and it only ever answers with a number it has measured.
 */
export const PredictiveEtaService = {
  /**
   * Predicted arrival for one vehicle.
   *
   * @param {string} registrationNumber - the plate, as the fleet typed it
   * @param {object} params - { vehicleId }
   * @returns {Promise<object>} {
   *   status: 'MEASURED' | 'NO_DESTINATION' | 'NO_CORRIDOR' | 'NOT_ENOUGH_EVIDENCE' | 'DISABLED',
   *   predictedArrivalAt, predictedRemainingHours, bandStartAt, bandEndAt,
   *   destination: { prediction: { siteId, name }, confidence, basis, evidence },
   *   corridor, legs, confidence: { level, parts }, reason
   * }
   */
  getVehicleEta: async (registrationNumber, params = {}, { signal } = {}) => {
    try {
      const response = await apiClient.get(
        `/api/predictive-eta/vehicle/${encodeURIComponent(String(registrationNumber || '').toUpperCase())}`,
        { params, signal },
      );
      return response.data?.data ?? {};
    } catch (error) {
      throw ApiError.from(error);
    }
  },

  /**
   * What we last MEASURED on one lane, and over which span.
   *
   * @param {string} originSiteId
   * @param {string} destinationSiteId
   * @returns {Promise<object|null>} the calibration row, or null
   */
  getLaneCalibration: async (originSiteId, destinationSiteId, { signal } = {}) => {
    try {
      const response = await apiClient.get('/api/predictive-eta/calibration', {
        params: { originSiteId, destinationSiteId },
        signal,
      });
      return response.data?.data ?? null;
    } catch (error) {
      throw ApiError.from(error);
    }
  },

  /**
   * The measured per-(road class, load state) speeds this org's ETA legs use.
   * @returns {Promise<{ records: Array }>}
   */
  getSpeeds: async (params = {}, { signal } = {}) => {
    try {
      const response = await apiClient.get('/api/predictive-eta/speeds', { params, signal });
      return response.data?.data ?? { records: [] };
    } catch (error) {
      throw ApiError.from(error);
    }
  },
};

export default PredictiveEtaService;