import { PRIORITIES } from './alertTypes';

/**
 * One-click priority filter above the type tabs. Each chip shows how many
 * alerts of the open type it would leave.
 */
export default function AlertQuickFilters({ counts, severity, onSeverity }) {
  const options = [
    { key: '', label: 'All', count: counts.all },
    ...PRIORITIES.map((p) => ({
      key: p.key,
      label: p.label,
      count: counts.priority[p.key] || 0,
      bad: p.key === 'critical' && Boolean(counts.priority.critical),
    })),
  ];
  return (
    <div className="aiq">
      <span className="aiq-label">Priority</span>
      <div className="aiq-segment" role="group" aria-label="Priority">
        {options.map((option) => (
          <button
            key={option.key || 'all'}
            type="button"
            aria-pressed={severity === option.key}
            className={option.bad ? 'aiq-chip--bad' : undefined}
            onClick={() => onSeverity(option.key)}
          >
            {option.label}
            <span>{option.count}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
