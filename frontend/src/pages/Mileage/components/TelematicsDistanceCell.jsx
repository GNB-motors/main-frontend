import CellHint from '@/components/ui/CellHint';
import { DASH } from '@/utils/redesign/format';
import telematicsDistance from '../telematicsDistance';
import { wholeKm, withApprox } from '../telematicsFormat';

/** A truck's km, and in one short line what to know about them; the rest is in the tooltip. */
export default function TelematicsDistanceCell({ row }) {
  const { value, approx, notes } = telematicsDistance(row);
  const figure = withApprox(wholeKm(value), approx);
  if (value == null) {
    return (
      <div className="tmil-num">
        <span>{DASH}</span>
        <span className="tmil-sub">no data</span>
      </div>
    );
  }
  const [first, ...others] = notes;
  if (!first) {
    const source = approx ? 'by GPS' : row.gpsKm != null ? `GPS ${wholeKm(row.gpsKm)}` : null;
    return (
      <div className="tmil-num">
        <span>{figure}</span>
        {source ? <span className="tmil-sub">{source}</span> : null}
        {!approx && row.odometerSource === 'GPS_FEED' ? (
          <span className="tmil-sub">tracker odometer</span>
        ) : null}
      </div>
    );
  }
  const details = [
    ...notes.map((note) => note.detail),
    approx ? 'Measured by GPS (≈).' : null,
    !approx && row.gpsKm != null ? `GPS measured ${wholeKm(row.gpsKm)} km.` : null,
  ].filter(Boolean);
  return (
    <CellHint
      label="Distance"
      value={`${figure} km`}
      details={details}
      ariaLabel={[`Distance ${figure} km`, ...details].join('. ')}
      className="tmil-hint"
    >
      <span className="tmil-num">
        <span>{figure}</span>
        <span className={`tmil-sub${first.warn ? ' tmil-sub--warn' : ''}`}>
          {first.text}
          {others.length ? ` · +${others.length}` : ''}
        </span>
      </span>
    </CellHint>
  );
}
