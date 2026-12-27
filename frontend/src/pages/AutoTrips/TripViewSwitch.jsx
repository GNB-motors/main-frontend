import { formatNum } from '../../utils/formatters';
import { VIEW } from './tripViews';

/** Trips · Places to review · Stop history · Planned: always in sight, never in a menu. */
export default function TripViewSwitch({ view, places, planned, onChange }) {
  const entries = [
    { key: VIEW.TRIPS, label: 'Trips' },
    { key: VIEW.PLACES, label: 'Places to review', count: places },
    { key: VIEW.HISTORY, label: 'Stop history' },
    { key: VIEW.PLANNED, label: 'Planned', count: planned },
  ];
  return (
    <div className="atx-views" role="tablist" aria-label="Trip views">
      {entries.map((entry) => (
        <button
          key={entry.key}
          type="button"
          role="tab"
          aria-selected={view === entry.key}
          className="atx-view"
          onClick={() => onChange(entry.key)}
        >
          {entry.label}
          {entry.count != null ? <span>{formatNum(entry.count)}</span> : null}
        </button>
      ))}
    </div>
  );
}
