import axios from 'axios';
import apiClient from '../utils/axiosConfig';
import { parseSafe } from '../schemas/validate.js';

const schemas = () => import('../schemas/share.schema.js');

/**
 * Reusable "document-style" share links.
 *
 * A share link is an unguessable token scoped to ONE backend resource. Anyone
 * with the link can view only that resource, with no login, until it expires or
 * is revoked. This service is intentionally resource-agnostic so any feature
 * (a vehicle's live location today; a trip, a report, a POD tomorrow) can mint
 * links by passing its own `resourceType` + `resource` pointer.
 *
 * Authed calls (create/list/revoke) go through the normal `apiClient`.
 * Public reads go through a bare, token-less axios instance so an anonymous
 * viewer and a logged-in operator hit the same endpoint identically.
 */
const publicClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  timeout: 20000,
});

export const ShareService = {
  /**
   * Create (or reuse) a share link for one resource.
   * @param {{ resourceType: string, resource: object, label?: string, ttlDays?: number, options?: object }} params
   *   options for a truck: { mode: 'LIVE' | 'BOTH' | 'TRAIL', trailHours?, from?, to? }
   * @returns {Promise<{ token, url, options, expiresAt, sharedBy, trailHasPoints }>}
   */
  createShareLink: async ({ resourceType, resource, label, ttlDays, options }) => {
    const { data } = await apiClient.post('/api/share', {
      resourceType,
      resource,
      label,
      ttlDays,
      options,
    });
    return parseSafe('shareLinkSchema', schemas, data?.data || {});
  },

  /** The caller org's share links; `active: true` keeps the ones that still open. */
  listShareLinks: async (params = {}, { signal } = {}) => {
    const { data } = await apiClient.get('/api/share', { params, signal });
    return parseSafe('shareLinksSchema', schemas, data?.data?.records || []);
  },

  /** Revoke a share link by token. */
  revokeShareLink: async (token) => {
    const { data } = await apiClient.delete(`/api/share/${encodeURIComponent(token)}`);
    return data?.data || {};
  },

  /** PUBLIC: resolve a token to its single resource's projection (no auth). */
  getPublicShare: async (token, { signal } = {}) => {
    const { data } = await publicClient.get(`/api/public/share/${encodeURIComponent(token)}`, {
      signal,
    });
    return parseSafe('publicShareSchema', schemas, data?.data || {});
  },

  /** PUBLIC: trail for a vehicle_location share (no auth). */
  getPublicShareTrail: async (token, { hours, signal } = {}) => {
    const { data } = await publicClient.get(
      `/api/public/share/${encodeURIComponent(token)}/trail`,
      { params: hours ? { hours } : {}, signal },
    );
    return data?.data || {};
  },
};

export default ShareService;
