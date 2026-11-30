import './TripFuelDrops.css';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Play } from 'lucide-react';
import { fmtIstMinute } from './tripFuel';
import FuelDropReview from './FuelDropReview';
import {
  dropsHeadline,
  fuelChecksHref,
  incidentView,
  incidentsOf,
  withSavedReviews,
} from './tripFuelIncidents';

/**
 * The fuel drops /fuel-checks shows, for this trip only. Nothing renders when the
 * server did not send them (an older server, or a role that does not see fuel loss);
 * an empty list says so in words.
 *
 * `focusKey` is the drop a link pointed at (`?incident=` from the oil report): it is
 * scrolled to once and marked. `onReview(key, review)` saves an answer and resolves
 * to what the server sent back; the answer shows at once, before the summary is read
 * again.
 */
export default function TripFuelDrops({
  summary,
  registrationNumber = null,
  playable = () => false,
  onPlay = null,
  canReview = false,
  onReview = null,
  focusKey = null,
}) {
  // Answers saved since this summary was read; a new summary carries them itself.
  const [saved, setSaved] = useState({ of: summary, byKey: {} });
  const [busyKey, setBusyKey] = useState(null);
  const scrolledTo = useRef(null);

  if (!Array.isArray(summary?.fuelIncidents)) return null;
  const incidents = withSavedReviews(
    incidentsOf(summary),
    saved.of === summary ? saved.byKey : null,
  );
  const focusMissing = Boolean(focusKey) && !incidents.some((i) => i.key === focusKey);

  const review = async (key, value) => {
    setBusyKey(key);
    try {
      const res = await onReview(key, value);
      if (res?.incident) {
        setSaved((prev) => ({
          of: summary,
          byKey: { ...(prev.of === summary ? prev.byKey : {}), [key]: res.incident },
        }));
      }
    } catch {
      // The page already told the person; the drop keeps the answer it had.
    } finally {
      setBusyKey(null);
    }
  };

  // Scroll to the linked drop once, when its row first mounts.
  const focusRef = (el) => {
    if (!el || scrolledTo.current === focusKey) return;
    scrolledTo.current = focusKey;
    el.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  };

  return (
    <div className="atx-field atx-fuel-drops">
      <span className="atx-field-label">Fuel drops (from Fuel checks)</span>
      <span className="atx-field-value">{dropsHeadline(incidents)}</span>
      {focusMissing ? (
        <small className="atx-fuel-drop-note">
          The fuel drop the link pointed at is no longer on this trip: a later check moved or merged
          it.
        </small>
      ) : null}
      {incidents.length ? (
        <ul className="atx-fuel-drop-list">
          {incidents.map((incident) => {
            const view = incidentView(incident);
            const focused = Boolean(focusKey) && incident.key === focusKey;
            const cls = ['atx-fuel-drop', view.waived ? 'is-waived' : '', focused ? 'is-focus' : '']
              .filter(Boolean)
              .join(' ');
            return (
              <li
                key={view.id}
                className={cls}
                ref={focused ? focusRef : undefined}
                aria-current={focused ? 'true' : undefined}
              >
                <div className="atx-fuel-drop-head">
                  <strong>{view.title}</strong>
                  <span className="atx-fuel-drop-when">{fmtIstMinute(view.at)}</span>
                </div>
                <span className="atx-fuel-drop-change">
                  {view.waived ? <s>{view.change}</s> : view.change}
                </span>
                <small className="atx-fuel-drop-meta">
                  {[view.place, view.leg, view.source].filter(Boolean).join(' · ') || '—'}
                </small>
                {view.label || view.evidenceChanged ? (
                  <div className="atx-fuel-drop-status">
                    {view.label ? (
                      <span
                        className={`atx-fuel-drop-chip atx-fuel-drop-chip--${view.waived ? 'waived' : 'real'}`}
                      >
                        {view.label}
                      </span>
                    ) : null}
                    {view.evidenceChanged ? (
                      <span
                        className="atx-fuel-drop-chip atx-fuel-drop-chip--changed"
                        title="The litres or the checks that saw this drop changed after it was answered. The answer stays; look again if it matters."
                      >
                        New evidence since the answer
                      </span>
                    ) : null}
                  </div>
                ) : null}
                {canReview && onReview && incident.key ? (
                  <FuelDropReview
                    view={view}
                    busy={busyKey != null}
                    onReview={(value) => review(incident.key, value)}
                  />
                ) : null}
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
