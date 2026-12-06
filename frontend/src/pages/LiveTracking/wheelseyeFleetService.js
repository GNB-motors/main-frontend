import apiClient from '../../utils/axiosConfig';

/**
 * POST api/extension/wheelseye/add-to-fleet — add one WheelsEye truck to the
 * Vehicles list by its plate. WheelsEye never sends a chassis number, so the
 * plate is all the backend needs; it only accepts plates of the caller's own
 * WheelsEye trucks. Idempotent: { status: 'skipped', reason: 'already_in_fleet' }.
 */
export async function addWheelseyeTruckToVehicles(registrationNumber, { signal } = {}) {
  const res = await apiClient.post(
    '/api/extension/wheelseye/add-to-fleet',
    { registrationNumber },
    { signal },
  );
  return res.data?.data || {};
}
