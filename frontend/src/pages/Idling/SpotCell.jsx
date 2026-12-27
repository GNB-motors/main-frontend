import CellHint from '@/components/ui/CellHint';
import { inr, num } from '@/utils/formatMoney';
import { formatIst } from '@/utils/redesign/format';
import { hoursLabel } from '../PlaceHub/model/placeLabels';
import { displaySpotName, displaySpotSub, truckLine, trucksOfSpot } from './idlingSpotRows.js';

const NOT_MEASURED = 'Not measured';

function durationLabel(duration) {
  if (duration.excessShare == null) return 'Duration split unavailable';
  const share = (v) => Math.round(v * 100);
  const refuel = share(duration.normalShare);
  const unknown = share(duration.unknownShare);
  return `${share(duration.excessShare)}% excess · ${share(duration.shortShare)}% short${refuel > 0 ? ` · ${refuel}% refuel` : ''}${unknown > 0 ? ` · ${unknown}% unclassified` : ''}`;
}

/** A number with a quiet line under it, right-aligned. */
const stack = (value, ...notes) => (
  <div className="idle-ml-num-stack">
    <strong className="idle-ml-primary">{value}</strong>
    {notes.filter(Boolean).map((note) => (
      <span key={note} className="idle-ml-sub">
        {note}
      </span>
    ))}
  </div>
);

function trucksCell(spot) {
  const { trucks } = spot;
  const isHigh = Math.round((spot.durationShare ?? 0) * 100) >= 50;
  const short =
    trucks.length > 1 ? `${trucks[0]} +${trucks.length - 1}` : trucks[0] || 'No vehicle';
  const lines = trucksOfSpot(spot.stops).map(truckLine);
  const count = `${trucks.length} ${trucks.length === 1 ? 'truck' : 'trucks'} recorded`;
  return (
    <div>
      <span className={`idle-ml-pill ${isHigh ? 'idle-ml-pill--warn' : 'idle-ml-pill--info'}`}>
        {short}
      </span>
      <span className="idle-ml-sub">
        {trucks.length ? (
          <CellHint
            label={`Vehicles (${trucks.length})`}
            details={lines.length ? lines : trucks}
            ariaLabel={`${trucks.length} vehicles: ${(lines.length ? lines : trucks).join('; ')}`}
          >
            {count}
          </CellHint>
        ) : (
          '—'
        )}
      </span>
    </div>
  );
}

function hoursCell(spot) {
  if (!spot.measured) {
    return stack(
      NOT_MEASURED,
      spot.unverifiedHours > 0 ? `${hoursLabel(spot.unverifiedHours)} not checked` : null,
    );
  }
  return stack(
    hoursLabel(spot.hours),
    spot.excessEvents != null
      ? `${num(spot.excessEvents)} excess ${spot.excessEvents === 1 ? 'stop' : 'stops'}`
      : null,
  );
}

function keyOnCell(spot) {
  if (!(spot.ignitionHours > 0)) return stack('—');
  return stack(
    hoursLabel(spot.ignitionHours),
    spot.potentialRupees == null ? null : `up to ${inr(spot.potentialRupees)}`,
  );
}

function costCell(spot) {
  const lastAt = spot.lastAt ? formatIst(spot.lastAt) : '—';
  if (!spot.measured) return stack(NOT_MEASURED, lastAt);
  return stack(
    spot.excessRupees != null ? inr(spot.excessRupees) : 'Unpriced',
    spot.partial ? `${hoursLabel(spot.unpricedHours)} unpriced` : null,
    lastAt,
  );
}

function splitCell(spot) {
  const pct = spot.durationShare == null ? null : Math.round(spot.durationShare * 100);
  return (
    <div className="idle-ml-bar-wrap">
      {pct != null ? (
        <span className="idle-ml-dist-bar" aria-hidden="true">
          <b style={{ width: `${pct}%` }} />
        </span>
      ) : null}
      <span className="idle-ml-sub">
        {spot.measured ? durationLabel(spot.duration) : NOT_MEASURED}
      </span>
    </div>
  );
}

const CELLS = {
  trucks: trucksCell,
  hours: hoursCell,
  keyOn: keyOnCell,
  durationShare: splitCell,
  events: (spot) => stack(num(spot.events), 'recorded stops'),
  excessRupees: costCell,
};

/** One cell of the spots table. */
export default function SpotCell({ column, spot, names }) {
  if (column === 'location') {
    return (
      <div className="idle-cell-location">
        <strong>{displaySpotName(spot, names)}</strong>
        <span className="idle-ml-sub">{displaySpotSub(spot, names)}</span>
      </div>
    );
  }
  return CELLS[column](spot);
}
