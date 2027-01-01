import apiClient from '../../utils/axiosConfig';
import { ApiError } from '../../errors/ApiError';
import { newIdempotencyKey } from '../../utils/idempotencyKey';
import { parseWith } from '../../schemas/validate.js';

const BASE = '/api/ops/v1';

/**
 * The GST contract (build plan I-5, lane B5) in ONE place: the paths, the
 * methods, the bodies and the fields that come back. The e-way bill actions
 * live here too — they are calls on the GST network, not on our own data.
 *
 * The words a status reads as are here as well, because a status nobody can
 * read is a status nobody can act on.
 */
export const GST_CONTRACT = {
  position: {
    method: 'get',
    path: '/gst/position',
    query: ['month'],
    returns:
      '{ month, fy, option, output: { gst, taxable, bills }, credit: { eligible, ineligible, bills },' +
      ' carriedIn, cashToPay, carriedOut, keepPer100,' +
      ' whatIf5: { yourGstAt5, creditLost, netDifference, why }, dueDate,' +
      ' untaxedBills: { count, before }, notes: [String], asOf }',
  },
  rows: {
    method: 'get',
    path: '/gst/position/rows',
    query: ['month', 'side'],
    returns: '{ rows: [{ ref, date, party, taxable, gst, counts, why }] }',
  },
  settings: {
    method: 'get',
    path: '/gst/settings',
    returns: '{ gtaOptions: [{ fy, option }] }',
  },
  saveSettings: {
    method: 'put',
    path: '/gst/settings',
    body: '{ gtaOptions: [{ fy, option }] }',
    returns: '{ gtaOptions }',
  },
  extendEwb: {
    method: 'post',
    path: (id) => `/gst/ewbs/${encodeURIComponent(id)}/extend`,
    body: '{}',
    returns:
      '{ status: OK|FAILED|OUTSIDE_WINDOW|NOT_TRANSPORTER|NO_CREDENTIALS, newValidUpto, message }',
  },
  rejectEwb: {
    method: 'post',
    path: (id) => `/gst/ewbs/${encodeURIComponent(id)}/reject`,
    body: '{ reason }',
    returns: '{ status: OK|FAILED|WINDOW_CLOSED|NOT_ALLOWED, message }',
  },
  acceptEwb: {
    method: 'post',
    path: (id) => `/gst/ewbs/${encodeURIComponent(id)}/accept`,
    body: '{}',
    returns: '{ status: ACCEPTED }',
  },
  testAuth: {
    method: 'post',
    path: (branchId) => `/gst/branches/${encodeURIComponent(branchId)}/test-auth`,
    body: '{}',
    returns: '{ ok, message, kind? }',
  },
};

/** The GTA option of a financial year, in the owner's words (design §6.6). */
export const GST_OPTION_LABELS = Object.freeze({
  FCM_18: '18 % with input tax credit',
  FCM_5: '5 % without input tax credit',
  NOT_OPTED: '5 % under reverse charge — the customer pays',
  NOT_DECLARED: 'not declared yet',
});

/** What each answer of the portal reads as on the screen. */
export const EXTEND_STATUS_WORDS = Object.freeze({
  OK: 'Extended — the paper now ends later.',
  FAILED: 'The portal refused the extension.',
  OUTSIDE_WINDOW:
    'Too late or too early to extend — the window runs from 8 h before to 8 h after the end.',
  NOT_TRANSPORTER: 'You are not the transporter on this bill, so you cannot extend it.',
  NO_CREDENTIALS: 'No e-way bill portal login for this location yet.',
});

export const REJECT_STATUS_WORDS = Object.freeze({
  OK: 'Rejected — the bill is on record as refused.',
  FAILED: 'The portal refused the rejection.',
  WINDOW_CLOSED: 'The 72-hour window is closed, so this bill is deemed accepted.',
  NOT_ALLOWED: 'You cannot reject this bill — the generator of a bill never can.',
});

export const ACCEPT_STATUS_WORDS = Object.freeze({
  ACCEPTED: 'Accepted — the 72-hour window is closed.',
});

/** The status word of a call, with the server's own message kept beside it. */
export function statusText(status, message, words = EXTEND_STATUS_WORDS) {
  const known = words[status];
  const server = String(message || '').trim();
  if (known && server) return `${known} ${server}`;
  return known || server || 'Done.';
}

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

const importGstSchemas = () => import('../../schemas/gstPosition.schema.js');

/**
 * Parse a response with its zod schema before a normaliser sees it (rule 10).
 * A shape we do not understand is a typed failure, never a raw ZodError on
 * the page — the schema is lenient, so only a truly wrong answer fails.
 */
const parseGst = async (exportName, data) => {
  try {
    return await parseWith(exportName, importGstSchemas, data);
  } catch (error) {
    throw ApiError.from(error, 'The GST API sent a shape the page does not understand.');
  }
};

/** The live position of one month, in the shape the page draws. */
export function normalisePosition(raw) {
  const data = raw || {};
  const output = data.output || {};
  const credit = data.credit || {};
  const whatIf5 = data.whatIf5 || {};
  const untaxed = data.untaxedBills || {};
  return {
    month: data.month || '',
    fy: data.fy || '',
    option: data.option || '',
    output: {
      gst: Number(output.gst || 0),
      taxable: Number(output.taxable || 0),
      bills: Number(output.bills || 0),
    },
    credit: {
      eligible: Number(credit.eligible || 0),
      ineligible: Number(credit.ineligible || 0),
      bills: Number(credit.bills || 0),
    },
    carriedIn: Number(data.carriedIn || 0),
    cashToPay: Number(data.cashToPay || 0),
    carriedOut: Number(data.carriedOut || 0),
    keepPer100: Number(data.keepPer100 || 0),
    whatIf5: {
      yourGstAt5: Number(whatIf5.yourGstAt5 || 0),
      creditLost: Number(whatIf5.creditLost || 0),
      netDifference: Number(whatIf5.netDifference || 0),
      why: whatIf5.why || '',
    },
    dueDate: data.dueDate || null,
    untaxedBills: {
      count: Number(untaxed.count || 0),
      before: untaxed.before || null,
    },
    notes: Array.isArray(data.notes) ? data.notes.filter(Boolean) : [],
    asOf: data.asOf || null,
  };
}

/** One bill behind a number, in the shape the rows table draws. */
export function normaliseRow(raw) {
  const row = raw || {};
  return {
    ref: row.ref || '',
    date: row.date || null,
    party: row.party || '',
    taxable: Number(row.taxable || 0),
    gst: Number(row.gst || 0),
    counts: row.counts || {},
    why: row.why || '',
  };
}

/** The live position of a month. `month` is `YYYY-MM`. */
export async function fetchPosition(month, signal) {
  const data = await request(GST_CONTRACT.position, { params: { month }, signal });
  const position = await parseGst('gstPositionSchema', data);
  return normalisePosition(position);
}

/** The bills behind one of the numbers. `side` is `output` or `credit`. */
export async function fetchRows({ month, side }, signal) {
  const data = await request(GST_CONTRACT.rows, { params: { month, side }, signal });
  return { rows: (data.rows || []).map(normaliseRow) };
}

/** The GTA option chosen for each financial year. */
export async function fetchSettings(signal) {
  const data = await request(GST_CONTRACT.settings, { signal });
  return {
    gtaOptions: (data.gtaOptions || []).map((entry) => ({
      fy: entry.fy || '',
      option: entry.option || '',
    })),
  };
}

/** Declare the GTA option for a financial year. */
export async function saveSettings(gtaOptions) {
  const data = await request(GST_CONTRACT.saveSettings, {
    body: { gtaOptions: gtaOptions.map((entry) => ({ fy: entry.fy, option: entry.option })) },
  });
  return {
    gtaOptions: (data.gtaOptions || []).map((entry) => ({
      fy: entry.fy || '',
      option: entry.option || '',
    })),
  };
}

/**
 * Extend one e-way bill. The window, the role and the credentials are the
 * server's call; we only ask. The answer comes back in words.
 */
export async function extendEwb(id) {
  const data = await request(GST_CONTRACT.extendEwb, { args: [id], body: {} });
  return {
    status: data.status || 'FAILED',
    newValidUpto: data.newValidUpto || null,
    message: data.message || '',
    text: statusText(data.status, data.message, EXTEND_STATUS_WORDS),
  };
}

/**
 * Reject one e-way bill. Never automatic, and never without a reason — the
 * reason is what the portal and the record keep.
 */
export async function rejectEwb(id, reason) {
  const data = await request(GST_CONTRACT.rejectEwb, { args: [id], body: { reason } });
  return {
    status: data.status || 'FAILED',
    message: data.message || '',
    text: statusText(data.status, data.message, REJECT_STATUS_WORDS),
  };
}

/** Accept one e-way bill — the 72-hour window closes. */
export async function acceptEwb(id) {
  const data = await request(GST_CONTRACT.acceptEwb, { args: [id], body: {} });
  return {
    status: data.status || 'FAILED',
    message: data.message || '',
    text: statusText(data.status, data.message, ACCEPT_STATUS_WORDS),
  };
}

/** Try the e-way bill portal login of one location. The password never leaves. */
export async function testAuth(branchId) {
  const data = await request(GST_CONTRACT.testAuth, { args: [branchId], body: {} });
  return {
    ok: Boolean(data.ok),
    message: data.message || (data.ok ? 'The portal login works.' : 'The portal login failed.'),
    // SWITCHED_OFF and NOT_CONFIGURED mean the portal was never asked.
    kind: data.kind || null,
  };
}

export const GstApi = {
  position: fetchPosition,
  rows: fetchRows,
  settings: fetchSettings,
  saveSettings,
  extendEwb,
  rejectEwb,
  acceptEwb,
  testAuth,
};

export default GstApi;
