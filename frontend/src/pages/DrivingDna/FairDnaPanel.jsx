import { useMemo } from 'react';
import DataTable from '../../components/ui/DataTable';
import MetricDisputeButton from '../../components/learning/MetricDisputeButton';
import { useApi } from '../../hooks/useApi';
import { useActiveBranch } from '../../contexts/BranchContext';
import OpsCard from '../TripOps/shared/OpsCard';
import OpsError from '../TripOps/shared/OpsError';
import OpsSkeleton from '../TripOps/shared/OpsSkeleton';
import OpsEmpty from '../TripOps/shared/OpsEmpty';
import OpsNote from '../TripOps/shared/OpsNote';
import { DrivingDnaService } from './DrivingDnaService';
import {
  measured,
  metricValues,
  comparisonLabel,
  intervalText,
  numberText,
  displayedNumber,
  isUnavailable,
  readNotes,
  sentence,
} from './fairDnaModel';
import { formatDateIST } from '../../utils/dateUtils';
import '../../components/learning/reviewSurfaces.css';

/** Where a ratio sits on the track: log scale, 0.5× at the left, 1× centre, 2× right. */
const ratioPos = (r) =>
  Math.max(0, Math.min(100, 50 + Math.log2(Math.max(0.5, Math.min(2, r))) * 50));

/**
 * The ratio against the 1× peer baseline on one track: the comparison range is
 * the shaded band, the ratio the marker inside it, tinted by the backend's
 * verdict — green when better, amber when worse. A band that crosses the
 * centre line is why there is no verdict.
 */
function RatioBar({ ratio, interval, grade }) {
  if (!measured(ratio)) return null;
  const tone = grade === 'WORSE' ? 'warn' : grade === 'BETTER' ? 'ok' : 'neutral';
  const band = Array.isArray(interval) && interval.every(measured) ? interval.map(ratioPos) : null;
  return (
    <div className="ir-ratio-track" aria-hidden="true">
      {band ? (
        <span
          className={`ir-ratio-band ir-ratio-band--${tone}`}
          style={{ left: `${band[0]}%`, width: `${Math.max(band[1] - band[0], 1)}%` }}
        />
      ) : null}
      <span className="ir-ratio-base" />
      <span
        className={`ir-ratio-dot ir-ratio-dot--${tone}`}
        style={{ left: `${ratioPos(ratio)}%` }}
      />
    </div>
  );
}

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
  const metrics = Array.isArray(report?.metrics) ? report.metrics : [];
  const compared = metrics.filter((m) => !isUnavailable(m));
  const unavailable = metrics.filter(isUnavailable);
  const notes = readNotes(report?.notes);
  const noteCount = notes.other.length + (notes.unknownPlates.length ? 1 : 0);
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
      render: (m) => <span className="ir-num">{numberText(metricValues(m).observed)}</span>,
    },
    {
      key: 'expected',
      label: 'Peers expected',
      align: 'right',
      render: (m) => <span className="ir-num">{numberText(metricValues(m).expected)}</span>,
    },
    {
      key: 'ratio',
      label: 'Vs peers (1× = as expected)',
      render: (m) => {
        const range = intervalText(m);
        return (
          <div className="ir-ratio">
            <span className="ir-num ir-ratio-num">
              {measured(m.ratio) ? `${numberText(m.ratio)}×` : '—'}
            </span>
            <RatioBar ratio={m.ratio} interval={m.interval} grade={m.grade} />
            {range === 'Not available' ? (
              <span className="ir-caption">Range not available</span>
            ) : (
              <span className="ir-caption">
                Range <span className="ir-num">{range}</span>
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'grade',
      label: 'Result & evidence',
      render: (m) => (
        <>
          <span className={`ir-pill ir-pill--${comparisonLabel(m).tone}`}>
            {comparisonLabel(m).label}
          </span>
          <span className="ir-caption">{m.reason || m.note || 'No further evidence recorded'}</span>
          {m.exposure > 0 || m.n > 0 ? (
            <span className="ir-caption">
              {numberText(m.exposure)} {m.exposureUnit || 'km'} assessed · {numberText(m.n)}{' '}
              observations
            </span>
          ) : null}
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
            {notes.capped ? (
              <OpsNote tone="warn">
                Only <b>{numberText(notes.capped)}</b> trip records of this period were read, so
                these results cover part of it. A shorter period gives a complete read.
              </OpsNote>
            ) : null}
            <p className="ir-note">
              Peers drove matching roads, traffic, loads, slopes and truck models. A ratio of 1×
              matches the expectation, and the bar shows how far each measure sits from that
              baseline — green when better, amber when worse. Results are shown only when there is
              enough evidence; the comparison range describes uncertainty.
            </p>
            <DataTable
              className="ir-fair-table"
              columns={columns}
              rows={compared}
              rowKey={(m) => m.key}
              emptyTitle="No driving measures for this period"
              emptyHint="More matched driving is needed before these measures can be compared."
            />
            {unavailable.length ? (
              <div className="ir-unavailable">
                <h4>Not measured yet</h4>
                <p className="ir-caption">
                  These need readings the trucks do not send today, so they are left out of the
                  comparison.
                </p>
                <ul>
                  {unavailable.map((m) => (
                    <li key={m.key}>
                      <span>{m.label}</span>
                      <span className="ir-caption">{sentence(m.reason || m.note)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {report.idle ? (
              <p className="ir-note">
                Idling measured over {numberText(report.idle.km)} km: traffic{' '}
                {numberText(report.idle.stuckInTrafficMin)} min · parked{' '}
                {numberText(report.idle.parkedIdlingMin)} min · unclassified{' '}
                {numberText(report.idle.unclassifiedMin)} min.
              </p>
            ) : null}
            <details className="ir-details">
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
            {noteCount ? (
              <details className="ir-details">
                <summary>Data notes ({noteCount})</summary>
                <ul className="ir-notes">
                  {notes.unknownPlates.length ? (
                    <li>
                      {notes.unknownPlates.length} plate
                      {notes.unknownPlates.length === 1 ? '' : 's'} in the trips have no truck on
                      record, so their driving is left out:{' '}
                      <span className="ir-num">{notes.unknownPlates.join(', ')}</span>
                    </li>
                  ) : null}
                  {notes.other.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
              </details>
            ) : null}
          </>
        )}
      </OpsCard>
    </div>
  );
}
