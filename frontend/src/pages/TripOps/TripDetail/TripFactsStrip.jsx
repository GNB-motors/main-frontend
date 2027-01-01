import InfoTip from '../../../components/redesign/InfoTip';
import { formatINR } from '../../../utils/formatters';
import { PARTIAL_LABEL } from '../../../utils/measured';
import { minutesOnRoad, titleCasePlace } from '../../AutoTrips/tripListModel';
import { partialFlags, runKmOf, runningCostAmount } from '../../AutoTrips/tripMeasureModel';
import TripCostNote from '../../AutoTrips/TripCostNote';
import { fmtDayTime, fmtDuration, fmtKm } from '../../AutoTrips/autoTripFormat';

/**
 * The trip's measured numbers at a glance (left plant, drop, loaded run,
 * running time, driver, running cost), each with where it came from. Moved
 * unchanged out of AutoTripDetailPage; unknown is a dash with its reason.
 */
export default function TripFactsStrip({ trip, dest, open, lastDrop, nextLine, onRetry }) {
  const plantMin = trip.durations?.plantMin;
  const runKm = runKmOf(trip);
  const hasDrop = Boolean(lastDrop?.arrivedAt) && !open;
  const partial = partialFlags(trip);
  const runningCost = runningCostAmount(trip);
  const runTime = trip.durations?.ladenMin ?? trip.durations?.transitMin;
  const onRoadMin = minutesOnRoad(trip);
  const driverName = trip.driver?.name || trip.driver?.mobileNumber;
  return (
    <dl className="atx-facts tdx-facts" aria-label="Trip at a glance">
      <div className="atx-fact">
        <dt>Left plant</dt>
        <dd className={trip.pickup?.departedAt ? '' : 'is-quiet'}>
          {trip.pickup?.departedAt ? fmtDayTime(trip.pickup.departedAt) : '—'}
        </dd>
        <small>
          {plantMin != null || trip.pickup?.dwellMin != null
            ? `${fmtDuration(plantMin ?? trip.pickup.dwellMin)} at the plant`
            : 'time at plant not recorded'}
        </small>
      </div>
      <div className="atx-fact">
        <dt>{trip.extraDrops?.length ? 'Last drop' : 'Arrived at drop'}</dt>
        <dd className={lastDrop?.arrivedAt && !open ? '' : 'is-quiet'}>
          {lastDrop?.arrivedAt && !open ? fmtDayTime(lastDrop.arrivedAt) : '—'}
        </dd>
        <small>
          {open
            ? nextLine || 'still on the way'
            : lastDrop?.arrivedAt
              ? trip.extraDrops?.length
                ? `${trip.extraDrops.length + 1} drops`
                : dest.text
              : dest.text}
        </small>
      </div>
      <div className="atx-fact">
        <dt>Loaded run</dt>
        <dd className={runKm != null ? '' : 'is-quiet'}>
          {runKm != null ? fmtKm(runKm) : hasDrop ? 'Not measured' : '—'}
          {partial.km ? <span className="atx-chip atx-chip--watch">{PARTIAL_LABEL}</span> : null}
        </dd>
        <small>
          {runKm == null
            ? hasDrop
              ? 'no odometer or GPS distance'
              : 'needs a known drop'
            : trip.km?.ladenOdo > 0
              ? 'from the odometer'
              : trip.km?.ladenSource === 'road'
                ? 'from road-matched distance'
                : trip.km?.ladenSource === 'path'
                  ? 'from the GPS path'
                  : 'distance source not recorded'}
        </small>
      </div>
      <div className="atx-fact">
        <dt>Running time</dt>
        <dd className={runTime != null ? '' : 'is-quiet'}>
          {runTime != null
            ? fmtDuration(runTime)
            : onRoadMin != null
              ? fmtDuration(onRoadMin)
              : '—'}
        </dd>
        <small>
          {runTime != null
            ? 'plant to last drop'
            : onRoadMin != null
              ? 'since it left, so far'
              : 'needs a known drop'}
        </small>
      </div>
      <div className="atx-fact">
        <dt>Driver</dt>
        <dd className={driverName ? '' : 'is-quiet'} title={driverName || undefined}>
          {driverName ? titleCasePlace(driverName) : 'No driver'}
        </dd>
        <small>
          {driverName ? (
            trip.driver?.mobileNumber || 'assigned when it left'
          ) : trip.driverResolution?.status === 'UNAVAILABLE' ? (
            <>
              driver lookup did not answer{' '}
              <button type="button" className="atx-inline-link" onClick={onRetry}>
                Retry
              </button>
            </>
          ) : (
            'no driver is linked to this trip'
          )}
        </small>
      </div>
      <div className="atx-fact">
        <dt className="atx-cost-heading">
          <span className="atx-cost-title">
            Running cost
            <InfoTip
              text="Fuel cost plus estimated vehicle maintenance cost based on distance travelled, covering things like tyres and servicing. This is an estimate, not an actual maintenance bill. When the full cost is unavailable, only known costs are shown as partly measured."
              label="How running cost is estimated"
            />
          </span>
        </dt>
        <dd className={runningCost.inr != null ? '' : 'is-quiet'}>
          {runningCost.inr != null ? formatINR(runningCost.inr) : '—'}
        </dd>
        {runningCost.partial || partial.fuel ? (
          <span className="atx-chip atx-chip--watch atx-cost-badge">{PARTIAL_LABEL}</span>
        ) : null}
        <TripCostNote trip={trip} />
      </div>
    </dl>
  );
}
