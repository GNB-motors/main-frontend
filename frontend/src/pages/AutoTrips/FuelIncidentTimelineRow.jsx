import './TripFuelDrops.css';
import { Droplet, Play } from 'lucide-react';
import { fmtClock, fmtDay } from './autoTripFormat';
import { incidentView } from './tripFuelIncidents';

/**
 * A fuel drop from /fuel-checks as its own timeline row, between the stops it
 * happened between — the same shape as a toll row.
 */
export default function FuelIncidentTimelineRow({
  item,
  playable,
  onPlay,
  first = false,
  last = false,
}) {
  const view = incidentView(item.incident);
  return (
    <li
      className={`atx-tl-step atx-tl-step--fuel${view.waived ? ' is-waived' : ''}${first ? ' is-first' : ''}${last ? ' is-last' : ''}`}
    >
      <div className="atx-tl-when">
        <span className="atx-tl-day">{fmtDay(view.at)}</span>
        <span className="atx-tl-clock">{fmtClock(view.at)}</span>
      </div>
      <span className="atx-tl-mark atx-tl-mark--icon atx-tl-mark--fuel" aria-hidden="true">
        <Droplet size={14} strokeWidth={2.2} />
      </span>
      <div className="atx-tl-body">
        <div className="atx-tl-title-row">
          <h3 className="atx-tl-title">{view.title}</h3>
          <span className="atx-tl-pill atx-tl-pill--fuel">{view.change}</span>
        </div>
        <p className="atx-tl-place">
          {[view.label, view.place, view.leg, view.source].filter(Boolean).join(' · ') || '—'}
        </p>
      </div>
      {playable(item.playAt) ? (
        <button
          type="button"
          className="atx-btn atx-btn--sm atx-tl-play"
          aria-label={`Play the replay from the fuel drop at ${fmtClock(view.at)}`}
          onClick={() => onPlay(item.playAt)}
        >
          <Play size={10} fill="currentColor" strokeWidth={0} aria-hidden="true" />
          <span className="atx-tl-play-text">Play</span>
        </button>
      ) : null}
    </li>
  );
}
