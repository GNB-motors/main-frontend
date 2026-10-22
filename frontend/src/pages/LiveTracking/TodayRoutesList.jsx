import { gapDescription, describeLayer } from './trailGaps.js';

/* TodayRoutesList — the rail list for the fleet "today's routes" layer.
 *
 * Two groups, and they are never mixed:
 *   observed — where vehicles actually reported fixes
 *   missing  — where they did not, with the reason and the size of the hole
 *
 * The `gapProfile: null` line matters: when nothing has been measured for this
 * org, the map cannot classify a distance-based gap, and the list says exactly
 * that rather than implying the dashed lines are complete. */
export default function TodayRoutesList({ layer, loading, onSelectVehicle }) {
  if (loading) {
    return (
      <div className="lp-today-routes lp-today-routes--empty">
        <div className="lp-today-routes__hint">Loading today&rsquo;s routes…</div>
      </div>
    );
  }

  const { summary = {}, gapLines = [], lines = [] } = layer || {};

  if (!summary.vehicleCount) {
    return (
      <div className="lp-today-routes lp-today-routes--empty">
        <div className="lp-today-routes__hint">No routes recorded today.</div>
      </div>
    );
  }

  const byVehicle = new Map();
  for (const l of lines) {
    if (!byVehicle.has(l.registrationNumber)) byVehicle.set(l.registrationNumber, { observed: 0, gaps: [] });
    byVehicle.get(l.registrationNumber).observed += 1;
  }
  for (const g of gapLines) {
    if (!byVehicle.has(g.registrationNumber)) byVehicle.set(g.registrationNumber, { observed: 0, gaps: [] });
    byVehicle.get(g.registrationNumber).gaps.push(g);
  }

  return (
    <div className="lp-today-routes">
      <div className="lp-today-routes__head">
        <span className="lp-today-routes__title">Today&rsquo;s routes</span>
        <span className="lp-today-routes__sub">{describeLayer(summary)}</span>
      </div>

      {summary.truncated && (
        <div className="lp-today-routes__warn">
          Partial view — {summary.totalCount} fixes exist today and the layer read a capped slice.
        </div>
      )}
      {summary.gapProfile == null && (
        <div className="lp-today-routes__warn">
          No learned gap threshold for this org yet, so no distance-based gap is shown. Inter-trip
          and signal-loss gaps still are.
        </div>
      )}

      <ol className="lp-today-routes__list">
        {[...byVehicle.entries()].map(([plate, v]) => (
          <li key={plate} className="lp-today-routes__row">
            <button
              type="button"
              className="lp-today-routes__plate"
              onClick={() => onSelectVehicle && onSelectVehicle(plate)}
            >
              {plate}
            </button>
            <div className="lp-today-routes__meta">
              {v.observed} observed stretch{v.observed === 1 ? '' : 'es'}
            </div>
            {v.gaps.length > 0 && (
              <ul className="lp-today-routes__gaps">
                {v.gaps.map((g) => (
                  <li key={g.key} className="lp-today-routes__gap">
                    <span className="lp-today-routes__dash" aria-hidden="true" />
                    <span>{gapDescription(g)}</span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}