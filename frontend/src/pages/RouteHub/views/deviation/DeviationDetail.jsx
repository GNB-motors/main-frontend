import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Ico from '../../routeHubIcons.jsx';
import { Empty, Seg, Skel } from '../../routeHubShared.jsx';
import { fmtDT } from '../../routeHubFormat';
import { trackLink } from '../../../../utils/redesign/links.js';
import {
  clock,
  costBasisLabel,
  costKnown,
  extraBasisLabel,
  extraKnown,
  enrichmentReason,
  deviationGroupSubtitle,
  deviationGroupTitle,
  legLabel,
  minutesOff,
} from './deviationRules.js';
import { mapModel, timelineModel } from './deviationMapModel.js';
import { LAYER_COLOUR } from './deviationLayers.js';
import { deviationDetailModel } from './deviationDetailModel.js';
import DeviationMap from './DeviationMap.jsx';
import DeviationTimeline from './DeviationTimeline.jsx';
import DeviationReview from './DeviationReview.jsx';

const ZOOMS = [
  { value: 'detour', label: 'Detour' },
  { value: 'trip', label: 'Whole trip' },
];

/** Replay opens this long before the detour and runs this long after it. */
const REPLAY_PAD_MS = 15 * 60000;

const km = (n, digits = 1) => (n == null ? '—' : `${Number(n).toFixed(digits)} km`);

function Fact({ k, v, tone, title }) {
  return (
    <div>
      <div className="k">{k}</div>
      <div className="v" style={tone ? { color: tone } : undefined} title={title}>
        {v}
      </div>
    </div>
  );
}

/** The detour's own time on the truck's track, whichever trip it was on, if any. */
function replayTo(registrationNumber, startAt, endAt) {
  if (!registrationNumber || !startAt) return null;
  const start = new Date(startAt).getTime();
  const end = endAt ? new Date(endAt).getTime() : start;
  return trackLink({
    reg: registrationNumber,
    from: new Date(start - REPLAY_PAD_MS),
    to: new Date(end + REPLAY_PAD_MS),
    at: new Date(start),
  });
}

/** Only the layers on the map right now, so the legend never names a line that is not there. */
function Legend({ layers, sampleCount, wholeTrip }) {
  if (!layers) return null;
  return (
    <div className="ov chipcard legend" style={{ bottom: 14, left: 14 }}>
      {layers.usualLines.length ? (
        <span>
          <i className="dot" style={{ background: LAYER_COLOUR.usual }} />
          Usual route{sampleCount ? ` (from ${sampleCount} trips)` : ''}
        </span>
      ) : null}
      {layers.driven.length > 1 ? (
        <span title="GPS points, not matched to roads">
          <i style={{ background: layers.judged ? LAYER_COLOUR.detour : LAYER_COLOUR.unjudged }} />
          {layers.judged ? 'Off the usual route' : 'Driven, not judged'} (GPS points)
        </span>
      ) : null}
      {wholeTrip && layers.approach.length + layers.laden.length ? (
        <span>
          <i style={{ background: LAYER_COLOUR.trip }} />
          Whole trip as driven
        </span>
      ) : null}
    </div>
  );
}

function Stops({ model, loading }) {
  if (!model.stopsChecked) {
    return (
      <p className="dev-stops__empty">
        {loading ? 'Checking the stops…' : 'Stops not checked for this detour.'}
      </p>
    );
  }
  if (!model.stopsDuring.length) {
    return <p className="dev-stops__empty">Didn&apos;t stop while off the usual road.</p>;
  }
  return (
    <ul className="dev-stops__list">
      {model.stopsDuring.map((stop) => (
        <li key={stop.key}>
          <span>
            Stopped {stop.durationMin != null ? `${stop.durationMin} min` : '—'}
            {stop.placeName ? ` near ${stop.placeName}` : ''}
          </span>
          <span className="dev-stops__time">
            {stop.startAt ? clock(stop.startAt) : '—'}
            {stop.endAt ? `–${clock(stop.endAt)}` : ''}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * The selected deviation: which trip it was on, the map of the trip with the
 * detour highlighted, a timeline of the trip, the facts, and the review action.
 *
 * The rules here: the header says which run it was and where it went; Replay
 * opens Track mode at the detour's own time; the cost is an em dash when it
 * is unknown and never a zero; and the stops while the truck was off its
 * usual road are listed as FACTS - where and for how long, with no reason
 * and no judgement, or as not checked.
 */
export default function DeviationDetail({
  row,
  detail,
  loading,
  error,
  siblings,
  onSelect,
  onReview,
  reviewBusy,
}) {
  const [zoom, setZoom] = useState('detour');
  const layers = useMemo(() => mapModel(detail), [detail]);

  if (!row) {
    return (
      <div className="card detailmap">
        <Empty title="No deviation selected" sub="Pick one from the list to see it on the map." />
      </div>
    );
  }

  const trip = row.trip;
  const tripId = trip?.autoTripId ? String(trip.autoTripId) : null;
  const event = detail?.event || row;
  const model = deviationDetailModel(detail, row);
  const exitAt = model.exitAt;
  const rejoinAt = model.rejoinAt;
  const waiting = loading && !detail;
  const minutes = minutesOff(exitAt, rejoinAt) ?? event.durationMin;
  const replay = replayTo(row.registrationNumber, exitAt, rejoinAt ?? event.endedAt);
  const timeline = timelineModel(detail, siblings);

  return (
    <div className="card detailmap">
      <div className="card-head dev-head">
        <span className="plate">{row.registrationNumber}</span>
        <div className="dev-head-t">
          <h3>{deviationGroupTitle(row)}</h3>
          <span className="muted">
            {model.header
              ? model.header
              : trip
                ? `${legLabel(trip)} · left the plant ${trip.ladenFrom ? fmtDT(new Date(trip.ladenFrom)) : '—'}`
                : deviationGroupSubtitle(row)}
          </span>
        </div>
        <span className="sp" />
        {tripId && !timeline?.outsideTrip ? (
          <Link className="btn btn--sm" to={`/auto-trips/${tripId}?deviation=${row._id}`}>
            <Ico n="route" s={12} />
            Open trip
          </Link>
        ) : null}
        {replay ? (
          <Link className="btn btn--sm" to={replay}>
            <Ico n="play" s={12} />
            Replay
          </Link>
        ) : null}
      </div>

      <div className="mapbox dev-map">
        <DeviationMap detail={detail} zoom={zoom} />
        <div className="ov" style={{ top: 12, left: 12 }}>
          <Seg options={ZOOMS} value={zoom} onChange={setZoom} />
        </div>
        {loading && !detail ? (
          <div className="ov chipcard" style={{ top: 12, right: 12 }}>
            Loading the trip…
          </div>
        ) : null}
        {error ? (
          <div className="ov chipcard" style={{ top: 12, right: 12, color: 'var(--tone-warn)' }}>
            Could not load the map for this deviation.
          </div>
        ) : null}
        {model.noUsualRoadCaption ? (
          <div className="ov chipcard" style={{ bottom: 54, left: 14, color: 'var(--rd-ink-2)' }}>
            {model.noUsualRoadCaption}
          </div>
        ) : null}
        <Legend
          layers={layers}
          sampleCount={detail?.corridor?.sampleCount}
          wholeTrip={zoom === 'trip'}
        />
      </div>

      {detail ? (
        <DeviationTimeline model={timeline} onSelect={onSelect} />
      ) : (
        <div className="dev-tl">
          <Skel h={10} />
        </div>
      )}

      <div className="perkm dev-facts">
        <Fact k="Left usual route" v={exitAt && !waiting ? clock(exitAt) : '—'} />
        <Fact
          k="Back on usual route"
          v={waiting ? '—' : rejoinAt ? clock(rejoinAt) : 'Not seen returning'}
        />
        <Fact k="Off route for" v={minutes != null && !waiting ? `${minutes} min` : '—'} />
        {event.offRouteKm != null ? (
          <Fact k="Driven on other roads" v={km(event.offRouteKm)} />
        ) : (
          <Fact k="Farthest from usual route" v={km(event.maxOffKm)} />
        )}
        <Fact
          k={
            extraKnown(event) && extraBasisLabel(event)
              ? `Extra distance (est., ${extraBasisLabel(event)})`
              : 'Extra distance (est.)'
          }
          v={extraKnown(event) ? `+${km(event.extraKmEstimate)}` : '—'}
          title={extraKnown(event) ? undefined : enrichmentReason(event)}
        />
        <Fact
          k={costKnown(event) ? `Extra cost (est., ${costBasisLabel(event)})` : 'Extra cost (est.)'}
          v={costKnown(event) ? model.cost : '—'}
          title={costKnown(event) ? costBasisLabel(event) : enrichmentReason(event)}
        />
      </div>
      {!extraKnown(event) || !costKnown(event) ? (
        <p className="muted" style={{ padding: '0 16px' }}>
          {enrichmentReason(event)}
        </p>
      ) : null}

      {/* Facts only: where it stopped while off the usual road, and for how
          long. No reason, no judgement - the owner decides. */}
      <div className="dev-stops">
        <h4 className="dev-stops__title">Stops while off the usual road</h4>
        <Stops model={model} loading={waiting} />
      </div>

      {model.hasUsualRoad ? (
        <DeviationReview key={event._id} event={event} busy={reviewBusy} onReview={onReview} />
      ) : null}
    </div>
  );
}
