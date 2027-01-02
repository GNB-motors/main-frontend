import apiClient from '../utils/axiosConfig';
import ApiError from '../errors/ApiError';
import { parseSafe } from '../schemas/validate.js';

const schemas = () => import('../schemas/compliance.schema.js');

const call = async (request) => {
  try {
    return (await request).data;
  } catch (error) {
    throw ApiError.from(error);
  }
};

/** Until when the trucks and their drivers may run, and the facts people type about it. */
export const ComplianceService = {
  /** Who drives which truck now, with the licence. Only trucks that have a driver are listed. */
  listTruckDrivers: async ({ signal } = {}) =>
    (
      await parseSafe(
        'truckDriversSchema',
        schemas,
        await call(apiClient.get('/api/compliance/trucks', { signal })),
      )
    ).data,

  /** Licence number, date of birth and expiry of one employee. The server logs who asked. */
  getLicence: async (employeeId, { signal } = {}) =>
    parseSafe(
      'employeeLicenceSchema',
      schemas,
      (await call(apiClient.get(`/api/compliance/drivers/${employeeId}`, { signal })))?.data,
    ),

  /** @param {{licenseNumber?, dateOfBirth?, licenseExpiryDate?}} changes only what changed */
  saveLicence: async (employeeId, changes) =>
    parseSafe(
      'employeeLicenceSchema',
      schemas,
      (await call(apiClient.put(`/api/compliance/drivers/${employeeId}`, changes)))?.data,
    ),

  /** @param {string|null} expiryDate YYYY-MM-DD, or null to clear it */
  savePaperDate: async (vehicleId, docType, expiryDate) =>
    parseSafe(
      'paperDateSchema',
      schemas,
      (
        await call(
          apiClient.put(`/api/compliance/vehicles/${vehicleId}/papers/${docType}`, { expiryDate }),
        )
      )?.data,
    ),

  /** With `dryRun` the answer says what would change and nothing is saved. */
  importDrivers: async (rows, { dryRun }) =>
    parseSafe(
      'importResultSchema',
      schemas,
      (await call(apiClient.post('/api/compliance/import/drivers', { rows, dryRun })))?.data,
    ),

  importVehicles: async (rows, { dryRun }) =>
    parseSafe(
      'importResultSchema',
      schemas,
      (await call(apiClient.post('/api/compliance/import/vehicles', { rows, dryRun })))?.data,
    ),
};
