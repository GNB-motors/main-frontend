import apiClient from '../utils/axiosConfig';

const base = '/api/fleet-view/bills';
const capturePath = (id) => `${base}/${encodeURIComponent(id)}`;

export const uploadBillPhoto = async ({ body, clientId, signal } = {}) => {
  const res = await apiClient.post(`${base}/captures`, body, {
    signal, headers: { 'Idempotency-Key': clientId },
  });
  return res.data?.data?.capture;
};
export const listBillCaptures = async ({ status, page = 1, limit = 50, signal } = {}) => {
  const res = await apiClient.get(base, { params: { status, page, limit }, signal });
  return res.data?.data;
};
export const getBillSuggestion = async (captureId, { signal } = {}) => {
  const res = await apiClient.get(`${capturePath(captureId)}/suggestion`, { signal });
  return res.data?.data;
};
export const getBillPage = async (captureId, index = 0, { signal } = {}) => {
  const res = await apiClient.get(`${capturePath(captureId)}/pages/${index}`, { signal, responseType: 'blob' });
  return res.data;
};
export const saveBillLinks = async (links) => {
  const res = await apiClient.post(`${base}/confirmations`, { links });
  return res.data?.data;
};
export const editBillLink = async (captureId, body) => {
  const res = await apiClient.patch(`${capturePath(captureId)}/link`, body);
  return res.data?.data;
};
export const getBillLinkHistory = async (captureId, { signal } = {}) => {
  const res = await apiClient.get(`${capturePath(captureId)}/history`, { signal });
  return res.data?.data;
};

export default { uploadBillPhoto, listBillCaptures, getBillSuggestion, getBillPage, saveBillLinks, editBillLink, getBillLinkHistory };
