import EmptyState from '../../../components/cluster/EmptyState';
import { formatNum } from '../../../utils/formatters';

/**
 * The fleet's health this week: the grade, the points behind it, the fleet's
 * average mileage, and every truck's own km/L over the same window. A truck
 * with no measured mileage reads "—", never a 0.
 */
export default function NdHealthCard({ healthScore, efficiency, onOpenVehicle }) {
  const known = healthScore?.grade != null;
  const scoreKnown = healthScore?.score != null;
  // The full per-vehicle list when the backend returns it, else the worst few
  // (older servers only send `worst`), so something shows before the roll-out.
  const vehicles = Array.isArray(efficiency?.vehicles)
    ? efficiency.vehicles
    : Array.isArray(efficiency?.worst)
      ? efficiency.worst
      : [];
  const fleetKmpl = efficiency?.fleetKmpl ?? null;
  const km = (v) => (v?.kmpl != null ? `${formatNum(v.kmpl)} km/L` : '—');

  return (
    <div className="nd-card">
      <div className="nd-card-head">
        <h2>Fleet health</h2>
        {efficiency ? <span className="nd-count-pill">{formatNum(vehicles.length)}</span> : null}
        <span className="nd-sp" />
        <span className="nd-hint">Last 7 days</span>
      </div>
      <div className="nd-ministats">
        <div className="nd-ministat">
          <div className="nd-k">Health score</div>
          <div className="nd-v">
            {known ? `Grade ${healthScore.grade}` : '—'}
            {!known ? <span className="nd-reading-note">Not measured yet</span> : null}
          </div>
        </div>
        <div className="nd-ministat">
          <div className="nd-k">Points</div>
          <div className="nd-v">
            {scoreKnown ? `${formatNum(healthScore.score)}/100` : '—'}
            {!scoreKnown ? <span className="nd-reading-note">Not measured yet</span> : null}
          </div>
        </div>
        {efficiency ? (
          <div className="nd-ministat">
            <div className="nd-k">Fleet mileage</div>
            <div className="nd-v">
              {fleetKmpl != null ? `${formatNum(fleetKmpl)} km/L` : '—'}
              {fleetKmpl == null ? <span className="nd-reading-note">Not measured yet</span> : null}
            </div>
          </div>
        ) : null}
      </div>
      {!efficiency ? null : vehicles.length === 0 ? (
        <EmptyState
          title="No mileage yet"
          hint="Each truck appears here with its km/L once telemetry covers the window."
        />
      ) : (
        <div className="nd-tbl-wrap">
          <table className="nd-tbl">
            <thead>
              <tr>
                <th>Vehicle</th>
                <th className="nd-num">Mileage</th>
              </tr>
            </thead>
            <tbody>
              {vehicles.map((v) => (
                <tr key={v?.vehicleId || v?.registrationNumber}>
                  <td>
                    {onOpenVehicle && v?.registrationNumber ? (
                      <button
                        type="button"
                        className="nd-plate nd-plate--link"
                        onClick={() => onOpenVehicle(v.registrationNumber)}
                      >
                        {v.registrationNumber}
                      </button>
                    ) : (
                      <span className="nd-plate">{v?.registrationNumber}</span>
                    )}
                  </td>
                  <td className="nd-num">{km(v)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
