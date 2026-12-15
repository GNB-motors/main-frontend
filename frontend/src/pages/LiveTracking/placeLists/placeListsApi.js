import apiClient from '../../../utils/axiosConfig';

/**
 * placeListsApi — the org's saved place lists, over HTTP.
 *
 * Every answer is `{ status: 'success', data }`, so the wrapper below hands
 * the caller the data itself.
 */

const BASE = '/api/place-lists';

const unwrap = (response) => response?.data?.data ?? response?.data ?? null;

export const placeListsApi = {
  /** Every list the org owns, each with its items. */
  async list() {
    const rows = unwrap(await apiClient.get(BASE));
    return Array.isArray(rows) ? rows : [];
  },

  /** A new list. The server answers 409 when the name is taken. */
  async create({ name, color } = {}) {
    return unwrap(await apiClient.post(BASE, { name, color }));
  },

  /** A list renamed or recoloured. */
  async update(id, { name, color } = {}) {
    return unwrap(await apiClient.patch(`${BASE}/${id}`, { name, color }));
  },

  /** A list removed altogether. */
  async remove(id) {
    await apiClient.delete(`${BASE}/${id}`);
  },

  /** A place saved into a list. Saving the same spot again changes nothing. */
  async addItem(id, item) {
    return unwrap(await apiClient.post(`${BASE}/${id}/items`, item));
  },

  /** A place taken back out of a list. */
  async removeItem(id, itemId) {
    return unwrap(await apiClient.delete(`${BASE}/${id}/items/${itemId}`));
  },
};

export default placeListsApi;
