import { formatIst } from '../../../../utils/redesign/format';
import { NOTHING_READ, PHOTO_COLUMNS, photoKindLabel } from './photoReadingModel';
import ProofRow from './ProofRow';

/** One table row of the photo readings — keeps each photo separate. */
export const PhotoReadingRow = ({ read, columns }) => {
  const { kind, label } = photoKindLabel(read);
  const hasAny = columns.some(([, , format]) => Boolean(format(read)));
  const stamp = read.stamp ? formatIst(read.stamp, { withDate: true }) : '';

  return (
    <tr className="rv-photo">
      <td className="rv-photo__name">
        <div className="rv-photo__kind">{label}</div>
        {stamp ? <div className="ra-proof-note">Camera stamp: {stamp}</div> : null}
      </td>
      {hasAny ? (
        columns.map(([key, , format]) => {
          const val = format(read);
          const numeric = key === 'litres' || key === 'rate' || key === 'amount' || key === 'odometer';
          return (
            <td key={key} className={numeric ? 'rv-number' : undefined}>
              {val || <span className="rv-quiet">—</span>}
            </td>
          );
        })
      ) : (
        <td colSpan={Math.max(1, columns.length)} className="ra-proof-muted">
          {NOTHING_READ[kind] || 'Not a pump screen or bill'}
        </td>
      )}
    </tr>
  );
};

/** One photo of the fill, and what was read from it. */
const PhotoReading = ({ read }) => {
  const { kind, label } = photoKindLabel(read);
  const rows = PHOTO_COLUMNS.map(([, name, format]) => [name, format(read)]).filter(
    ([, value]) => value,
  );

  return (
    <div className="rv-photo">
      <div className="rv-photo__kind">{label}</div>
      {rows.length > 0 ? (
        rows.map(([name, value]) => <ProofRow key={name} label={name} value={value} />)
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
