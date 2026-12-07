/**
 * The two calls the Trip details page makes outside /api/ops/v1:
 *  - the ERP party list, so a freight payer can be a Party and its rate card
 *    resolved (a 404 means the ERP masters are off for the org; the form then
 *    takes a typed name only);
 *  - the PUT of a document file to the presigned URL POST /loads/:id/documents
 *    returns (straight to storage, not through the API).
 */
import apiClient from '../../../utils/axiosConfig';
import ApiError from '../../../errors/ApiError';

async function listParties(params = {}, signal) {
  try {
    const response = await apiClient.get('/api/erp/masters/parties', { params, signal });
    const data = response.data?.data ?? response.data ?? [];
    return Array.isArray(data) ? data : [];
  } catch (error) {
    if (error?.name === 'CanceledError') throw error;
    throw ApiError.from(error);
  }
}

async function putFile(upload, file, signal) {
  const response = await fetch(upload.url, {
    method: upload.method || 'PUT',
    headers: { 'Content-Type': file.type || 'application/octet-stream', ...(upload.headers || {}) },
    body: file,
    signal,
  });
  if (!response.ok) {
    throw new ApiError(`The file did not upload (storage answered ${response.status}).`, {
      status: response.status,
    });
  }
  return { fileKey: upload.fileKey || null };
}

const TripDetailService = { listParties, putFile };

export default TripDetailService;
