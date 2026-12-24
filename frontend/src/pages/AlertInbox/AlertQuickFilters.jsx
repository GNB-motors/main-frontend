import { PRIORITIES } from './alertTypes';

/**
 * High-visibility priority filter above the alert list. Each pill shows how
 * many alerts in the current view match that priority.
 */
export default function AlertQuickFilters({ counts, severity, onSeverity }) {
  const options = [
    { key: '', label: 'All priorities', tone: 'all', count: counts.all },
    ...PRIORITIES.map((p) => ({
      key: p.key,
      label: p.label,
      tone: p.key,
      count: counts.priority[p.key] || 0,
      bad: p.key === 'critical' && Boolean(counts.priority.critical),
    })),
  ];
  return (
    <div className="aiq">
      <span className="aiq-label" id="aiq-priority-label">
        Priority filter
      </span>
      <div className="aiq-segment" role="group" aria-label="Priority">
        {options.map((option) => (
          <button
            key={option.key || 'all'}
            type="button"
            aria-pressed={severity === option.key}
            data-tone={option.tone}
            className={option.bad ? 'aiq-chip--bad' : undefined}
            onClick={() => onSeverity(option.key)}
          >
            <i className={`aiq-dot aiq-dot--${option.tone}`} aria-hidden="true" />
            <span>{option.label}</span>
            <strong className="aiq-count">{option.count}</strong>
          </button>
        ))}
      </div>
    </div>
  );
}
