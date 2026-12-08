import { ALERT_TYPES, PRIORITIES } from './alertTypes';

function Segment({ label, options, value, onChange }) {
  return (
    <div className="aiq-segment" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.key || 'all'}
          type="button"
          aria-pressed={value === option.key}
          className={option.tone ? `aiq-chip--${option.tone}` : undefined}
          onClick={() => onChange(option.key)}
        >
          {option.label}
          <span>{option.count}</span>
        </button>
      ))}
    </div>
  );
}

/**
 * One-click filters above the queue: priority, then alert type. A chip shows
 * how many items it would leave; a type with none is left out.
 */
export default function AlertQuickFilters({ counts, severity, onSeverity, type, onType }) {
  const priorities = [
    { key: '', label: 'All', count: counts.all },
    ...PRIORITIES.map((p) => ({
      key: p.key,
      label: p.label,
      count: counts.priority[p.key] || 0,
      tone: p.key === 'critical' && counts.priority.critical ? 'bad' : null,
    })),
  ];
  const types = [
    { key: '', label: 'All types', count: counts.all },
    ...ALERT_TYPES.filter((t) => counts.type[t.key] || t.key === type).map((t) => ({
      key: t.key,
      label: t.label,
      count: counts.type[t.key] || 0,
    })),
  ];
  return (
    <div className="aiq">
      <div className="aiq-row">
        <span className="aiq-label">Priority</span>
        <Segment label="Priority" options={priorities} value={severity} onChange={onSeverity} />
      </div>
      <div className="aiq-row">
        <span className="aiq-label">Type</span>
        <Segment label="Alert type" options={types} value={type} onChange={onType} />
      </div>
    </div>
  );
}
