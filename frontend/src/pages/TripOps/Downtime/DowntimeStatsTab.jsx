import { OperationalView } from '@/components/operationalCharts/OperationalView';
import { useState } from 'react';
import { useApi } from '../../../hooks/useApi';
import TripOpsService from '../../../services/TripOpsService';
import OpsCard from '../shared/OpsCard';
import OpsEmpty from '../shared/OpsEmpty';
import OpsError from '../shared/OpsError';
import OpsSkeleton from '../shared/OpsSkeleton';
import './downtime.css';
import { ago } from '../shared/opsFormat';
import { percentileText } from './downtimeModel';

const GROUPS = [
  { id: 'component', label: 'By component', head: 'Component' },
  { id: 'workshop', label: 'By workshop', head: 'Workshop' },
  { id: 'vehicle', label: 'By truck', head: 'Truck' },
];

/**
 * How long repairs take, from the nightly cache (GET /downtime/stats). p50 is
 * the usual time, p80 the time most repairs finish within; with too little
 * history the cell says so instead of guessing.
 */
export default function DowntimeStatsTab() {
  const [groupBy, setGroupBy] = useState('component');
  const { data, loading, error, refetch } = useApi(
    (signal) => TripOpsService.downtimeStats({ groupBy }, signal),
    [groupBy],
    { scopeKey: `downtime-stats:${groupBy}` },
  );
  const group = GROUPS.find((g) => g.id === groupBy);
  const rows = data?.rows || [];

  return (
    <OpsCard
      flush
      title="Repair times"
      subtitle={
        data?.asOf
          ? `Usual (p50) and most (p80) repair times · open repairs count as at least this long · built ${ago(data.asOf)}`
          : 'Usual (p50) and most (p80) repair times · open repairs count as at least this long'
      }
      actions={
        <div className="tops-segment" role="group" aria-label="Group repair times">
          {GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              aria-pressed={groupBy === g.id}
              onClick={() => setGroupBy(g.id)}
            >
              {g.label}
            </button>
          ))}
        </div>
      }
    >
      {loading && !data ? (
        <div style={{ padding: '0 20px 20px' }}>
          <OpsSkeleton rows={5} />
        </div>
      ) : error ? (
        <div style={{ padding: '0 20px 20px' }}>
          <OpsError error={error} onRetry={refetch} />
        </div>
      ) : !rows.length ? (
        <div style={{ padding: '0 20px 20px' }}>
          <OpsEmpty title="No repair history yet">
            Times appear here once episodes are closed. The figures are rebuilt every night.
          </OpsEmpty>
        </div>
      ) : (
        <OperationalView
          charts={() => [
            {
              title: 'Repair duration (p80) by ' + group.id,
              unit: 'h',
              positiveTone: 'watch',
              note: 'Estimated time most repairs finish within. Open repairs contribute at least the time already elapsed.',
              points: rows.map((row) => ({
                label: row.label || row.key,
                value: row.p80Hours,
                details: [
                  ['Usual repair (p50)', row.p50Hours, 'h'],
                  ['Closed episodes', row.closed],
                  ['Open episodes', row.open],
                ],
              })),
            },
          ]}
        >
          <div className="tops-table-wrap">
            <table className="tops-table">
              <thead>
                <tr>
                  <th>{group.head}</th>
                  <th className="is-num">Episodes</th>
                  <th className="is-num">Closed</th>
                  <th className="is-num">Open</th>
                  <th className="is-num">Usual (p50)</th>
                  <th className="is-num">Most (p80)</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const p50 = percentileText(row, 'p50Hours');
                  const p80 = percentileText(row, 'p80Hours');
                  return (
                    <tr key={row.key}>
                      <td>
                        <div className="dtx-cell-stack">
                          <span>{row.label || row.key || '—'}</span>
                          {p50.why ? <small>Not enough history yet · {p50.why}</small> : null}
                        </div>
                      </td>
                      <td className="is-num">{row.episodes ?? '—'}</td>
                      <td className="is-num">{row.closed ?? '—'}</td>
                      <td className="is-num">{row.open ?? '—'}</td>
                      <td className="is-num" title={p50.why || undefined}>
                        {p50.text}
                      </td>
                      <td className="is-num" title={p80.why || undefined}>
                        {p80.text}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </OperationalView>
      )}
    </OpsCard>
  );
}
