import apiClient from '../utils/axiosConfig';
import ApiError from '../errors/ApiError';
import { parseSafe } from '../schemas/validate.js';

/**
 * MileageRollupService — reads THE ONE fleet-mileage rollup (plan item 10).
 *
 * Nothing here computes a mileage number. `ours` (the provider-aware tile feed)
 * and `truth` (the nightly odometer reconciliation) arrive as two independent
 * measurements and are never averaged into one "best" figure by this file or
 * by the page that renders it.
 */
const schema = () => import('../schemas/mileageRollup.schema.js');

export const MileageRollupService = {
  /** The whole org over a window. `days` is a viewing window, not a threshold. */
  async getRollup({ days, signal } = {}) {
    try {
      const res = await apiClient.get('/api/mileage-rollup', {
        params: days ? { days } : undefined,
        signal,
      });
      return parseSafe('mileageRollupSchema', schema, res?.data?.data ?? null);
    } catch (error) {
      if (error?.code === 'ERR_CANCELED') throw error;
      throw ApiError.from(error);
    }
  },

  /** One plate over a window. `data` is null when the vehicle has no history. */
  async getVehicleMileage(registrationNumber, { days, signal } = {}) {
    try {
      const res = await apiClient.get(
        `/api/mileage-rollup/${encodeURIComponent(registrationNumber)}`,
        { params: days ? { days } : undefined, signal },
      );
      return parseSafe('vehicleMileageSchema', schema, res?.data?.data ?? null);
    } catch (error) {
      if (error?.code === 'ERR_CANCELED') throw error;
      throw ApiError.from(error);
    }
  },
};

export default MileageRollupService;