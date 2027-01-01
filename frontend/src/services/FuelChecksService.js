import apiClient from '../utils/axiosConfig';
import { parseSafe } from '../schemas/validate.js';

const BASE = '/api/fuel-integrity';
const schemas = () => import('../schemas/fuelChecks.schema.js');

const known = (params) =>
  Object.fromEntries(Object.entries(params).filter(([, value]) => value != null && value !== ''));

/**
 * Every drop of diesel in a period with its result, the trucks that could be
 * checked and what the others are missing. `from` and `to` are IST days
 * (YYYY-MM-DD), both included.
 */
export async function getFuelChecks({ signal, ...query } = {}) {
  const response = await apiClient.get(`${BASE}/fuel-checks`, { params: known(query), signal });
  return parseSafe('fuelChecksSchema', schemas, response.data?.data ?? null);
}

/** The fleet's own places to watch, with the period's drops at each. */
export async function getWatchPlaces({ signal, ...query } = {}) {
  const response = await apiClient.get(`${BASE}/watch-places`, { params: known(query), signal });
  return parseSafe('watchPlacesSchema', schemas, response.data?.data ?? null);
}

/** One case with the tank levels around the drop. */
export async function getFuelCase(caseId, { signal } = {}) {
  const response = await apiClient.get(`${BASE}/theft-cases/${encodeURIComponent(caseId)}`, {
    signal,
  });
  return parseSafe('fuelCaseSchema', schemas, response.data?.data ?? null);
}

/** The owner's answer: THEFT, NOT_THEFT or MECHANIC. */
export async function answerFuelCase(caseId, answer, { signal } = {}) {
  const response = await apiClient.post(
    `${BASE}/theft-cases/${encodeURIComponent(caseId)}/answer`,
    { answer },
    { signal },
  );
  return response.data?.data ?? null;
}
