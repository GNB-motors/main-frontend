import { AlertCircle, Check, HelpCircle, XCircle } from 'lucide-react';
import CellHint from '@/components/ui/CellHint';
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
  if (bucket === 'none') {
    return (
      <span className="v-dash-none" title={label}>
        —
      </span>
    );
  }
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

/** The state of a whole truck. The tooltip names the papers that decide it. */
export const TruckStatusBadge = ({ compliance, withDrivers }) => {
  const { label, tone, reasons } = compliance;
  const Icon = TONE_ICON[tone];
  const details = [
    ...(reasons.length ? reasons : ['Every paper is valid for more than 30 days']),
    ...(withDrivers ? [] : ["The driver's licence is not part of this"]),
  ];
  return (
    <CellHint
      label={label}
      details={details}
      align="start"
      ariaLabel={`${label}. ${details.join('. ')}`}
    >
      <span className={`v-dash-badge v-dash-badge--${tone}`}>
        <Icon size={13} strokeWidth={2.4} className="v-dash-badge-icon" aria-hidden="true" />
        <span>{label}</span>
      </span>
    </CellHint>
  );
};

/** The driver linked to a truck today. null = nobody, undefined = it could not be loaded. */
export const DriverCell = ({ driver }) => {
  if (!driver) {
    return <span className="v-dash-none">{driver === null ? 'No driver' : '—'}</span>;
  }
  const name = driver.name || 'Name not recorded';
  return (
    <span className="v-dash-driver" title={name}>
      {name}
    </span>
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
