import OpsPill from '../shared/OpsPill';
import { day, qtyText } from '../shared/opsFormat';
import { tripOptionLabel } from './ewbModel';
import './ewb.css';

/**
 * A load that matched no trip, with the trips that fit for a one-click link [9].
 * Two back-to-back trips that both fit are shown, never guessed (plan P9.1).
 */
export default function UnlinkedLoadRow({ load, busy, onLink }) {
  const reg = load.vehicleRegRaw || load.vehicleReg;
  const candidates = (load.candidates || []).filter((c) => c.autoTripKey);
  const route = [load.origin, load.destination].some(Boolean)
    ? `${load.origin || '—'} → ${load.destination || '—'}`
    : null;
  return (
    <tr>
      <td>
        <span className="ewb-num">{reg || '—'}</span>
        {load.vehicleNotInFleet ? (
          <span className="ewb-sub">
            <OpsPill small>Not in your fleet</OpsPill>
          </span>
        ) : null}
      </td>
      <td>{day(load.refAt || load.loaded?.at || load.createdAt)}</td>
      <td title={route || undefined}>
        {load.material?.text || load.material?.tag?.label || (
          <span className="tops-missing">Material not on record</span>
        )}
        {route ? <span className="ewb-sub">{route}</span> : null}
      </td>
      <td className="is-num">{qtyText(load.loaded)}</td>
      <td className="ewb-num">
        {(load.ewbs || []).map((e) => e.number).join(', ') || (
          <span className="tops-missing">—</span>
        )}
      </td>
      <td>
        {candidates.length ? (
          <span className="ewb-candidates">
            {candidates.map((c) => (
              <button
                key={c.autoTripKey}
                type="button"
                className="tops-btn tops-btn--tinted tops-btn--sm"
                disabled={busy}
                aria-label={`Link this load to the trip ${tripOptionLabel(c)}`}
                onClick={() => onLink(load, c.autoTripKey)}
              >
                {tripOptionLabel(c)}
              </button>
            ))}
          </span>
        ) : (
          <span className="tops-chip">No trip fits yet</span>
        )}
      </td>
    </tr>
  );
}
