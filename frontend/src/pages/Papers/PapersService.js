import apiClient from '../../utils/axiosConfig';
import { ApiError } from '../../errors/ApiError';
import { newIdempotencyKey } from '../../utils/idempotencyKey';
import { parseWith } from '../../schemas/validate.js';

const BASE = '/api/ops/v1';

/**
 * The papers contract (build plan I-5) in ONE place.
 *
 * Every path, method, body and returned field of the papers board and the
 * eTP autopilot lives here, so a change on the server is a change in this
 * file and nowhere else. The pages read the normalised shapes below and
 * never look at a raw response.
 */
export const PAPERS_CONTRACT = {
  board: {
    method: 'get',
    path: '/papers',
    query: ['kind', 'state', 'branchId'],
    returns: '{ items: [Item], counts: { AT_RISK, ON_TRACK, EXPIRED, ACTED }, asOf }',
    item:
      '{ id, kind, state, rung, deadlineAt, vehicleReg, loadId, paper: { number, label },' +
      ' eta: { status, p50At, p90At, reason }, autopilot: { started, reason },' +
      ' actions: [{ code, label, method, path, url }], why }',
  },
  history: {
    method: 'get',
    path: (id) => `/papers/${encodeURIComponent(id)}/history`,
    returns: '{ events: [{ at, type, rung, channel, to, text }] }',
  },
  autopilot: {
    method: 'get',
    path: '/etp/autopilot',
    returns:
      '{ loggedIn, sessions: [{ userName, state, lastSeenAt, installId }], jobs: { queued, lastDoneAt } }',
  },
  markExtended: {
    method: 'post',
    path: (loadId, passId) =>
      `/etp/passes/${encodeURIComponent(loadId)}/${encodeURIComponent(passId)}/extended`,
    body: '{ newValidUpto }',
    returns: '{ pass }',
  },
  verifyPass: {
    method: 'post',
    path: (loadId, passId) =>
      `/etp/passes/${encodeURIComponent(loadId)}/${encodeURIComponent(passId)}/verify`,
    body: '{}',
    returns: '{ jobId }',
  },
  ladder: {
    method: 'get',
    path: '/papers/settings',
    returns: '{ expiryLadderMinutes: [n, n, n], rejectLadderHours: [n, n, n] }',
    // The ladder lives on the organisation (Organization.paperSettings). The
    // pinned contract (I-5) names no endpoint for it yet — this path is the
    // one line to change when the backend names it.
    note: 'not in the pinned contract (I-5) — see F1 lane report',
  },
  saveLadder: {
    method: 'put',
    path: '/papers/settings',
    body: '{ expiryLadderMinutes, rejectLadderHours }',
    note: 'not in the pinned contract (I-5) — see F1 lane report',
  },
};

/** The ladder the backend ships as the default (plan: 90/45/15 min, 24/6/1 h). */
export const DEFAULT_LADDER = Object.freeze({
  expiryLadderMinutes: [90, 45, 15],
  rejectLadderHours: [24, 6, 1],
});

const payloadOf = (response) => response?.data?.data ?? response?.data ?? {};

const request = async (contract, { args = [], params, body, signal } = {}) => {
  try {
    const path = typeof contract.path === 'function' ? contract.path(...args) : contract.path;
    const config = {};
    if (params) config.params = params;
    if (body !== undefined) config.data = body;
    if (signal) config.signal = signal;
    const method = (contract.method || 'get').toLowerCase();
    // The ops router refuses a write without a key, so a retried click cannot apply twice.
    if (method !== 'get') config.headers = { 'Idempotency-Key': newIdempotencyKey() };
    const response = await apiClient.request({
      url: `${BASE}${path}`,
      method,
      ...config,
    });
    return payloadOf(response);
  } catch (error) {
    if (error?.code === 'ERR_CANCELED' || error?.name === 'CanceledError') throw error;
    throw ApiError.from(error);
  }
};

const importPapersSchemas = () => import('../../schemas/papers.schema.js');

/**
 * Parse a response with its zod schema before a normaliser sees it (rule 10).
 * A shape we do not understand is a typed failure, never a raw ZodError on
 * the page — the schemas are lenient, so only a truly wrong answer fails.
 */
const parsePapers = async (exportName, data) => {
  try {
    return await parseWith(exportName, importPapersSchemas, data);
  } catch (error) {
    throw ApiError.from(error, 'The papers API sent a shape the page does not understand.');
  }
};

/** One paper of the board, in the shape the page draws. */
export function normalisePaper(raw) {
  const item = raw || {};
  const eta = item.eta || {};
  const autopilot = item.autopilot || {};
  const paper = item.paper || {};
  return {
    id: item.id || '',
    kind: item.kind || '',
    state: item.state || '',
    rung: Number(item.rung ?? 0),
    deadlineAt: item.deadlineAt || null,
    vehicleReg: item.vehicleReg || '',
    loadId: item.loadId || '',
    number: paper.number || '',
    label: paper.label || '',
    eta: {
      status: eta.status || 'UNKNOWN',
      p50At: eta.p50At || null,
      p90At: eta.p90At || null,
      reason: eta.reason || '',
    },
    autopilot: {
      started: Boolean(autopilot.started),
      reason: autopilot.reason || '',
    },
    actions: (item.actions || []).map((action) => ({
      code: action.code || '',
      label: action.label || '',
      method: action.method || 'POST',
      path: action.path || '',
      url: action.url || '',
    })),
    why: item.why || '',
  };
}

/** One rung of the ladder, as it was sent. */
export function normaliseEvent(raw) {
  const event = raw || {};
  return {
    at: event.at || null,
    type: event.type || '',
    rung: Number(event.rung ?? 0),
    channel: event.channel || '',
    to: event.to || '',
    text: event.text || '',
  };
}

/**
 * The board. `kind`, `state` and `branchId` are the filters of the page; the
 * server counts the rest.
 */
export async function fetchBoard(filters = {}, signal) {
  const params = {};
  (PAPERS_CONTRACT.board.query || []).forEach((key) => {
    if (filters[key] !== undefined && filters[key] !== null && filters[key] !== '') {
      params[key] = filters[key];
    }
  });
  const data = await request(PAPERS_CONTRACT.board, { params, signal });
  const board = await parsePapers('papersBoardSchema', data);
  return {
    items: (board.items || []).map(normalisePaper),
    counts: {
      AT_RISK: 0,
      ON_TRACK: 0,
      EXPIRED: 0,
      ACTED: 0,
      ...(board.counts || {}),
    },
    asOf: board.asOf || null,
  };
}

/**
 * The whole board, with every paper that needs a person on it.
 *
 * The server answers with its 200 oldest end times and keeps the papers that are
 * over, so in time those fill the answer and a paper at risk today falls off it.
 * The ones at risk are therefore asked for on their own as well.
 */
export async function fetchWholeBoard(filters = {}, signal) {
  const [board, atRisk] = await Promise.all([
    fetchBoard(filters, signal),
    fetchBoard({ ...filters, state: 'AT_RISK' }, signal),
  ]);
  const byId = new Map([...board.items, ...atRisk.items].map((item) => [item.id, item]));
  return { items: [...byId.values()], asOf: board.asOf };
}

/** Everything that happened to one paper: which rung went to whom, and when. */
export async function fetchHistory(id, signal) {
  const data = await request(PAPERS_CONTRACT.history, { args: [id], signal });
  const history = await parsePapers('papersHistorySchema', data);
  return { events: (history.events || []).map(normaliseEvent) };
}

/** Is an eKhanij-capable PC logged in right now? */
export async function fetchAutopilot(signal) {
  const data = await request(PAPERS_CONTRACT.autopilot, { signal });
  return {
    loggedIn: Boolean(data.loggedIn),
    sessions: (data.sessions || []).map((session) => ({
      userName: session.userName || '',
      state: session.state || '',
      lastSeenAt: session.lastSeenAt || null,
      installId: session.installId || '',
    })),
    jobs: {
      queued: Number(data.jobs?.queued || 0),
      lastDoneAt: data.jobs?.lastDoneAt || null,
    },
  };
}

/**
 * Run one action of the board. The board sends the path, so the page does not
 * have to know whether the action is an eTP extension, an e-way bill
 * extension, an acceptance or a rejection.
 */
export async function runAction(action, body) {
  if (!action?.path) return { status: 'NO_PATH', message: 'This action has no path.' };
  const path = action.path.startsWith('/api/') ? action.path : `${BASE}${action.path}`;
  try {
    const method = (action.method || 'POST').toLowerCase();
    const response = await apiClient.request({
      url: path,
      method,
      ...(body !== undefined ? { data: body } : {}),
      ...(method !== 'get' ? { headers: { 'Idempotency-Key': newIdempotencyKey() } } : {}),
    });
    return payloadOf(response);
  } catch (error) {
    if (error?.code === 'ERR_CANCELED' || error?.name === 'CanceledError') throw error;
    throw ApiError.from(error);
  }
}

/** The minutes before the end at which the ladder rings. */
export async function fetchLadder(signal) {
  const data = await request(PAPERS_CONTRACT.ladder, { signal });
  const minutes = Array.isArray(data.expiryLadderMinutes) ? data.expiryLadderMinutes : [];
  const hours = Array.isArray(data.rejectLadderHours) ? data.rejectLadderHours : [];
  return {
    expiryLadderMinutes:
      minutes.length === 3 ? minutes.map(Number) : [...DEFAULT_LADDER.expiryLadderMinutes],
    rejectLadderHours:
      hours.length === 3 ? hours.map(Number) : [...DEFAULT_LADDER.rejectLadderHours],
    fromServer: minutes.length === 3 && hours.length === 3,
  };
}

/** Save the ladder minutes. */
export async function saveLadder(ladder) {
  return request(PAPERS_CONTRACT.saveLadder, {
    body: {
      expiryLadderMinutes: ladder.expiryLadderMinutes.map(Number),
      rejectLadderHours: ladder.rejectLadderHours.map(Number),
    },
  });
}

export const PapersApi = {
  board: fetchBoard,
  wholeBoard: fetchWholeBoard,
  history: fetchHistory,
  autopilot: fetchAutopilot,
  runAction,
  ladder: fetchLadder,
  saveLadder,
  markExtended: (loadId, passId, newValidUpto) =>
    request(PAPERS_CONTRACT.markExtended, { args: [loadId, passId], body: { newValidUpto } }),
  verifyPass: (loadId, passId) =>
    request(PAPERS_CONTRACT.verifyPass, { args: [loadId, passId], body: {} }),
};

export default PapersApi;
