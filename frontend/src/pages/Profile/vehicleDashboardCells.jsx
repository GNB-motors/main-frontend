import { AlertCircle, Check, HelpCircle, XCircle } from 'lucide-react';
import { formatDocumentExpiry, paperStatus } from './vehicleDashboardLogic';

/**
 * Cell/presentational components for the Vehicle Dashboard. Kept separate
 * from vehicleDashboardColumns.jsx because that module exports a plain
 * function; react-refresh requires a file to export components OR
 * non-components, never both (rule 15).
 */

const TONE_ICON = {
  expired: XCircle,
  critical: AlertCircle,
  warning: AlertCircle,
  valid: Check,
  pending: HelpCircle,
  missing: HelpCircle,
};

/** One paper in the table: its expiry date when we know it, else what is known about it. */
export const DocBadge = ({ docEntry, onClick, isSelected = false }) => {
  const { bucket, label, tone } = paperStatus(docEntry);
  const expiry = formatDocumentExpiry(docEntry?.expiryDate);
  const Icon = TONE_ICON[tone];
  const text = bucket === 'missing' ? 'Missing' : expiry || label;

  const title = expiry
    ? `${label}. Expiry: ${expiry}`
    : bucket === 'missing'
      ? 'No document uploaded — click to view'
      : `${label} — click to view`;

  return (
    <button
      type="button"
      className={`v-dash-badge v-dash-badge--${tone}${isSelected ? ' v-dash-badge--selected' : ''}`}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.(e);
      }}
      title={title}
      aria-label={`${text}. ${title}`}
    >
      <Icon size={13} strokeWidth={2.4} className="v-dash-badge-icon" />
      <span>{text}</span>
    </button>
  );
};

/** A figure above the table. With `onClick` it sets the filter that lists what it counts. */
export const StatCard = ({ title, value, subtext, icon, accent, onClick, pressed = false }) => {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      className={`v-dash-stat${onClick ? ' v-dash-stat--button' : ''}`}
      {...(onClick && { type: 'button', onClick, 'aria-pressed': pressed })}
    >
      <span className="v-dash-stat__icon" style={{ background: `${accent}1a`, color: accent }}>
        {icon}
      </span>
      <span className="v-dash-stat__text">
        <span className="v-dash-stat__title">{title}</span>
        <span className="v-dash-stat__value">{value}</span>
        {subtext && <span className="v-dash-stat__sub">{subtext}</span>}
      </span>
    </Tag>
  );
};

export const LegendDot = ({ color, label }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
    <span style={{ width: 8, height: 8, borderRadius: '50%', background: color }} />
    {label}
  </span>
);
