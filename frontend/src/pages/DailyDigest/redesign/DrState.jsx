/**
 * Shared empty/error state filler with an icon and clear reason, and
 * lightweight skeleton loader blocks for Daily Digest redesign cards.
 */

export function DrEmpty({ icon: Icon, title, reason, tone = 'muted', action = null }) {
  return (
    <div className="dr-empty" data-tone={tone}>
      {Icon ? (
        <span className="dr-empty-icon" aria-hidden="true">
          <Icon size={20} strokeWidth={1.9} />
        </span>
      ) : null}
      <div className="dr-empty-body">
        <strong className="dr-empty-title">{title}</strong>
        {reason ? <p className="dr-small">{reason}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function DrSkeleton({ width = '100%', height = 14, radius = 6, className = '' }) {
  return (
    <span
      className={`dr-skel${className ? ` ${className}` : ''}`}
      style={{ width, height, borderRadius: radius }}
      aria-hidden="true"
    />
  );
}
