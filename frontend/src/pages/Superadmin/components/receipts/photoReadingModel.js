import { fmtLitres, fmtMoney, hasNumber } from './receiptFormat';

const KIND_LABEL = {
  pump: 'Pump screen',
  bill: 'Bill',
  dashboard: 'Dashboard photo',
  duty: 'Duty photo',
  unknown: 'Photo of unknown type',
};

/** Why a photo shows no value, for each kind of photo. */
export const NOTHING_READ = {
  pump: 'Nothing could be read from this photo.',
  bill: 'Nothing could be read from this photo.',
  dashboard: 'The odometer could not be read from this photo.',
  unknown: 'Photo type unknown: not a pump screen or bill we could read',
};

const words = (value) => (typeof value === 'string' ? value.trim() : '');

export const PHOTO_COLUMNS = [
  ['litres', 'Litres', (r) => (hasNumber(r.litres) ? fmtLitres(r.litres) : '')],
  ['rate', 'Rate', (r) => (hasNumber(r.rate) ? `${fmtMoney(r.rate)}/L` : '')],
  ['amount', 'Amount', (r) => (hasNumber(r.amount) ? fmtMoney(r.amount) : '')],
  [
    'odometer',
    'Odometer',
    (r) => (hasNumber(r.odometerKm) ? `${Number(r.odometerKm).toLocaleString('en-IN')} km` : ''),
  ],
  ['plate', 'Plate', (r) => words(r.plate)],
  ['pump', 'Pump', (r) => words(r.pumpName)],
];

export const photoKindLabel = (read) => {
  const kind = Object.hasOwn(KIND_LABEL, read?.kind) ? read.kind : 'unknown';
  return { kind, label: KIND_LABEL[kind] };
};

export const activePhotoColumns = (reads) =>
  PHOTO_COLUMNS.filter(([, , format]) => reads.some((read) => Boolean(format(read))));
