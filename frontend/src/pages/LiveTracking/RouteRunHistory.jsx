import { useMemo, useState } from 'react';
import { ArrowUpRight, ChevronDown, Clock3, Route, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { kmLabel, minutesLabel } from '../PlaceHub/intelligence/model/unitLabels.js';
import { formatDateTimeIST } from '../../utils/dateUtils.js';
import { RUNS_AT_FIRST, RUNS_PER_STEP, runSteps } from './routeRuns.js';

/**
 * RouteRunHistory — the runs of one route, latest first, a few at a time.
 *
 * `count` is how often the route was driven in all. The server keeps only the
 * latest runs of a busy route, so the list can be shorter; the line under it
 * says so then.
 */
export default function RouteRunHistory({ runs, count = null, delivery = false }) {
  const [limit, setLimit] = useState(RUNS_AT_FIRST);
  const latest = useMemo(
    () =>
      [...runs].sort((a, b) => (Date.parse(b.departedAt) || 0) - (Date.parse(a.departedAt) || 0)),
    [runs],
  );
  const shown = Math.min(limit, latest.length);
  const { next, showAll } = runSteps(latest.length, shown);
  const noun = delivery ? 'trips' : 'runs';

  return (
    <div className="lt-route-history">
      <div className="lt-route-section-heading">
        <h4>{delivery ? 'Recent trips' : 'Recent runs'}</h4>
        <span>Latest first</span>
      </div>
      {!latest.length ? (
        <p className="lt-route-empty">
          {delivery
            ? 'No trips yet. This configured route remains available.'
            : 'No recent runs recorded.'}
        </p>
      ) : (
        <>
          <ul className="lt-route-run-cards">
            {latest.slice(0, shown).map((run) => (
              <li
                key={`${run.autoTripId || run.tourId || run.registrationNumber}:${run.departedAt}`}
              >
                <div className="lt-route-run-head">
                  <span className="lt-route-truck">
                    <Truck size={15} aria-hidden="true" />
                  </span>
                  {run.autoTripId ? (
                    <Link to={`/auto-trips/${run.autoTripId}`} className="lt-route-trip-link">
                      {run.registrationNumber || 'Vehicle unknown'}
                      <ArrowUpRight size={13} aria-hidden="true" />
                    </Link>
                  ) : (
                    <strong>{run.registrationNumber || 'Vehicle unknown'}</strong>
                  )}
                </div>
                <time className="lt-route-run-time">{formatDateTimeIST(run.departedAt)}</time>
                <div className="lt-route-run-metrics">
                  <span>
                    <Route size={13} aria-hidden="true" />
                    {kmLabel(run.km)}
                  </span>
                  <span>
                    <Clock3 size={13} aria-hidden="true" />
                    {minutesLabel(run.minutes)}
                  </span>
                </div>
                {run.why?.length ? (
                  <details className="lt-route-run-notes">
                    <summary>
                      Run notes
                      <ChevronDown size={13} aria-hidden="true" />
                    </summary>
                    <p>{run.why.join('; ')}</p>
                  </details>
                ) : null}
              </li>
            ))}
          </ul>
          <div className="lt-route-history-footer">
            {next ? (
              <button type="button" onClick={() => setLimit(shown + RUNS_PER_STEP)}>
                Show {next} more ({shown} of {latest.length})
                <ChevronDown size={14} aria-hidden="true" />
              </button>
            ) : null}
            {showAll ? (
              <button type="button" onClick={() => setLimit(latest.length)}>
                Show all {latest.length}
              </button>
            ) : null}
            {!next ? (
              <p>
                {latest.length > 1 ? `All ${latest.length} ${noun} shown.` : null}
                {count > latest.length
                  ? ` Only the latest ${latest.length} of ${count} are kept here.`
                  : null}
              </p>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}
