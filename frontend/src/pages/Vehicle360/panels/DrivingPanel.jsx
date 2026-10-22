import useApi from '../../../hooks/useApi';
import FleetDataService from '../../../services/FleetDataService';
import PanelErrorBoundary from '../../../components/cluster/PanelErrorBoundary';
import EmptyState from '../../../components/cluster/EmptyState';
import { formatNum } from '../../../utils/formatters';

/**
 * Driving, for this one truck: the DNA behaviour score and the optimal-speed
 * advisory, both read per-vehicle.
 *
 * Both are precomputed sweeps, not request-path maths — the scores exist only
 * after their cron has run, and both are behind a per-org feature flag. A 404
 * from either means the flag is off for this organization, NOT that the truck
 * has no driving record, and the copy says so. Rendering "no data" for a
 * feature that was never switched on is how a page teaches its users to
 * distrust it.
 */
function unavailableReason(err) {
  if (err?.status === 404) {
    return 'This organization has the advisory switched off, so no profile is computed for its trucks. That is a setting, not a missing record for this vehicle.';
  }
  return 'The request did not complete, so nothing can be said about this truck\'s driving from it.';
}

function Grade({ value, grade }) {
  if (value == null && !grade) return <span className="v360-metric-sub">not scored yet</span>;
  return (
    <span className="v360-metric">
      <span className="v360-metric-label">Score</span>
      <span className="v360-metric-value">
        {value != null ? formatNum(value) : '—'}
        {grade ? ` · ${grade}` : ''}
      </span>
    </span>
  );
}

export default function DrivingPanel({ vehicleId }) {
  const dna = useApi(
    (signal) => FleetDataService.getDrivingDna({ vehicleId, limit: 5 }, signal),
    [vehicleId],
    { enabled: Boolean(vehicleId) },
  );
  const speed = useApi(
    (signal) => FleetDataService.getOptimalSpeed({ vehicleId, limit: 5 }, signal),
    [vehicleId],
    { enabled: Boolean(vehicleId) },
  );

  if (!vehicleId) {
    return (
      <EmptyState
        title="No fleet-master record for this truck"
        hint="Both the behaviour score and the speed advisory are stored against the vehicle, so a registration the fleet master does not know cannot have either. Add the vehicle to the fleet first."
      />
    );
  }

  const dnaProfile = dna.data?.profiles?.[0] || null;
  const speedProfile = speed.data?.profiles?.[0] || null;

  return (
    <PanelErrorBoundary name="vehicle-driving">
      <div className="v360-panel">
        <section className="v360-card">
          <div className="v360-card-head">
            <p className="v360-card-title">Driving</p>
            <span className="v360-card-lede">
              Behaviour score and speed advisory, both computed per vehicle by their own nightly
              sweep.
            </span>
          </div>

          {dna.error || speed.error ? (
            <EmptyState
              title="Driving advisories are not available here"
              hint={`${unavailableReason(dna.error || speed.error)} Both surfaces are behind a per-organization feature flag.`}
            />
          ) : (
            <>
              <div className="v360-card-head">
                <p className="v360-card-title">Driving behaviour</p>
                <span className="v360-card-lede">Source: Driving-DNA sweep</span>
              </div>
              {dnaProfile ? (
                <>
                  <div className="v360-metrics">
                    <Grade value={dnaProfile.drivingScore} grade={dnaProfile.grade} />
                  </div>
                  <p className="v360-card-lede">
                    {dnaProfile.windowFrom
                      ? `Window ${String(dnaProfile.windowFrom).slice(0, 10)} → ${String(dnaProfile.windowTo || '').slice(0, 10)}. `
                      : ''}
                    {dnaProfile.sampleCount != null
                      ? `Scored from ${dnaProfile.sampleCount} moving samples. `
                      : ''}
                    A coarse blend of idling, harsh speeding and over-revving — the gear and
                    coasting signals a full behaviour profile needs are not in any feed yet.
                  </p>
                </>
              ) : (
                <EmptyState
                  title="No behaviour score for this truck yet"
                  hint="The score needs moving telemetry — idling and speeding events — inside the sweep's own lookback window. This truck has none there yet, so the sweep has written nothing. It is not a bad score; there is no score."
                />
              )}

              <div className="v360-card-head">
                <p className="v360-card-title">Efficient speed band</p>
                <span className="v360-card-lede">Source: optimal-speed sweep</span>
              </div>
              {speedProfile ? (
                <>
                  <div className="v360-metrics">
                    {speedProfile.optimalMinKmh != null ? (
                      <span className="v360-metric">
                        <span className="v360-metric-label">Best band</span>
                        <span className="v360-metric-value">
                          {formatNum(speedProfile.optimalMinKmh)}–
                          {formatNum(speedProfile.optimalMaxKmh)} km/h
                        </span>
                      </span>
                    ) : null}
                    {speedProfile.avgSpeedKmh != null ? (
                      <span className="v360-metric">
                        <span className="v360-metric-label">This truck&rsquo;s average</span>
                        <span className="v360-metric-value">
                          {formatNum(speedProfile.avgSpeedKmh)} km/h
                        </span>
                      </span>
                    ) : null}
                    {speedProfile.potentialSavingsL != null ? (
                      <span className="v360-metric">
                        <span className="v360-metric-label">Recoverable</span>
                        <span className="v360-metric-value">
                          {formatNum(speedProfile.potentialSavingsL, { decimals: 1 })} L
                        </span>
                      </span>
                    ) : null}
                  </div>
                  <p className="v360-card-lede">
                    {speedProfile.windowFrom
                      ? `Window ${String(speedProfile.windowFrom).slice(0, 10)} → ${String(speedProfile.windowTo || '').slice(0, 10)}. `
                      : ''}
                    {speedProfile.pctDistanceInOptimalBand != null
                      ? `${formatNum(speedProfile.pctDistanceInOptimalBand)}% of this truck's distance ran inside its best band. `
                      : ''}
                    The band is the speed at which THIS truck is most efficient, learned from its
                    own history — not a fleet rule, and not a number any truck is graded against.
                  </p>
                </>
              ) : (
                <EmptyState
                  title="No speed band for this truck yet"
                  hint="The advisory needs windows that carry both distance and fuel, matched to moving-speed samples. iALERT trucks report one row a day rather than hourly tiles, which this sweep deliberately does not read — so an iALERT truck shows nothing here by design. That is a blank, not a wrong number."
                />
              )}
            </>
          )}
        </section>
      </div>
    </PanelErrorBoundary>
  );
}