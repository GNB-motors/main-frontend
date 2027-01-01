import { formatIst } from '../../../../utils/redesign/format';
import { fmtLitres, fmtMoney, hasNumber } from './receiptFormat';
import ProofRow from './ProofRow';

const KIND_LABEL = {
  pump: 'Pump screen',
  bill: 'Bill',
  dashboard: 'Dashboard photo',
  duty: 'Duty photo',
  unknown: 'Photo of unknown type',
};

/** Why a photo shows no value, for each kind of photo. */
const NOTHING_READ = {
  pump: 'Nothing could be read from this photo.',
  bill: 'Nothing could be read from this photo.',
  dashboard: 'The odometer could not be read from this photo.',
  unknown: 'Photo type unknown: not a pump screen or bill we could read',
};

const words = (value) => (typeof value === 'string' ? value.trim() : '');

/** One photo of the fill, and what was read from it. */
const PhotoReading = ({ read }) => {
  const kind = Object.hasOwn(KIND_LABEL, read.kind) ? read.kind : 'unknown';
  const rows = [
    ['Litres', hasNumber(read.litres) && fmtLitres(read.litres)],
    ['Rate', hasNumber(read.rate) && `${fmtMoney(read.rate)}/L`],
    ['Amount', hasNumber(read.amount) && fmtMoney(read.amount)],
    [
      'Odometer',
      hasNumber(read.odometerKm) && `${Number(read.odometerKm).toLocaleString('en-IN')} km`,
    ],
    ['Plate', words(read.plate)],
    ['Pump', words(read.pumpName)],
  ].filter(([, value]) => value);

  const hasLongText = rows.some(([label]) => label === 'Pump');
  const cardClass = `rv-photo${hasLongText || rows.length >= 4 ? ' rv-photo--wide' : rows.length <= 1 ? ' rv-photo--compact' : ''}`;

  return (
    <div className={cardClass}>
      <div className="rv-photo__kind">{KIND_LABEL[kind]}</div>
      {rows.length > 0 ? (
        <div className="rv-photo__rows">
          {rows.map(([label, value]) => (
            <ProofRow
              key={label}
              label={label}
              value={value}
              className={label === 'Pump' ? 'ra-proof-row--full' : ''}
            />
          ))}
        </div>
      ) : (
        <div className="ra-proof-muted">{NOTHING_READ[kind] || 'Not a pump screen or bill'}</div>
      )}
      {read.stamp ? (
        <div className="ra-proof-note">
          Camera stamp: {formatIst(read.stamp, { withDate: true })}
        </div>
      ) : null}
    </div>
  );
};

export default PhotoReading;
