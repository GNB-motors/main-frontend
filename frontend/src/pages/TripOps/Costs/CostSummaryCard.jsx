import { OperationalView } from '@/components/operationalCharts/OperationalView';
import { dated } from '@/components/operationalCharts/chartData';
import OpsCard from '../shared/OpsCard';
import OpsEmpty from '../shared/OpsEmpty';
import OpsError from '../shared/OpsError';
import OpsSkeleton from '../shared/OpsSkeleton';
import CostMeasure from './CostMeasure';
import { GROUP_BY, summaryColumns, summaryRow } from './costsModel';
import './tripCosts.css';

/** Cost totals grouped by truck, month or cost head (handoff §3.5, row 36). */
export default function CostSummaryCard({ groupBy, onGroupBy, summary, loading, error, onRetry }) {
  const rows = (summary?.rows || []).map((row) => summaryRow(row, groupBy));
  const cols = summaryColumns(rows);
  const tagNotReady =
    groupBy === 'tag' && (error?.status === 400 || (!loading && !error && !rows.length));
  let body;
  if (loading && !summary) {
    body = (
      <div className="tcx-card-state">
        <OpsSkeleton rows={5} />
      </div>
    );
  } else if (tagNotReady) {
    body = (
      <div className="tcx-card-state">
        <OpsEmpty title="No totals by cost head yet">
          Grouping by cost head starts once costs carry tags. Group by truck or month meanwhile.
        </OpsEmpty>
      </div>
    );
  } else if (error) {
    body = (
      <div className="tcx-card-state">
        <OpsError error={error} onRetry={onRetry} />
      </div>
    );
  } else if (!rows.length) {
    body = (
      <div className="tcx-card-state">
        <OpsEmpty title="No costs in this period">
          Costs added on a trip, or in Khata Ledger, show here.
        </OpsEmpty>
      </div>
    );
  } else {
    body = (
      <OperationalView
        charts={() => [
          groupBy === 'month'
            ? {
                type: 'area',
                title: 'Trip costs by month',
                unit: '₹',
                points: dated(
                  rows,
                  (row) => row.key,
                  (row) => row.total.value,
                  (row) => [
                    ['Basis', row.total.basisText],
                    ['Cost lines', row.count],
                  ],
                ),
              }
            : {
                title: groupBy === 'tag' ? 'Trip costs by cost head' : 'Trip costs by truck',
                unit: '₹',
                signed: true,
                points: rows.map((row) => ({
                  label: row.label,
                  value: row.total.value,
                  details: [
                    ['Basis', row.total.basisText],
                    ['Cost lines', row.count],
                  ],
                })),
              },
        ]}
      >
        <div className="tops-table-wrap">
          <table className="tops-table">
            <thead>
              <tr>
                <th scope="col">{GROUP_BY.find((g) => g.id === groupBy)?.label}</th>
                <th scope="col" className="is-num">
                  Total
                </th>
                <th scope="col" className="is-num">
                  Lines
                </th>
                {cols.perKm ? (
                  <th scope="col" className="is-num">
                    ₹/km
                  </th>
                ) : null}
                {cols.revenue ? (
                  <th scope="col" className="is-num">
                    Revenue
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key}>
                  <td>{row.label}</td>
                  <td className="is-num">
                    <CostMeasure view={row.total} />
                  </td>
                  <td className="is-num">{row.count}</td>
                  {cols.perKm ? (
                    <td className="is-num">
                      <CostMeasure view={row.perKm} />
                    </td>
                  ) : null}
                  {cols.revenue ? (
                    <td className="is-num">
                      <CostMeasure view={row.revenue} />
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </OperationalView>
    );
  }
  return (
    <OpsCard
      flush
      title="Totals"
      subtitle={summary?.asOf ? 'Each figure says whether it is actual or estimated' : null}
      actions={
        <div className="tops-segment" role="group" aria-label="Group totals by">
          {GROUP_BY.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={groupBy === option.id}
              onClick={() => onGroupBy(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
      }
    >
      {body}
    </OpsCard>
  );
}
