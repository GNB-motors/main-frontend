import apiClient from '../../utils/axiosConfig';
import { getVehicleList } from '../../services/vehicleListService';
import ApiError from '../../errors/ApiError';

/**
 * Service for the Driving DNA (mini) surface (feature #3). Same OWNER/MANAGER +
 * per-org feature-flag gate as the other Kaaran surfaces, enforced server-side.
 */
export const DrivingDnaService = {
  getFairReport: async (kind, id, params = {}, signal) => {
    try {
      const res = await apiClient.get(
        `/api/driving-dna/fair/${kind === 'vehicle' ? 'vehicles' : 'drivers'}/${encodeURIComponent(id)}`,
        { params, signal },
      );
      return res.data?.data ?? res.data;
    } catch (error) {
      throw ApiError.from(error);
    }
  },
  /** Every driver or truck of the window, each scored against its own peers. */
  getFairList: async (kind, params = {}, signal) => {
    try {
      const res = await apiClient.get(
        `/api/driving-dna/fair/${kind === 'vehicle' ? 'vehicles' : 'drivers'}`,
        { params, signal },
      );
      return res.data?.data ?? res.data;
    } catch (error) {
      throw ApiError.from(error);
    }
  },
  getSubjects: async (kind, signal) => {
    if (kind === 'vehicle')
      return (await getVehicleList({ signal }))
        .filter((v) => v._id || v.id)
        .map((v) => ({
          id: String(v._id || v.id),
          name: v.registrationNumber || 'Truck not named',
        }));
    try {
      const rows = [];
      let page = 1;
      let more = true;
      while (more) {
        const res = await apiClient.get('/api/employees', {
          params: { role: 'DRIVER', page, limit: 200 },
          signal,
        });
        const items = Array.isArray(res.data?.data) ? res.data.data : [];
        rows.push(...items);
        more =
          res.data?.meta?.totalPages != null
            ? page < res.data.meta.totalPages
            : items.length === 200;
        page += 1;
        if (!items.length) break;
      }
      return rows
        .filter((d) => d._id || d.id)
        .map((d) => ({
          id: String(d._id || d.id),
          name: d.name || [d.firstName, d.lastName].filter(Boolean).join(' ') || 'Driver not named',
        }));
    } catch (error) {
      throw ApiError.from(error);
    }
  },
  /**
   * @param {object} params - { limit }
   */
  getProfiles: async (params = {}, signal) => {
    try {
      const response = await apiClient.get('/api/driving-dna', { params, signal });
      return response.data || {};
    } catch (error) {
      if (error?.code === 'ERR_CANCELED') throw error;
      throw ApiError.from(error);
    }
  },
};
