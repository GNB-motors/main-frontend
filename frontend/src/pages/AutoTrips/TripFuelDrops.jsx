import './TripFuelDrops.css';
import { Link } from 'react-router-dom';
import { Play } from 'lucide-react';
import { fmtIstMinute } from './tripFuel';
import { fuelChecksHref, incidentView, incidentsOf } from './tripFuelIncidents';

/**
 * The fuel drops /fuel-checks shows, for this trip only. Nothing renders when the
 * server did not send them (an older server, or a role that does not see fuel loss);
 * an empty list says so in words.
 */
export default function TripFuelDrops({
  summary,
  registrationNumber = null,
  playable = () => false,
  onPlay = null,
}) {
  if (!Array.isArray(summary?.fuelIncidents)) return null;
  const incidents = incidentsOf(summary);
  return (
    <div className="atx-field atx-fuel-drops">
      <span className="atx-field-label">Fuel drops (from Fuel checks)</span>
      <span className="atx-field-value">
        {incidents.length
          ? `${incidents.length} drop${incidents.length === 1 ? '' : 's'} to check`
          : 'No fuel drop on this trip'}
      </span>
      {incidents.length ? (
        <ul className="atx-fuel-drop-list">
          {incidents.map((incident) => {
            const view = incidentView(incident);
            return (
              <li key={view.id} className="atx-fuel-drop">
                <div className="atx-fuel-drop-head">
                  <strong>{view.title}</strong>
                  <span className="atx-fuel-drop-when">{fmtIstMinute(view.at)}</span>
                </div>
                <span className="atx-fuel-drop-change">{view.change}</span>
                <small className="atx-fuel-drop-meta">
                  {[view.place, view.leg, view.source].filter(Boolean).join(' · ') || '—'}
                </small>
                {onPlay && playable(view.at) ? (
                  <button
                    type="button"
                    className="atx-btn atx-btn--sm atx-fuel-drop-play"
                    aria-label={`Play the replay from the fuel drop at ${fmtIstMinute(view.at)}`}
                    onClick={() => onPlay(view.at)}
                  >
                    <Play size={10} fill="currentColor" strokeWidth={0} aria-hidden="true" />
                    Play
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
      {incidents.length ? (
        <Link className="atx-fuel-drop-link" to={fuelChecksHref(registrationNumber, incidents)}>
          See in Fuel checks →
        </Link>
      ) : null}
    </div>
  );
}
