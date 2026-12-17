import Link from '../DigestLink';
import { ArrowUpRight, Fuel } from 'lucide-react';
import { OperationalView } from '@/components/operationalCharts/OperationalView';
import { dated, difference } from '@/components/operationalCharts/chartData';
import InfoTip from '@/components/redesign/InfoTip';
import ToneBadge from '@/components/redesign/ToneBadge';
import { PARTIAL_LABEL } from '../../../utils/measured';
import { missingPartsLabel, runningCoverageLine, runningDistance } from '../measuredDistance';
import { formatIstDate } from '../../../utils/redesign/format';
import { fleetDestination } from '@/utils/redesign/fleetDestination';
import DigestSkeleton from './DigestSkeleton';
import digestExplain from '../digestExplain';
import { istDayString } from '../../../utils/dateUtils';

/** "41 trips" from a story card's big line ("41 trips · 4,820 km"). */
const tripsOf = (card) => {
  const match = /([\d,]+)\s+trips?\b/i.exec(card?.big || '');
  return match ? `${match[1]} ${match[1] === '1' ? 'trip' : 'trips'}` : null;
};

const fmt = (value) =>
  value == null ? '—' : value.toLocaleString('en-IN', { maximumFractionDigits: 1 });

function Panel({
  title,
  info = null,
  to,
  day,
  days,
  children,
  className = '',
  loading = false,
  skeleton = 'list',
}) {
  const destination = fleetDestination(to);
  return (
    <section className={`db-card ${className}`}>
      <header className="db-card-head">
        <h3>{title}</h3>
        {info ? <InfoTip text={info} label={`About ${title}`} /> : null}
        {destination ? (
          <span className="db-card-action">
            <Link className="db-link" to={destination} day={day} days={days}>
              Open <ArrowUpRight size={13} />
            </Link>
          </span>
        ) : null}
      </header>
      {loading ? (
        <DigestSkeleton variant={skeleton} label={`Loading ${title.toLowerCase()}`} />
      ) : (
        children
      )}
    </section>
  );
}

/**
 * Two performance cards for the "Running, fuel and drivers" row: loaded vs
 * empty distance for the report day, and seven days of measured fuel. They
 * render as siblings so the parent grid can place them beside the driver
 * lists.
 */
export default function FleetAnalytics({
  model,
  fuel,
  fuelTrend,
  loading,
  loadingSections = {},
  day,
}) {
  const { loadedKm, emptyKm } = model;
  const distance = runningDistance(loadedKm, emptyKm);
  const measured = loadedKm != null || emptyKm != null;
  const complete = distance.complete;
  // A total is only published when both legs were measured; one known leg is
  // not a total, and the missing leg is said out loud.
  const total = distance.total;
  const legLine = runningCoverageLine(distance, fmt);
  const missingParts = missingPartsLabel(model.runsMissingParts);
  const partial = Boolean(
    model.runningPartial || model.runsPartial || model.runningCoveragePartial,
  );
  const knownDays = fuelTrend.filter((d) => d.litres != null);
  const summary = fuelTrend.reduce((sum, d) => sum + (d.litres ?? 0), 0);
  const runningWhy = digestExplain.running(day === istDayString(new Date()));

  return (
    <>
      <Panel
        title="Loaded vs empty running"
        day={day}
        info={runningWhy}
        to={
          model.loadedTrips != null && day
            ? `/intelligence?tab=runs&sort=emptyKm&from=${day}&to=${day}`
            : model.cards.loaded?.link?.to || '/auto-trips'
        }
        className="db-running"
        loading={loadingSections.running ?? (loading && !measured)}
        skeleton="chart"
      >
        {!measured ? (
          <p className="db-empty-line">
            {loading
              ? 'Loading distance…'
              : `— ${model.runningReason || 'Loaded and empty distance are not available for this day.'}`}
            {partial ? (
              <>
                {' '}
                <ToneBadge tone="watch">{PARTIAL_LABEL}</ToneBadge>
              </>
            ) : null}
          </p>
        ) : (
          <>
            <div className="db-big-number">
              {fmt(total)} <span>km attributed</span>
            </div>
            {complete && total > 0 ? (
              <div
                className="db-split"
                role="img"
                aria-label={`Loaded ${fmt(loadedKm)} km, empty ${fmt(emptyKm)} km`}
              >
                <span
                  className="db-split-loaded"
                  style={{ width: `${(loadedKm / total) * 100}%` }}
                />
                <span className="db-split-empty" style={{ width: `${(emptyKm / total) * 100}%` }} />
              </div>
            ) : complete && total === 0 ? (
              <p className="db-muted">No attributed running distance for this day.</p>
            ) : null}
            {!complete ? (
              <p className="db-muted">
                <ToneBadge tone="watch">{PARTIAL_LABEL}</ToneBadge> {legLine}
              </p>
            ) : partial ? (
              <p className="db-muted">
                <ToneBadge tone="watch">{PARTIAL_LABEL}</ToneBadge> Some distance was not measured.
              </p>
            ) : null}
            {loadedKm == null && model.loadedOpenTrips > 0 ? (
              <p className="db-muted">
                Loaded distance is pending for {fmt(model.loadedOpenTrips)} ongoing{' '}
                {model.loadedOpenTrips === 1 ? 'trip' : 'trips'}.
              </p>
            ) : null}
            <dl className="db-kv db-kv--keyed">
              <div>
                <dt>
                  <i className="db-key db-key--loaded" />
                  Loaded
                </dt>
                <dd>
                  {fmt(loadedKm)} km
                  <small>
                    {[
                      complete && total > 0 ? `${((loadedKm / total) * 100).toFixed(1)}%` : null,
                      model.loadedTrips != null
                        ? `${fmt(model.loadedTrips)} trips`
                        : tripsOf(model.cards.loaded),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </small>
                </dd>
              </div>
              <div>
                <dt>
                  <i className="db-key db-key--empty" />
                  Empty
                </dt>
                <dd>
                  {fmt(emptyKm)} km
                  <small>
                    {complete && total > 0
                      ? `${((emptyKm / total) * 100).toFixed(1)}%`
                      : emptyKm == null
                        ? 'Not measured'
                        : null}
                  </small>
                </dd>
              </div>
              {model.runsUnknownKm > 0 ? (
                <div>
                  <dt>Unknown distance</dt>
                  <dd>
                    {fmt(model.runsUnknownKm)} km
                    <small>Neither loaded nor empty</small>
                  </dd>
                </div>
              ) : null}
            </dl>
          </>
        )}
        {missingParts ? <p className="db-muted">{missingParts}</p> : null}
        {model.runningCoverage ? <p className="db-muted">{model.runningCoverage}</p> : null}
      </Panel>

      <Panel
        title="Fuel, last 7 days"
        day={day}
        days={7}
        info={digestExplain.fuelWeek()}
        to="/mileage"
        className="db-fuel"
        loading={fuel.loading && !fuel.data}
        skeleton="chart"
      >
        {fuel.error ? (
          <p className="db-empty-line">
            Fuel history could not load.{' '}
            <button type="button" className="db-link" onClick={fuel.refetch}>
              Retry
            </button>
          </p>
        ) : knownDays.length === 0 ? (
          <div className="db-people-empty">
            <Fuel size={20} aria-hidden="true" />
            <p className="db-empty-line">No engine consumption readings in this window.</p>
          </div>
        ) : (
          <>
            <div className="db-big-number">
              {fmt(summary)} L <span>recorded consumption</span>
            </div>
            <p className="db-muted">
              {knownDays.length} of 7 days with readings
              {knownDays.some((d) => d.partial) ? ' · partial coverage' : ''}
            </p>
            <OperationalView
              initialMode="chart"
              charts={() => {
                const completeDays = knownDays.filter((d) => !d.partial);
                const baseline =
                  completeDays.length > 1
                    ? completeDays.reduce((sum, d) => sum + d.litres, 0) / completeDays.length
                    : null;
                return [
                  {
                    type: 'area',
                    title:
                      baseline == null
                        ? 'Recorded daily engine consumption'
                        : 'Daily diesel vs measured-day average',
                    unit: 'L',
                    note:
                      baseline == null
                        ? 'Showing recorded volume for the selected week.'
                        : 'Compares recorded fleet volume across measured days without partial coverage. Truck counts and workload may vary.',
                    positive: baseline == null ? null : 'Above average volume',
                    negative: baseline == null ? null : 'Below average volume',
                    negativeTone: 'watch',
                    points: dated(
                      fuelTrend,
                      (d) => d.day,
                      (d) =>
                        baseline == null
                          ? d.litres
                          : d.partial
                            ? null
                            : difference(d.litres, baseline),
                      (d) => [
                        ['Recorded consumption', d.litres, 'L'],
                        ['Measured trucks', d.measuredTrucks],
                        ['Baseline', baseline, 'L'],
                      ],
                    ),
                  },
                ];
              }}
            >
              <table className="operational-data-table">
                <thead>
                  <tr>
                    <th scope="col">Day (IST)</th>
                    <th scope="col">Diesel</th>
                    <th scope="col">Trucks</th>
                  </tr>
                </thead>
                <tbody>
                  {fuelTrend.map((d) => (
                    <tr key={d.day}>
                      <th scope="row">{formatIstDate(new Date(`${d.day}T12:00:00+05:30`))}</th>
                      <td>
                        {d.litres == null
                          ? 'Unavailable'
                          : `${fmt(d.litres)} L${d.partial ? ' · partial' : ''}`}
                      </td>
                      <td>{fmt(d.measuredTrucks)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </OperationalView>
          </>
        )}
      </Panel>
    </>
  );
}
