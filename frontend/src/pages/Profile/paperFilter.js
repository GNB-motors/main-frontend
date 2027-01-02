/**
 * One filter for papers: which state, and which document. Shared by the Vehicles and the
 * Employees tab. Counts are people or trucks, so a chip always says how many rows it lists.
 *
 * In the address it stays one value, because the Daily Digest and saved links use it:
 *   ALL · EXPIRED_ANY · EXPIRING_SOON · MISSING_ANY · TOCHECK_ANY   every document
 *   EXPIRED_RC · SOON_RC · MISSING_RC · TOCHECK_RC · DOC_RC          one document
 *   OK_ANY · OK_RC · NODRIVER_ANY                                    vehicles only
 */
import { istDayString } from '../../utils/dateUtils';
import { bucketFor } from './vehicleDashboardLogic';

export const STATES = [
  { key: 'ALL', label: 'All' },
  { key: 'EXPIRED', label: 'Expired' },
  { key: 'SOON', label: 'Expiring in 30 days' },
  { key: 'MISSING', label: 'Missing' },
  { key: 'TOCHECK', label: 'To check' },
];

/** The chips of the Vehicles tab. "No driver" needs the driver links, so it can be left out. */
export const vehicleStates = (withDrivers) => [
  STATES[0],
  { key: 'OK', label: 'OK' },
  ...STATES.slice(1),
  ...(withDrivers ? [{ key: 'NODRIVER', label: 'No driver' }] : []),
];

const BUCKETS = {
  OK: ['healthy', 'verified'],
  EXPIRED: ['expired'],
  SOON: ['critical', 'warning'],
  MISSING: ['missing'],
  // Uploaded, but we have no date for it and nobody has looked at it.
  TOCHECK: ['pending', 'rejected'],
};

const ANY = 'ALL';

export const parsePaperFilter = (value) => {
  if (value === 'EXPIRING_SOON') return { state: 'SOON', doc: ANY };
  const [, prefix, doc] =
    /^(EXPIRED|SOON|MISSING|TOCHECK|OK|NODRIVER|DOC)_(.+)$/.exec(value || '') || [];
  if (!prefix) return { state: 'ALL', doc: ANY };
  return { state: prefix === 'DOC' ? 'ALL' : prefix, doc: doc === 'ANY' ? ANY : doc };
};

export const paperFilterValue = ({ state, doc }) => {
  if (state === 'ALL') return doc === ANY ? 'ALL' : `DOC_${doc}`;
  if (doc !== ANY) return `${state}_${doc}`;
  return state === 'SOON' ? 'EXPIRING_SOON' : `${state}_ANY`;
};

const inState = (paper, state, range, now) => {
  if (state === 'SOON' && range?.from && range?.to) {
    const day = paper?.expiryDate ? istDayString(paper.expiryDate) : null;
    return Boolean(day) && day >= range.from && day <= range.to;
  }
  return BUCKETS[state].includes(bucketFor(paper, now));
};

/**
 * @param {{documents: object}} row
 * @param {{state: string, doc: string}} filter
 * @param {{cols: Array<{key: string}>, range?: {from: string, to: string}, now?: Date}} options
 */
export const matchesPaperFilter = (row, { state, doc }, { cols, range, now } = {}) => {
  if (state === 'ALL') return true;
  if (state === 'NODRIVER') return row.driver === null;
  // "OK" without a document is about the whole truck (Compliance/truckStatus.js).
  if (state === 'OK' && doc === ANY) return row.compliance?.key === 'OK';
  const keys = doc === ANY ? cols.map((col) => col.key) : [doc];
  return keys.some((key) => inState(row.documents?.[key], state, range, now));
};

/** The state chips, each with the number of rows it would list for this document. */
export const paperChips = (rows, doc, { states = STATES, ...options }) =>
  states.map(({ key, label }) => ({
    key,
    label,
    count: rows.filter((row) => matchesPaperFilter(row, { state: key, doc }, options)).length,
  }));
