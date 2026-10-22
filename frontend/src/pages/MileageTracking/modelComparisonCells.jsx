import { getPerformanceColor, coverageLabel, rankLabel } from './modelComparisonLogic';

/**
 * Chart tooltips, coverage chips and the KPI card for the Model Comparison page.
 * Kept separate from modelComparisonLogic.js because that module exports a
 * plain function; react-refresh requires a file to export components OR
 * non-components, never both (rule 15).
 *
 * Every tooltip here carries the coverage of the number it is describing. A
 * tooltip that shows 3.1 km/L with nothing else is how a three-truck model ends
 * up looking like a champion.
 */

const pct = (v) => (typeof v === 'number' && Number.isFinite(v) ? `${v} km/L` : '—');

export const CoverageChip = ({ row }) => {
  if (!row) return null;
  const thin = typeof row.sample?.coveragePct === 'number' && row.sample.coveragePct < 50;
  return (
    <span
      className="mc-coverage-chip"
      style={thin ? { borderColor: '#F59E0B', color: '#B45309' } : undefined}
      title={thin ? 'Thin coverage — reported, but not ranked' : 'How much data this number rests on'}
    >
      {coverageLabel(row)}
    </span>
  );
};

export const ModelTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  const rank = rankLabel(d);
  return (
    <div className="mc-glass-tooltip">
      <p className="mc-glass-tooltip-title">{d.model}</p>
      <div className="mc-glass-tooltip-row">
        <span className="mc-glass-tooltip-label">Bill km/L</span>
        <span className="mc-glass-tooltip-value">{pct(d.bill?.kmPerL)}</span>
      </div>
      <div className="mc-glass-tooltip-row">
        <span className="mc-glass-tooltip-label">ECU km/L</span>
        <span className="mc-glass-tooltip-value">{pct(d.ecu?.kmPerL)}</span>
      </div>
      <div className="mc-glass-tooltip-row">
        <span className="mc-glass-tooltip-label">Duty pool km/L</span>
        <span className="mc-glass-tooltip-value">{pct(d.expected?.dutyPoolKmPerL)}</span>
      </div>
      <div className="mc-glass-tooltip-row">
        <span className="mc-glass-tooltip-label">Duty</span>
        <span className="mc-glass-tooltip-value">{d.dutyGroup}</span>
      </div>
      <div className="mc-glass-tooltip-row">
        <span className="mc-glass-tooltip-label">Coverage</span>
        <span className="mc-glass-tooltip-value">{coverageLabel(d)}</span>
      </div>
      <div className="mc-glass-tooltip-row">
        <span className="mc-glass-tooltip-label">Rank</span>
        <span className="mc-glass-tooltip-value">{rank.text}</span>
      </div>
    </div>
  );
};

export const VehicleTooltip = ({ active, payload, modelKmPerL }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload;
  if (!d) return null;
  const color = getPerformanceColor(d.status);
  return (
    <div className="mc-glass-tooltip">
      <p className="mc-glass-tooltip-title">{d.vehicleNumber}</p>
      <div className="mc-glass-tooltip-row">
        <span className="mc-glass-tooltip-label">This truck</span>
        <span className="mc-glass-tooltip-value">{pct(d.kmPerL)}</span>
      </div>
      <div className="mc-glass-tooltip-row">
        <span className="mc-glass-tooltip-label">Model (Σkm÷ΣL)</span>
        <span className="mc-glass-tooltip-value">{pct(modelKmPerL)}</span>
      </div>
      <div className="mc-glass-tooltip-row">
        <span className="mc-glass-tooltip-label">ECU km/L</span>
        <span className="mc-glass-tooltip-value">{pct(d.ecuKmPerL)}</span>
      </div>
      <div className="mc-glass-tooltip-row">
        <span className="mc-glass-tooltip-label">
          Own bill↔ECU bias {d.biasVin ? '(per truck)' : ''}
        </span>
        <span className="mc-glass-tooltip-value">
          {typeof d.ecuBillBiasPct === 'number' ? `${(d.ecuBillBiasPct * 100).toFixed(1)}%` : '—'}
        </span>
      </div>
      <div className="mc-glass-tooltip-row">
        <span className="mc-glass-tooltip-label">Measured on</span>
        <span className="mc-glass-tooltip-value">
          {d.observedDays} days · {d.cycles} cycles
        </span>
      </div>
      <div className="mc-glass-tooltip-row">
        <span className="mc-glass-tooltip-label">Variance</span>
        <span
          className="mc-glass-tooltip-value"
          style={{ color, display: 'flex', alignItems: 'center', gap: '6px' }}
        >
          {d.variancePct > 0 ? '+' : ''}
          {d.variancePct}%<span className="mc-indicator-dot" style={{ background: color }} />
        </span>
      </div>
      <div className="mc-glass-tooltip-row">
        <span className="mc-glass-tooltip-label">Status</span>
        <span className="mc-glass-tooltip-value" style={{ color }}>
          {d.status}
        </span>
      </div>
    </div>
  );
};

export const KpiCard = (props) => {
  const { icon: Icon, label, value, sub, iconBg, iconColor } = props;
  return (
    <div className="mc-kpi-card">
      <div className="mc-kpi-icon" style={{ background: iconBg }}>
        <Icon size={18} color={iconColor} />
      </div>
      <div className="mc-kpi-body">
        <span className="mc-kpi-label">{label}</span>
        <span className="mc-kpi-value">{value}</span>
        {sub ? <span className="mc-kpi-sub">{sub}</span> : null}
      </div>
    </div>
  );
};