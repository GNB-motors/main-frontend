import OpsStat from '../shared/OpsStat';
import OpsSkeleton from '../shared/OpsSkeleton';
import { formatKm } from '../../../utils/formatters';
import { pnlLines } from './pnlModel';
import '../shared/tripOps.css';

/**
 * The trip's headline totals (skill §6.4): revenue, total cost, margin and
 * ₹/km, each as its own stat card with its basis. The full statement (costs by
 * head) and the raw cost entries sit below it in the Costs tab. A missing
 * number reads "—" with the reason, never a 0 or a negative margin invented
 * from the costs alone.
 */
export default function PnlStats({ pnlApi }) {
  if (pnlApi.loading && !pnlApi.data) {
    return (
      <div className="tops-stats">
        {['rev', 'cost', 'margin', 'perkm'].map((id) => (
          <div key={id} className="tops-card">
            <OpsSkeleton rows={2} height={22} />
          </div>
        ))}
      </div>
    );
  }
  const lines = pnlLines(pnlApi.data);
  if (!lines) return null;
  const noteOf = (line) => (line.unknown ? line.why : line.basisText);
  return (
    <div className="tops-stats">
      <OpsStat
        label="Freight revenue"
        figure={lines.revenue.text}
        unknown={lines.revenue.unknown}
        estimated={lines.revenue.estimated}
        note={noteOf(lines.revenue)}
      />
      <OpsStat
        label="Total cost"
        figure={lines.total.text}
        unknown={lines.total.unknown}
        estimated={lines.total.estimated}
        note={noteOf(lines.total)}
      />
      <OpsStat
        label="Margin"
        figure={lines.margin.text}
        unknown={lines.margin.unknown}
        estimated={lines.margin.estimated}
        bad={lines.margin.negative}
        note={noteOf(lines.margin)}
      />
      <OpsStat
        label="Per km"
        figure={lines.perKm.text}
        qualifier={lines.km != null ? formatKm(lines.km) : null}
        unknown={lines.perKm.unknown}
        estimated={lines.perKm.estimated}
        note={noteOf(lines.perKm)}
      />
    </div>
  );
}
