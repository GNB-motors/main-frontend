/**
 * Is a truck OK to run, going by its papers and the licence of its driver?
 *
 * OK means: the licence of the linked driver, RC, insurance, fitness, PUCC, road tax and one
 * permit (state or national) all have a known date, more than 30 days away.
 * Otherwise the worst paper decides: expired, then expiring, then not known.
 */
import { bucketFor, formatDocumentExpiry } from '../Profile/vehicleDashboardLogic';

export const LICENCE_COL = {
  key: 'LICENCE',
  label: 'Licence',
  fullLabel: "Driver's licence",
  short: 'DL',
};

const STATE_OF_BUCKET = {
  expired: 'EXPIRED',
  critical: 'SOON',
  warning: 'SOON',
  healthy: 'OK',
  verified: 'OK',
};
const WORST_FIRST = ['EXPIRED', 'SOON', 'UNKNOWN'];
const BEST_PERMIT_FIRST = ['OK', 'SOON', 'EXPIRED', 'UNKNOWN'];

export const TRUCK_STATES = {
  OK: { label: 'OK', tone: 'valid' },
  SOON: { label: 'Expiring soon', tone: 'warning' },
  EXPIRED: { label: 'Expired', tone: 'expired' },
  UNKNOWN: { label: 'Incomplete', tone: 'missing' },
};

const read = (documents, key, label, now) => {
  const paper = documents?.[key];
  return {
    label,
    state: STATE_OF_BUCKET[bucketFor(paper, now)] || 'UNKNOWN',
    date: formatDocumentExpiry(paper?.expiryDate),
    why: paper?.notNeeded || null,
  };
};

const bestPermit = (documents, now) => {
  const permits = [
    read(documents, 'PERMIT', 'State permit', now),
    read(documents, 'NATIONAL_PERMIT', 'National permit', now),
  ].sort((a, b) => BEST_PERMIT_FIRST.indexOf(a.state) - BEST_PERMIT_FIRST.indexOf(b.state));
  return permits[0].state === 'UNKNOWN' ? { ...permits[0], label: 'Permit' } : permits[0];
};

const sentence = ({ label, state, date, why }) => {
  if (state === 'EXPIRED') return `${label} expired on ${date}`;
  if (state === 'SOON') return `${label} expires on ${date}`;
  return `${label}: ${why ? why.toLowerCase() : 'date not known'}`;
};

/**
 * @param {{documents: object}} row with the licence of the driver as `documents.LICENCE`
 * @param {{withLicence?: boolean, now?: Date}} options
 * @returns {{key: string, label: string, tone: string, reasons: string[]}}
 */
export function truckStatus({ documents }, { withLicence = true, now = new Date() } = {}) {
  const papers = [
    ...(withLicence ? [read(documents, LICENCE_COL.key, 'Licence', now)] : []),
    read(documents, 'RC', 'RC', now),
    read(documents, 'INSURANCE', 'Insurance', now),
    read(documents, 'FITNESS', 'Fitness', now),
    read(documents, 'PUCC', 'PUCC', now),
    read(documents, 'ROAD_TAX', 'Road tax', now),
    bestPermit(documents, now),
  ];
  const key = WORST_FIRST.find((state) => papers.some((paper) => paper.state === state)) || 'OK';
  const reasons = WORST_FIRST.flatMap((state) => papers.filter((paper) => paper.state === state));
  return { key, ...TRUCK_STATES[key], reasons: reasons.map(sentence) };
}

const NO_DRIVER = { uploaded: false, notNeeded: 'No driver linked' };
const NOT_LOADED = { uploaded: false, notNeeded: 'Could not be loaded' };

const licenceOf = (licence) => ({
  ...licence,
  uploaded: Boolean(licence?.uploaded),
  isRejected: ['FAILED', 'ERROR'].includes(licence?.ocrStatus),
});

/**
 * Put the linked driver, their licence and the state of the truck on every row.
 * @param {object[]} rows normalized vehicles
 * @param {{links: object[]|null, withDrivers: boolean}} options `links` null = they did not load
 */
export function toTruckRows(rows, { links, withDrivers }) {
  const byTruck = new Map((links || []).map((link) => [link.vehicleId, link]));
  return rows.map((row) => {
    if (!withDrivers) return { ...row, compliance: truckStatus(row, { withLicence: false }) };
    const link = byTruck.get(row._id);
    const noLicence = links ? NO_DRIVER : NOT_LOADED;
    const documents = {
      ...row.documents,
      [LICENCE_COL.key]: link ? licenceOf(link.licence) : noLicence,
    };
    return {
      ...row,
      documents,
      // null = we know there is none, undefined = we could not find out.
      driver: link?.driver ?? (links ? null : undefined),
      compliance: truckStatus({ documents }),
    };
  });
}
