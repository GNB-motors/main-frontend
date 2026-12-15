import MetricDisputeButton from '../../../components/learning/MetricDisputeButton';
import OpsCard from '../shared/OpsCard';
import OpsEmpty from '../shared/OpsEmpty';
import OpsUnavailable from '../shared/OpsUnavailable';
import OpsError from '../shared/OpsError';
import OpsNote from '../shared/OpsNote';
import OpsSkeleton from '../shared/OpsSkeleton';
import { ago, words } from '../shared/opsFormat';
import { isNotFound } from '../shared/opsErrors';
import { formatKm } from '../../../utils/formatters';
import { pnlLines } from './pnlModel';
import PnlRow from './PnlRow';
import './tripDetail.css';

/** The value a metric dispute reports: a floor (partial) is not an exact number. */
function disputeValue(lines, data, field) {
  const line = lines?.[field === 'totalCost' ? 'total' : field];
  if (!line || line.unknown || line.partial) return null;
  return Number(
    Number(data?.[field]?.value).toLocaleString('en-IN', {
      useGrouping: false,
      maximumFractionDigits: 0,
    }),
  );
}

/**
 * The trip's P&L (GET /trips/:tripKey/pnl): freight revenue, costs by head,
 * margin and ₹/km. Every line says whether it is actual, estimated (drawn
 * dashed), a floor ("at least") or unknown, and why. With no revenue the margin
 * is unknown — never a negative number made from the costs alone. Replaces the
 * old Trip cost card (D6).
 */
export default function PnlCard({ pnlApi, tripKey }) {
  const lines = pnlLines(pnlApi.data);
  let body;
  if (pnlApi.loading && !pnlApi.data) body = <OpsSkeleton rows={5} height={28} />;
  else if (pnlApi.error) {
    body = isNotFound(pnlApi.error) ? (
      <OpsUnavailable what="The trip P&L is" />
    ) : (
      <OpsError error={pnlApi.error} onRetry={pnlApi.refetch} />
    );
  } else if (!lines) {
    body = (
      <OpsEmpty title="No P&L yet">
        It is worked out from the loads’ freight and the trip’s costs.
      </OpsEmpty>
    );
  } else {
    body = (
      <>
        <div className="tdx-pnl">
          <PnlRow label="Freight revenue" line={lines.revenue} />
          {lines.costs.map((line) => (
            <PnlRow key={line.key} label={line.label} line={line} />
          ))}
          <PnlRow label="Total cost" line={lines.total} total />
          <PnlRow label="Margin" line={lines.margin} total />
          <PnlRow
            label={`Per km${lines.km != null ? ` (${formatKm(lines.km)})` : ''}`}
            line={lines.perKm}
          />
        </div>
        {lines.degraded.length ? (
          <OpsNote tone="warn">
            Not everything could be worked out:{' '}
            {lines.degraded.map((d) => `${words(d.part)} (${d.reason})`).join(', ')}.
          </OpsNote>
        ) : null}
        {lines.notes.map((note) => (
          <OpsNote key={note}>{note}</OpsNote>
        ))}
      </>
    );
  }
  return (
    <OpsCard title="Trip P&L" subtitle={lines?.asOf ? `Worked out ${ago(lines.asOf)}` : null}>
      {body}
      {!pnlApi.error && pnlApi.data ? (
        <div className="ir-toolbar">
          {[
            ['revenue', 'TRIP_REVENUE', 'Freight revenue'],
            ['totalCost', 'TRIP_COST', 'Total trip cost'],
            ['margin', 'TRIP_MARGIN', 'Trip margin'],
          ].map(([field, metric, label]) => (
            <MetricDisputeButton
              key={field}
              subjectType="TRIP"
              subjectId={tripKey}
              metric={metric}
              label={label}
              value={disputeValue(lines, pnlApi.data, field)}
              unit="₹"
            />
          ))}
        </div>
      ) : null}
    </OpsCard>
  );
}
