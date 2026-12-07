import { useApi } from '../../hooks/useApi';
import OpsCard from '../TripOps/shared/OpsCard';
import OpsError from '../TripOps/shared/OpsError';
import OpsSkeleton from '../TripOps/shared/OpsSkeleton';
import OpsEmpty from '../TripOps/shared/OpsEmpty';
import OpsNote from '../TripOps/shared/OpsNote';
import Num from '../../components/ui/Num';
import GradePill from './GradePill';
import { DrivingDnaService } from './DrivingDnaService';
import { drivingDnaResponseSchema } from '../../schemas/drivingDna.schema';

/**
 * This truck's own coarse Driving DNA score — the same number the fleet table
 * shows (GET /api/driving-dna), read for one vehicle. It is a mini score
 * (excess idling + harsh speeding + over-revving), so it says so, and a
 * missing sub-score reads "Not scored", never a silent 0.
 */
export default function VehicleDnaScore({ vehicleId }) {
  const { data, loading, error, refetch } = useApi(
    (signal) =>
      DrivingDnaService.getProfiles({ vehicleId }, signal).then((d) =>
        drivingDnaResponseSchema.parse(d),
      ),
    [vehicleId],
    { enabled: Boolean(vehicleId) },
  );
  const profile = data?.profiles?.[0];

  return (
    <OpsCard
      title="Driving DNA score"
      subtitle="A coarse behaviour score from excess idling, harsh speeding and over-revving. Higher is better."
    >
      {loading && !data ? (
        <OpsSkeleton rows={2} />
      ) : error && !data ? (
        <OpsError error={error} onRetry={refetch} />
      ) : !profile ? (
        <OpsEmpty title="No score yet">
          A score needs enough moving telemetry in the window. It appears after the next nightly
          run.
        </OpsEmpty>
      ) : (
        <div className="ir-stack">
          <GradePill grade={profile.grade} score={profile.drivingScore} />
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
              gap: '8px 20px',
            }}
          >
            {[
              { label: 'Idle', value: profile.idleScore, reason: 'Not scored' },
              { label: 'Speeding', value: profile.speedingScore, reason: 'Not scored' },
              { label: 'Over-rev', value: profile.overRevScore, reason: 'Not scored' },
              {
                label: 'Excess idle ₹',
                value: profile.idleRupees,
                format: 'inr',
                reason: 'Not measured',
              },
            ].map((s) => (
              <div
                key={s.label}
                style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}
              >
                <span style={{ color: 'var(--ds-ink3)' }}>{s.label}</span>
                <Num value={s.value} format={s.format} reason={s.reason} />
              </div>
            ))}
          </div>
          <OpsNote>
            The over-rev part stays unknown when the truck reports no engine rpm; the score then
            blends only idling and speeding. The score is per truck, not per driver.
          </OpsNote>
        </div>
      )}
    </OpsCard>
  );
}
