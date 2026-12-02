import MetricDisputeButton from '../../components/learning/MetricDisputeButton';
import { useEffect } from 'react';
import { Activity, RotateCw } from 'lucide-react';
import PageShell from '../../components/ui/PageShell';
import PanelErrorBoundary from '../../components/cluster/PanelErrorBoundary';
import { Button } from '../../components/ui/button';
import { useApi } from '../../hooks/useApi';
import { DrivingDnaService } from './DrivingDnaService';
import { drivingDnaResponseSchema } from '../../schemas/drivingDna.schema';
import Num from '../../components/ui/Num';
import { GradePill } from './GradePill';
import logger from '../../utils/logger';

const CARD_BORDER = '1px solid color-mix(in srgb, var(--cluster-text) 16%, transparent)';

/** A DNA sub-score: a number, or an honest dash with the reason beside it. */
function scoreCell(score) {
  return <Num value={score} reason="Not scored" />;
}

export default function VehicleScores({ embedded = false }) {
  const { data, loading, error, errorInfo, refetch } = useApi(
    (signal) =>
      DrivingDnaService.getProfiles({}, signal).then((d) => drivingDnaResponseSchema.parse(d)),
    [],
  );

  const profiles = data?.profiles ?? [];
  const avgScore = data?.summary?.avgScore;

  // The raw failure (validation or transport detail) goes to the logger; the
  // owner only ever reads plain words.
  useEffect(() => {
    if (!error) return;
    logger.error('ui', 'Driving DNA: the profiles failed', {
      status: errorInfo.status,
      kind: errorInfo.kind,
      message: error?.message ?? String(error),
    });
  }, [error, errorInfo]);

  return (
    <div className={embedded ? undefined : 'cluster-page'}>
      <PageShell
        embedded={embedded}
        title="Driving DNA"
        subtitle="A coarse per-vehicle behaviour score from excess idling, harsh speeding and over-revving."
      >
        <PanelErrorBoundary name="driving-dna">
          {loading && !data ? (
            <div className="text-dim p-6 text-sm">Loading driving-DNA profiles…</div>
          ) : error ? (
            <div className="p-6 text-sm" role="alert" style={{ color: 'var(--critical)' }}>
              <p className="m-0 font-semibold">{errorInfo.title}</p>
              <p className="m-0 mt-1">{errorInfo.message}</p>
              {errorInfo.retryable ? (
                <Button className="mt-3" variant="outline" size="sm" onClick={() => refetch?.()}>
                  <RotateCw size={14} aria-hidden="true" />
                  Retry
                </Button>
              ) : null}
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div
                className="ov-panel p-3 text-xs leading-relaxed"
                style={{
                  border: '1px dashed color-mix(in srgb, var(--cluster-text) 20%, transparent)',
                  color: 'var(--cluster-text-dim)',
                }}
              >
                Coarse score: gear, coasting and engine-load are not in the vehicle feed, so this
                blends idling and speeding (strong) with over-revving (thin). Per vehicle, not per
                driver.
              </div>

              <div className="ov-kpi" style={{ border: CARD_BORDER }}>
                <span className="ov-kpi-label">
                  <Activity size={13} />
                  Fleet average score
                </span>
                <span className="ov-kpi-value">
                  <Num value={avgScore} reason="No profiles yet" />
                </span>
                <span className="ov-kpi-sub">0–100, higher is better</span>
              </div>

              {profiles.length === 0 ? (
                <div className="text-dim p-4 text-sm">
                  No profiles yet — the sweep needs enough moving telemetry per vehicle.
                </div>
              ) : (
                <div className="ov-panel overflow-x-auto p-0" style={{ border: CARD_BORDER }}>
                  <table className="w-full text-sm" style={{ color: 'var(--cluster-text)' }}>
                    <thead>
                      <tr className="text-dim text-left text-xs uppercase tracking-wide">
                        <th className="p-3">Vehicle</th>
                        <th className="p-3">Score</th>
                        <th className="num p-3 text-right">Idle</th>
                        <th className="num p-3 text-right">Speeding</th>
                        <th className="num p-3 text-right">Over-rev</th>
                        <th className="num p-3 text-right">Excess idle ₹</th>
                      </tr>
                    </thead>
                    <tbody>
                      {profiles.map((p) => (
                        <tr
                          key={p._id || p.registrationNumber}
                          style={{ borderTop: '1px solid var(--hairline)' }}
                        >
                          <td className="p-3 font-semibold">{p.registrationNumber || 'Unknown'}</td>
                          <td className="p-3">
                            <GradePill grade={p.grade} score={p.drivingScore} />
                            <MetricDisputeButton
                              subjectType="VEHICLE"
                              subjectId={
                                typeof p.vehicleId === 'object'
                                  ? p.vehicleId?._id
                                  : p.vehicleId || p.registrationNumber
                              }
                              metric="VEHICLE_DRIVING_SCORE"
                              label="Vehicle driving score"
                              value={p.drivingScore}
                            />
                          </td>
                          <td className="num p-3 text-right">{scoreCell(p.idleScore)}</td>
                          <td className="num p-3 text-right">{scoreCell(p.speedingScore)}</td>
                          <td className="num p-3 text-right">{scoreCell(p.overRevScore)}</td>
                          <td className="num p-3 text-right">
                            <Num value={p.idleRupees} format="inr" reason="Not measured" />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </PanelErrorBoundary>
      </PageShell>
    </div>
  );
}
