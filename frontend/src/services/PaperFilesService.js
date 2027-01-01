import apiClient from '../utils/axiosConfig';
import ApiError from '../errors/ApiError';
import { parseSafe } from '../schemas/validate.js';

const schemas = () => import('../schemas/paperFiles.schema.js');

const call = async (request) => {
  try {
    return (await request).data;
  } catch (error) {
    throw ApiError.from(error);
  }
};

const link = async (request) => parseSafe('paperLinkSchema', schemas, (await call(request))?.data);

/** The papers of vehicles and employees: who has what, and a link to one file. */
export const PaperFilesService = {
  /** @returns {Promise<{ url, fileName, mimeType, expiresInSeconds }>} inline = open, not save */
  vehiclePaperLink: (vehicleId, docId, { side, inline } = {}) =>
    link(
      apiClient.get(`/api/vehicles/${vehicleId}/documents/${docId}/download`, {
        params: { side, inline },
      }),
    ),

  employeePaperLink: (docId, { inline } = {}) =>
    link(apiClient.get(`/api/documents/${docId}/download`, { params: { inline } })),

  /** A person looked at the paper and says it is right, or takes that back. */
  setVehiclePaperChecked: async (vehicleId, docId, isVerified) =>
    (
      await call(
        apiClient.patch(`/api/vehicles/${vehicleId}/documents/${docId}/verify`, { isVerified }),
      )
    )?.data,

  /** Every employee with the state of their licence, Aadhaar and PAN. No links, no numbers. */
  listEmployeePapers: async ({ signal } = {}) =>
    parseSafe(
      'employeePapersSchema',
      schemas,
      await call(apiClient.get('/api/documents/employees', { signal })),
    ),
};
