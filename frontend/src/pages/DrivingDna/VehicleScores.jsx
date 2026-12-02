import { useEffect } from 'react';
import { AlertCircle } from 'lucide-react';
import PageShell from '../../components/ui/PageShell';
import PanelErrorBoundary from '../../components/cluster/PanelErrorBoundary';
import MetricDisputeButton from '../../components/learning/MetricDisputeButton';
import OpsCard from '../TripOps/shared/OpsCard';
import OpsStat from '../TripOps/shared/OpsStat';
import OpsNote from '../TripOps/shared/OpsNote';
import OpsPill from '../TripOps/shared/OpsPill';
import DataTable from '../../components/ui/DataTable';
import Num from '../../components/ui/Num';
import { useApi } from '../../hooks/useApi';
import { DrivingDnaService } from './DrivingDnaService';
import { drivingDnaResponseSchema } from '../../schemas/drivingDna.schema';
import { formatNum, isKnownNumber } from '../../utils/formatters';
import logger from '../../utils/logger';
import '../../components/learning/reviewSurfaces.css';
import '../TripOps/shared/tripOps.css';

const GRADE_TONE = { A: 'ok', B: 'ok', C: 'warn', D: 'bad' };

/** The grade letter with its score, drawn with a status tone — never a bare colour. */
function GradeCell({ grade, score }) {
  const hasGrade = typeof grade === 'string' && grade.trim() !== '';
  if (!hasGrade && !isKnownNumber(score)) {
    return <OpsPill title="Not enough data">—</OpsPill>;
  }
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      <OpsPill tone={hasGrade ? GRADE_TONE[grade] || 'neutral' : 'neutral'}>
        {hasGrade ? grade : '—'}
      </OpsPill>
      <span style={{ fontWeight: 600 }}>{isKnownNumber(score) ? formatNum(score) : '—'}</span>
    </span>
  );
}

export default function VehicleScores({ embedded = false }) {
  const { data, loading, error, errorInfo, refetch } = useApi(
    (signal) =>
      DrivingDnaService.getProfiles({}, signal).then((d) => drivingDnaResponseSchema.parse(d)),
    [],
  );

  const profiles = data?.profiles ?? [];
  const avgScore = data?.summary?.avgScore;

  // The raw failure goes to the logger; the owner only ever reads plain words.
  useEffect(() => {
    if (!error) return;
    logger.error('ui', 'Driving DNA: the profiles failed', {
      message: error?.message ?? String(error),
    });
  }, [error]);

  const columns = [
    {
      key: 'registrationNumber',
      label: 'Vehicle',
      render: (p) => p.registrationNumber || 'Unknown',
    },
    {
      key: 'score',
      label: 'Score',
      render: (p) => (
        <MetricDisputeButton
          subjectType="VEHICLE"
          subjectId={
            typeof p.vehicleId === 'object' ? p.vehicleId?._id : p.vehicleId || p.registrationNumber
          }
          metric="VEHICLE_DRIVING_SCORE"
          label="Vehicle driving score"
          value={p.drivingScore}
          triggerContent={<GradeCell grade={p.grade} score={p.drivingScore} />}
        />
      ),
    },
    {
      key: 'idleScore',
      label: 'Idle',
      align: 'right',
      render: (p) => <Num value={p.idleScore} reason="Not scored" />,
    },
    {
      key: 'speedingScore',
      label: 'Speeding',
      align: 'right',
      render: (p) => <Num value={p.speedingScore} reason="Not scored" />,
    },
    {
      key: 'overRevScore',
      label: 'Over-rev',
      align: 'right',
      render: (p) => <Num value={p.overRevScore} reason="Not scored" />,
    },
    {
      key: 'idleRupees',
      label: 'Excess idle ₹',
      align: 'right',
      render: (p) => <Num value={p.idleRupees} format="inr" reason="Not measured" />,
    },
  ];

  return (
    <div className={embedded ? 'ir-surface' : 'cluster-page ir-surface'}>
      <PageShell
        embedded={embedded}
        title="Driving DNA"
        subtitle="A coarse per-vehicle behaviour score from excess idling, harsh speeding and over-revving."
      >
        <PanelErrorBoundary name="driving-dna">
          <div className="ir-stack">
            {error && !data ? (
              <div className="tops-error" role="alert">
                <AlertCircle size={18} aria-hidden="true" />
                <div>
                  <strong>{errorInfo.title}</strong>
                  <p>{errorInfo.message}</p>
                </div>
                {errorInfo.retryable ? (
                  <button type="button" className="tops-btn tops-btn--sm" onClick={refetch}>
                    Retry
                  </button>
                ) : null}
              </div>
            ) : (
              <>
                <OpsNote>
                  Coarse score: gear, coasting and engine-load are not in the vehicle feed, so this
                  blends idling and speeding (strong) with over-revving (thin). Per vehicle, not per
                  driver.
                </OpsNote>
                <OpsStat
                  label="Fleet average score"
                  figure={isKnownNumber(avgScore) ? formatNum(avgScore) : '—'}
                  qualifier="0–100, higher is better"
                  unknown={!isKnownNumber(avgScore)}
                  note="The mean driving score across every vehicle with enough moving telemetry to profile."
                />
                <OpsCard
                  flush
                  title="By vehicle"
                  subtitle="A per-vehicle grade with the idle, speeding and over-rev sub-scores behind it."
                >
                  <DataTable
                    className="ui-design tops-data-table"
                    columns={columns}
                    rows={profiles}
                    rowKey={(p) => p._id || p.registrationNumber}
                    loading={loading}
                    error={error && !data ? error : null}
                    onRetry={refetch}
                    emptyTitle="No profiles yet"
                    emptyHint="A profile appears once the sweep has enough moving telemetry per vehicle to score."
                  />
                </OpsCard>
              </>
            )}
          </div>
        </PanelErrorBoundary>
      </PageShell>
    </div>
  );
}
