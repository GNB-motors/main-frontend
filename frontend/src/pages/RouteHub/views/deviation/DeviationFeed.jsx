import Ico from '../../routeHubIcons.jsx';
import { Empty, RowsSkeleton } from '../../routeHubShared.jsx';
import { inr } from '../../routeHubFormat';
import {
  backAt,
  costBasisLabel,
  costKnown,
  deviationGroupSubtitle,
  deviationGroupTitle,
  distanceText,
  extraBasisLabel,
  extraKnown,
  groupSummaryText,
  enrichmentReason,
  isOpen,
  isRoughCost,
  leftAt,
  legLabel,
  minutesOff,
  shortDay,
} from './deviationRules.js';

const LEG_TONE = {
  LADEN: ['var(--fg-secondary)', 'rgba(100,116,139,.10)'],
  RETURN: ['var(--fg-secondary)', 'rgba(93,93,94,.12)'],
  NONE: ['var(--fg-secondary)', 'rgba(93,93,94,.08)'],
};

/** One word in the row; the full label is the tooltip. */
const LEG_SHORT = { LADEN: 'Loaded', RETURN: 'Empty' };

function LegPill({ trip }) {
  const [c, tint] = LEG_TONE[trip?.leg] || LEG_TONE.NONE;
  return (
    <span className="pill" title={legLabel(trip)} style={{ '--c': c, '--tint': tint }}>
      {LEG_SHORT[trip?.leg] || 'Off-trip'}
    </span>
  );
}

function StatusPill({ d, notJudged }) {
  if (notJudged)
    return (
      <span
        className="pill"
        title="Your trucks have used this road fewer than 2 times, so there is no usual road to compare."
        style={{ '--c': 'var(--fg-secondary)', '--tint': 'rgba(100,116,139,.10)' }}
      >
        Not judged
      </span>
    );
  return isOpen(d) ? (
    <span
      className="pill"
      style={{ '--c': 'var(--nova-bronze-600)', '--tint': 'rgba(240,170,72,.16)' }}
    >
      <Ico n="alert" s={11} />
      Please review
    </span>
  ) : (
    <span
      className="pill"
      style={{ '--c': 'var(--nova-fern-600)', '--tint': 'rgba(37,186,76,.12)' }}
    >
      <Ico n="check" s={11} />
      Reviewed
    </span>
  );
}

function Cost({ d }) {
  const known = costKnown(d);
  return (
    <span className="dev-row-num" title={known ? costBasisLabel(d) : enrichmentReason(d)}>
      <span className="muted">Cost (est.)</span>
      <span
        className="strong"
        style={{ color: known ? 'var(--nova-blaze-700)' : 'var(--fg-tertiary)' }}
      >
        {known ? `${isRoughCost(d) ? '~' : ''}${inr(d.estimatedExtraCostInr)}` : '—'}
      </span>
    </span>
  );
}

/**
 * Deviations grouped by the trip they happened on: the trip names its places
 * and day, each detour under it says when, on which leg, how far off and what
 * it cost. A detour outside any trip says so instead of showing a blank id.
 */
export default function DeviationFeed({
  groups,
  selId,
  onSelect,
  first,
  error,
  pager,
  selectedNotJudged,
}) {
  const events = groups.flatMap((g) => g.events);
  const anyKnown = events.some(extraKnown);
  const time = (date) =>
    new Date(date).toLocaleTimeString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  let body;
  if (groups.length) {
    body = groups.map((g) => (
      <div key={g.key} className="dev-group">
        <div className="dev-group-head">
          <span className="plate">{g.registrationNumber}</span>
          <div className="dev-group-t">
            <b>{deviationGroupTitle(g)}</b>
            <span className="muted">{deviationGroupSubtitle(g)}</span>
          </div>
          <span className="sp" />
          {g.events.length > 1 ? (
            <span className="muted dev-group-sum">{groupSummaryText(g)}</span>
          ) : null}
        </div>
        {g.events.map((d) => (
          <button
            key={d._id}
            type="button"
            className={`dev-row${d._id === selId ? ' sel' : ''}`}
            aria-pressed={d._id === selId}
            onClick={() => onSelect(d._id)}
          >
            <span className="dev-row-when">
              <span className="strong">
                {shortDay(leftAt(d) || d.detectedAt)} · {leftAt(d) ? time(leftAt(d)) : '—'}
                {backAt(d) ? `–${time(backAt(d))}` : ''}
              </span>
              <span className="muted">
                {backAt(d) && leftAt(d) ? `${minutesOff(leftAt(d), backAt(d))} min · ` : ''}
                {distanceText(d)}
              </span>
            </span>
            <LegPill trip={d.trip} />
            {extraKnown(d) ? (
              <>
                <span className="dev-row-num" title={extraBasisLabel(d) ?? undefined}>
                  <span className="muted">Extra</span>
                  <span>+{Number(d.extraKmEstimate).toFixed(1)} km</span>
                </span>
                <Cost d={d} />
              </>
            ) : (
              <span className="dev-row-none muted" title={enrichmentReason(d)}>
                {d.source === 'ROAD_ENGINE' ? 'Off-route distance only' : 'Estimate unavailable'}
              </span>
            )}
            <StatusPill d={d} notJudged={d._id === selId && selectedNotJudged} />
          </button>
        ))}
      </div>
    ));
  } else if (first) {
    body = <RowsSkeleton n={4} />;
  } else {
    body = (
      <Empty
        title={error ? 'Feed unavailable' : 'No deviations match'}
        sub={error || 'Change the filters or date range.'}
        tone={error ? '#C56200' : '#187A32'}
        icon={error ? 'alert' : 'check'}
      />
    );
  }

  return (
    <div className="card">
      <div className="card-head">
        <span style={{ color: 'var(--nova-rage-600)', display: 'flex' }}>
          <Ico n="split" />
        </span>
        <h3>Deviations by trip</h3>
        <span className="sp" />
        <span className="hint">
          {!anyKnown && events.length
            ? 'Extra distance/cost unavailable · select a detour for details'
            : 'Select a detour to see it on the map'}
        </span>
      </div>
      <div className="dev-feed">{body}</div>
      {pager}
    </div>
  );
}
