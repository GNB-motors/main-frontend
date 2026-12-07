import OpsStat from '../shared/OpsStat';
import { isNotFound } from '../shared/opsErrors';
import OpsSkeleton from '../shared/OpsSkeleton';
import { statsView } from './costsModel';

/** Total spend, refunds, costs with no trip and cost lines for the period (skill §6.4). */
export default function CostStats({ summary, loading, error }) {
  if (loading && !summary) {
    return (
      <div className="tops-stats">
        {['total', 'refunds', 'no-trip', 'lines'].map((id) => (
          <div key={id} className="tops-card">
            <OpsSkeleton rows={2} height={22} />
          </div>
        ))}
      </div>
    );
  }
  const view = statsView(error ? null : summary);
  const failed = error
    ? isNotFound(error)
      ? 'Not available on the server yet'
      : 'The cost summary could not load'
    : null;
  return (
    <div className="tops-stats">
      <OpsStat
        label="Total spend"
        figure={view.total.text}
        qualifier={view.total.unknown ? null : 'this period'}
        unknown={view.total.unknown}
        estimated={view.total.estimated}
        note={failed || (view.total.unknown ? view.total.why : view.total.basisText)}
      />
      <OpsStat
        label="Refunds"
        figure={view.refunds.text}
        unknown={view.refunds.text === '—'}
        note={failed || view.refunds.why || 'Money that came back, netted off the total'}
      />
      <OpsStat
        label="Costs with no trip"
        figure={view.withoutTrip.text}
        unknown={view.withoutTrip.text === '—'}
        note={failed || view.withoutTrip.why || 'Truck-level costs, not tied to a trip'}
      />
      <OpsStat
        label="Cost lines"
        figure={view.lines.text}
        qualifier={view.lines.partial ? 'at least' : null}
        unknown={view.lines.text === '—'}
        estimated={view.lines.partial}
        note={failed || view.lines.why || 'Entries in this period'}
      />
    </div>
  );
}
