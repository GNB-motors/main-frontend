import { Skeleton } from '@/components/ui/skeleton';
import { DASH } from '@/utils/redesign/format';
import telematicsRows from '../telematicsRows';
import telematicsSummary from '../telematicsSummary';
import fleetDistance from '../fleetDistance';
import './telematicsMileage.css';
import ViewKpiBar from './ViewKpiBar';

const n = (v) => (v == null ? DASH : Number(v).toLocaleString('en-IN'));
const pct = (share) => (share == null ? DASH : `${Math.round(share * 100)}%`);

function Stat({ title, aside, figure, unit, children }) {
  return (
    <section className="tmil-stat" aria-label={title}>
      <div className="tmil-stat-head">
        <h3>{title}</h3>
        {aside}
      </div>
      <p className="tmil-figure">
        <strong>{figure}</strong>
        {unit ? <span>{unit}</span> : null}
      </p>
      {children}
    </section>
  );
}

/**
 * The hub's top figures while the Telematics view is open: fleet km/L,
 * distance, loaded share and trucks now, for the picked make.
 */
export default function TelematicsSummaryCards({
  vehicles,
  summary: serverSummary = null,
  manufacturer = '',
  loading,
}) {
  const summary =
    serverSummary || (vehicles ? telematicsSummary(telematicsRows(vehicles, { manufacturer })) : null);
  if (loading && !summary) {
    return (
      <div className="tmil-stats" role="status" aria-busy="true">
        <span className="sr-only">Loading…</span>
        {[0, 1, 2, 3].map((i) => (
          <div className="tmil-stat" key={i}>
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-7 w-28" />
            <Skeleton className="h-3 w-40" />
          </div>
        ))}
      </div>
    );
  }
  if (!summary)
    return (
      <ViewKpiBar
        items={['Fleet mileage', 'Distance', 'Loaded vs empty', 'Trucks now'].map((label) => ({
          label,
          value: DASH,
          note: 'Could not load this view’s figures',
        }))}
      />
    );
  const split = summary.split;
  const total = split ? split.loadedKm + split.emptyKm + split.otherKm : 0;
  const width = (v) => `${total > 0 ? Math.min(100, (v / total) * 100) : 0}%`;
  const now = summary.now || {};
  const distance = fleetDistance(summary);
  return (
    <div className="tmil-stats">
      <Stat
        title="Fleet mileage"
        figure={summary.kmPerL == null ? DASH : summary.kmPerL.toFixed(2)}
        unit="km/L · odometer"
      >
        <p className="tmil-stat-note">
          {summary.gpsKmPerL != null ? `${summary.gpsKmPerL} km/L by GPS · ` : ''}
          {summary.measuredTrucks} of {summary.trucks} trucks have distance and diesel
        </p>
      </Stat>
      <Stat
        title="Distance"
        figure={n(distance.value)}
        unit={distance.unit}
        aside={distance.alert ? <span className="tmil-stat-alert">{distance.alert}</span> : null}
      >
        <p className="tmil-stat-note">{distance.note}</p>
      </Stat>
      <Stat title="Loaded vs empty" figure={pct(split?.loadedShare)} unit="of km loaded">
        {split ? (
          <>
            <div
              className="tmil-split"
              role="img"
              aria-label={`Loaded ${n(split.loadedKm)} km, empty ${n(split.emptyKm)} km, outside trips ${n(split.otherKm)} km`}
            >
              <span className="tmil-split-loaded" style={{ width: width(split.loadedKm) }} />
              <span className="tmil-split-empty" style={{ width: width(split.emptyKm) }} />
              <span className="tmil-split-other" style={{ width: width(split.otherKm) }} />
            </div>
            <p className="tmil-stat-note">
              <i className="tmil-key tmil-key--loaded" /> {n(split.loadedKm)} loaded ·{' '}
              <i className="tmil-key tmil-key--empty" /> {n(split.emptyKm)} empty ·{' '}
              <i className="tmil-key tmil-key--other" /> {n(split.otherKm)} outside trips (km) ·
              trip legs of {split.trucks} trucks
            </p>
          </>
        ) : (
          <p className="tmil-stat-note">No finished trip legs in these dates yet</p>
        )}
      </Stat>
      <Stat
        title="Trucks now"
        figure={n(now.LOADED || 0)}
        unit="loaded"
        aside={
          summary.silent ? (
            <span className="tmil-stat-alert">{summary.silent} send no data</span>
          ) : null
        }
      >
        <p className="tmil-stat-note">
          {[
            [now.EMPTY, 'empty'],
            [now.AT_PICKUP, 'at a pickup'],
            [now.AT_DROP, 'at a drop'],
            [now.NO_DROP_FOUND, 'drop not found'],
            [now.NO_TRIP, 'no trip'],
          ]
            .filter(([count]) => count > 0)
            .map(([count, label]) => `${n(count)} ${label}`)
            .join(' · ') || 'No other trucks'}
        </p>
      </Stat>
    </div>
  );
}
