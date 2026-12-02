import { useMemo } from 'react';
import DataTable from '../../components/ui/DataTable';
import MetricDisputeButton from '../../components/learning/MetricDisputeButton';
import { useApi } from '../../hooks/useApi';
import { useActiveBranch } from '../../contexts/BranchContext';
import OpsCard from '../TripOps/shared/OpsCard';
import OpsError from '../TripOps/shared/OpsError';
import OpsSkeleton from '../TripOps/shared/OpsSkeleton';
import OpsEmpty from '../TripOps/shared/OpsEmpty';
import { DrivingDnaService } from './DrivingDnaService';
import {
  measured,
  metricValues,
  comparisonLabel,
  intervalText,
  numberText,
  displayedNumber,
} from './fairDnaModel';
import { formatDateIST } from '../../utils/dateUtils';
import '../../components/learning/reviewSurfaces.css';

export default function FairDnaPanel({ kind = 'vehicle', subjectId, label, days = 30 }) {
  const { activeBranch } = useActiveBranch();
  const reportWindow = useMemo(() => {
    const to = new Date();
    return { from: new Date(+to - days * 86400000).toISOString(), to: to.toISOString() };
  }, [days]);
  const read = useApi(
    (signal) => DrivingDnaService.getFairReport(kind, subjectId, reportWindow, signal),
    [kind, subjectId, reportWindow.from, reportWindow.to, activeBranch?._id],
    {
      enabled: Boolean(subjectId),
      scopeKey: `${kind}:${subjectId}:${reportWindow.from}:${activeBranch?._id || 'all'}`,
    },
  );
  const report = read.data;
  const columns = [
    {
      key: 'label',
      label: 'Measure',
      render: (m) => (
        <>
          <strong>{m.label}</strong>
          <span className="ir-caption">{metricValues(m).unit || 'Unit not recorded'}</span>
        </>
      ),
    },
    {
      key: 'observed',
      label: 'Observed',
      align: 'right',
      render: (m) => numberText(metricValues(m).observed),
    },
    {
      key: 'expected',
      label: 'Peers expected',
      align: 'right',
      render: (m) => numberText(metricValues(m).expected),
    },
    {
      key: 'ratio',
      label: 'Adjusted ratio',
      align: 'right',
      render: (m) => (measured(m.ratio) ? `${numberText(m.ratio)}×` : '—'),
    },
    { key: 'range', label: 'Comparison range', render: intervalText },
    {
      key: 'grade',
      label: 'Result & evidence',
      render: (m) => (
        <>
          <span className={`ir-pill ir-pill--${comparisonLabel(m).tone}`}>
            {comparisonLabel(m).label}
          </span>
          <span className="ir-caption">{m.reason || m.note || 'No further evidence recorded'}</span>
          <span className="ir-caption">
            {numberText(m.exposure)} {m.exposureUnit || 'km'} assessed · {numberText(m.n)}{' '}
            observations
          </span>
        </>
      ),
    },
    {
      key: 'report',
      label: 'Review',
      render: (m) => (
        <MetricDisputeButton
          subjectType={kind.toUpperCase()}
          subjectId={subjectId}
          metric={`FAIR_DNA_${m.key.toUpperCase()}`}
          label={m.label}
          value={displayedNumber(metricValues(m).observed)}
          unit={metricValues(m).unit || ''}
        />
      ),
    },
  ];
  return (
    <div className="ir-surface ir-stack">
      <OpsCard
        title="Fair driving comparison"
        subtitle={label || 'Compared with your organisation’s other drivers and trucks'}
      >
        {read.loading && !report ? (
          <OpsSkeleton rows={5} />
        ) : read.error && !report ? (
          <OpsError error={read.error} onRetry={read.refetch} />
        ) : !report ? (
          <OpsEmpty title="No comparison yet">
            Choose a driver or truck with recorded driving.
          </OpsEmpty>
        ) : (
          <>
            {read.error ? <OpsError error={read.error} onRetry={read.refetch} /> : null}
            <div className="ir-card-heading">
              <span>
                <span className="ir-figure">{numberText(report.totalKm)}</span> km matched
              </span>
              <span className="ir-caption">
                {report.from && Number.isFinite(Date.parse(report.from))
                  ? formatDateIST(report.from)
                  : 'Start not recorded'}{' '}
                –{' '}
                {report.to && Number.isFinite(Date.parse(report.to))
                  ? formatDateIST(report.to)
                  : 'End not recorded'}
              </span>
              <button
                type="button"
                className="ir-link"
                disabled={read.loading}
                onClick={read.refetch}
              >
                Refresh
              </button>
            </div>
            <p className="ir-note">
              Peers drove matching roads, traffic, loads, slopes and truck models. A ratio of 1×
              matches the expectation. Results are shown only when there is enough evidence; the
              comparison range describes uncertainty.
            </p>
            <DataTable
              className="ir-fair-table"
              columns={columns}
              rows={Array.isArray(report.metrics) ? report.metrics : []}
              rowKey={(m) => m.key}
              emptyTitle="No driving measures for this period"
              emptyHint="More matched driving is needed before these measures can be compared."
            />
            {(report.notes || []).map((note) => (
              <p className="ir-caption" key={note}>
                {note}
              </p>
            ))}
            {report.idle ? (
              <p className="ir-note">
                Idling measured over {numberText(report.idle.km)} km: traffic{' '}
                {numberText(report.idle.stuckInTrafficMin)} min · parked{' '}
                {numberText(report.idle.parkedIdlingMin)} min · unclassified{' '}
                {numberText(report.idle.unclassifiedMin)} min.
              </p>
            ) : null}
            <details>
              <summary>Roads behind this comparison</summary>
              <DataTable
                columns={[
                  { key: 'roadClass', label: 'Road class' },
                  { key: 'congestionBand', label: 'Traffic' },
                  { key: 'loadState', label: 'Load' },
                  { key: 'slopeBand', label: 'Slope' },
                  { key: 'vehicleModel', label: 'Truck model' },
                  {
                    key: 'km',
                    label: 'Matched km',
                    align: 'right',
                    render: (r) => numberText(r.km),
                  },
                ]}
                rows={report.cells || []}
                rowKey={(r) => r.key}
                emptyTitle="No matched road groups"
                emptyHint="Road groups appear when the driving can be matched to roads."
              />
            </details>
          </>
        )}
      </OpsCard>
    </div>
  );
}
