import EventRangePicker from '../../components/EventRange/EventRangePicker';
import trailDateWindow, { MAX_TRAIL_DAYS } from './trailDateWindow.js';

export default function TrailDateFilter({ selection, loading, notice, onSelect }) {
  const { period } = selection;
  const custom = period === 'custom';

  return (
    <div className="lt-trail-date-filter" aria-label="Trail date filter">
      <div className="lt-trail-date-head">
        <strong>Trail date</strong>
        <span>{loading ? 'Loading…' : `${trailDateWindow.label(selection)} · IST`}</span>
      </div>
      <div className="lt-trail-date-options" role="group" aria-label="Trail day">
        <button
          type="button"
          aria-pressed={period === 'today'}
          disabled={loading}
          onClick={() => onSelect({ period: 'today' })}
        >
          Today
        </button>
        <button
          type="button"
          aria-pressed={period === 'yesterday'}
          disabled={loading}
          onClick={() => onSelect({ period: 'yesterday' })}
        >
          Yesterday
        </button>
        <EventRangePicker
          value={custom ? { from: selection.startDate, to: selection.endDate } : null}
          maxDays={MAX_TRAIL_DAYS}
          label="Custom date"
          align="start"
          className="lt-trail-custom"
          aria-pressed={custom}
          disabled={loading}
          onChange={({ from, to }) => onSelect({ period: 'custom', startDate: from, endDate: to })}
        />
      </div>
      {notice && (
        <div className="lt-trail-notice" role="status">
          {notice}
        </div>
      )}
    </div>
  );
}
