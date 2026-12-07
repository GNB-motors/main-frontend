import { formatNum } from '../../../utils/formatters';

/** km/L → "4.9 km/L"; a number the server did not measure stays a dash. */
function kmpl(value) {
  return value == null ? '—' : `${formatNum(value, { decimals: 1 })} km/L`;
}

/**
 * The fleet's health this week: the grade and the points behind it, then every
 * truck's mileage (km/L). A truck that did not move enough to measure reads as
 * a dash, never a zero; measured trucks come first, worst mileage first.
 */
export default function NdHealthCard({ healthScore, efficiency = null }) {
  const known = healthScore?.grade != null;
  const scoreKnown = healthScore?.score != null;
  const vehicles = Array.isArray(efficiency?.vehicles) ? efficiency.vehicles : [];
  const measured = vehicles.filter((v) => v?.kmpl != null).length;
  return (
    <div className="nd-card">
      <div className="nd-card-head">
        <h2>Fleet health</h2>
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
              {kmpl(efficiency.fleetKmpl)}
              {efficiency.fleetKmpl == null ? (
                <span className="nd-reading-note">Not measured yet</span>
              ) : vehicles.length ? (
                <span className="nd-reading-note">
                  {measured} of {vehicles.length} trucks measured
                </span>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
      {efficiency && vehicles.length ? (
        <div className="nd-tbl-wrap nd-mileage-scroll">
          <table className="nd-tbl">
            <thead>
              <tr>
                <th>Vehicle</th>
                <th className="nd-num">Mileage</th>
              </tr>
            </thead>
            <tbody>
              {vehicles.map((vehicle) => (
                <tr key={vehicle?.registrationNumber}>
                  <td>
                    <span className="nd-plate">{vehicle?.registrationNumber}</span>
                    {vehicle?.model ? (
                      <span className="nd-mileage-model">{vehicle.model}</span>
                    ) : null}
                  </td>
                  <td className="nd-num">{kmpl(vehicle?.kmpl)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
