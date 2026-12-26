/**
 * One fill, three witnesses: the message, the photo and our own data.
 *
 * Whether two values agree is the server's verdict (its checks hold the
 * tolerances); this file only puts the values side by side. A value nobody read
 * is a dash, never a zero. Pure.
 */
import { formatIst } from '../../../../utils/redesign/format';
import { fmtLitres, fmtMoney, hasNumber } from './receiptFormat';
import { isPhotoSource, sourceWord } from './sourceWords';

const MATCH = { text: 'Match', tone: 'ok' };
const CANNOT = { text: 'Cannot check', tone: 'none' };
const KIND = { pump: 'pump', bill: 'bill', dashboard: 'dashboard' };

const km = (value) => `${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 1 })} km`;
const kmPerLitre = (value) => `${Number(Number(value).toFixed(2))} km/L`;
const clock = (value) => formatIst(value, { withDate: true });
const text = (value) => (typeof value === 'string' && value.trim() ? value.trim() : null);

/** One reading per photo. An older server sends a single one. */
export const photoReadsOf = (row) => {
  const proof = row?.chatProof;
  if (Array.isArray(proof?.photoReads) && proof.photoReads.length) return proof.photoReads;
  const one = proof?.photoRead;
  return one && typeof one === 'object'
    ? [{ ...one, kind: String(one.kind || '').toLowerCase() }]
    : [];
};

/** What the photos say about one field: each different value once, with its photo. */
const fromPhotos = (reads, field, format) => {
  const seen = new Map();
  for (const read of reads) {
    const raw = read?.[field];
    const shown = format ? (hasNumber(raw) ? format(raw) : null) : text(raw);
    if (!shown) continue;
    seen.set(shown, [...(seen.get(shown) || []), KIND[read.kind] || 'photo']);
  }
  return [...seen].map(([shown, kinds]) => `${shown} (${kinds.join(', ')})`).join(' · ') || null;
};

const apart = (a, b, format) =>
  hasNumber(a) && hasNumber(b)
    ? `${format(Math.abs(Number(a) - Number(b)))} apart`
    : 'Needs a look';

/**
 * What the message said. Some fills have no message linked to them, but the
 * fill itself kept the numbers that were read from it.
 */
const saidOf = (row) => {
  const text = row?.chatProof?.textRead || {};
  const kept = row?.litresRead || {};
  return {
    truck: text.truck,
    litres:
      text.litresClaim ?? kept.captionGiven ?? kept.captionAccounted ?? kept.captionAny ?? null,
    km: text.km ?? row?.kmSinceLastFill?.caption ?? null,
    mileage: text.mileage ?? row?.mileage?.stated ?? null,
  };
};

/** The rows of the comparison. A row nobody has a value for is left out. */
export const comparisonRows = (row) => {
  const checks = new Map((Array.isArray(row?.checks) ? row.checks : []).map((c) => [c?.name, c]));
  const said = saidOf(row);
  const reads = photoReadsOf(row);
  const pumpLitres =
    reads.find((read) => read.kind === 'pump')?.litres ?? row?.litresRead?.pump ?? null;
  const previous = row?.kmSinceLastFill?.previous || {};
  const kmRun = row?.kmSinceLastFill?.odometer;
  const mileage = row?.mileage?.computed;
  const rise = row?.time?.predicted;

  /** The server's verdict on a check, in the words of this table. */
  const verdict = (name, differs) => {
    const result = String(checks.get(name)?.result || '').toLowerCase();
    if (result === 'pass') return MATCH;
    if (result === 'fail') return { text: differs, tone: 'bad' };
    return CANNOT;
  };

  const odometerVerdict = () => {
    const order = verdict('ODOMETER_ORDER', 'Below the last fill');
    if (order.tone === 'bad') return order;
    if (hasNumber(kmRun)) return { text: `+${km(kmRun)}`, tone: 'none' };
    return order === MATCH ? { text: 'After the last fill', tone: 'ok' } : order;
  };

  const plate = row?.vehicleId?.registrationNumber || text(row?.vehicleReg);
  const odometerIsPhoto = isPhotoSource(row?.odometerSource);
  const rows = [
    {
      key: 'truck',
      label: 'Truck',
      message: text(said.truck),
      photo: fromPhotos(reads, 'plate'),
      ours: plate,
      diff: verdict('TRUCK_ONE', 'Not certain'),
    },
    {
      key: 'litres',
      label: 'Litres',
      message: hasNumber(said.litres) ? fmtLitres(said.litres) : null,
      photo:
        fromPhotos(reads, 'litres', fmtLitres) ||
        (hasNumber(pumpLitres) ? `${fmtLitres(pumpLitres)} (pump)` : null),
      ours: hasNumber(rise?.litres) ? `${fmtLitres(rise.litres)} tank rise` : null,
      diff: verdict('LITRES_MATCH', apart(said.litres, pumpLitres, fmtLitres)),
    },
    {
      key: 'amount',
      label: 'Amount',
      message: null,
      photo: fromPhotos(reads, 'amount', fmtMoney),
      ours:
        hasNumber(row?.litres) && hasNumber(row?.rate)
          ? `${fmtLitres(row.litres)} × ${fmtMoney(row.rate)}`
          : null,
      diff: verdict(
        'PUMP_MATH',
        apart(
          row?.amount,
          hasNumber(row?.litres) && hasNumber(row?.rate) ? row.litres * row.rate : null,
          fmtMoney,
        ),
      ),
    },
    {
      key: 'odometer',
      label: 'Odometer',
      message: null,
      photo:
        fromPhotos(reads, 'odometerKm', km) ||
        (odometerIsPhoto && hasNumber(row?.odometerReading) ? km(row.odometerReading) : null),
      ours: hasNumber(previous.odometerKm)
        ? `${km(previous.odometerKm)} at the last fill`
        : !odometerIsPhoto && hasNumber(row?.odometerReading)
          ? `${km(row.odometerReading)}${sourceWord(row.odometerSource) ? ` (${sourceWord(row.odometerSource)})` : ''}`
          : null,
      diff: odometerVerdict(),
    },
    {
      key: 'km',
      label: 'Km run',
      message: hasNumber(said.km) ? km(said.km) : null,
      photo: null,
      ours: hasNumber(kmRun) ? km(kmRun) : null,
      diff: verdict('KM_MATCH', apart(said.km, kmRun, km)),
    },
    {
      key: 'mileage',
      label: 'Mileage',
      message: hasNumber(said.mileage) ? kmPerLitre(said.mileage) : null,
      photo: null,
      ours: hasNumber(mileage) && Number(mileage) > 0 ? kmPerLitre(mileage) : null,
      diff: verdict('MILEAGE_MATH', apart(said.mileage, mileage, kmPerLitre)),
    },
    {
      key: 'time',
      label: 'Time',
      message: row?.chatProof?.sentAt ? `sent ${clock(row.chatProof.sentAt)}` : null,
      photo: row?.time?.value ? clock(row.time.value) : null,
      ours: rise?.at ? `${clock(rise.at)} tank rise` : null,
      diff: row?.time?.value
        ? { text: 'Read from the photo', tone: 'none' }
        : { text: 'Not on the photo', tone: 'none' },
    },
  ];
  return rows.filter((line) => line.message || line.photo || line.ours);
};
