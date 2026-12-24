import OpsPill from '../shared/OpsPill';
import './tripDetail.css';

const BASIS_TONE = { Actual: 'ok', Estimated: 'info', 'At least': 'warn', Unknown: 'neutral' };

/** One P&L line: label, its basis, the amount (dashed when estimated), and why when unknown. */
export default function PnlRow({ label, line, total = false }) {
  const cls = [
    'tdx-amount',
    line.unknown && 'is-unknown',
    line.estimated && 'is-estimated',
    line.partial && 'is-partial',
    line.negative && 'is-bad',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <div className={total ? 'is-total' : undefined}>
      <span>{label}</span>
      <OpsPill tone={BASIS_TONE[line.basisText] || 'neutral'} small>
        {line.basisText}
      </OpsPill>
      <span className={cls}>{line.text}</span>
      {line.why && (line.unknown || line.estimated || line.partial) ? (
        <span className="tdx-why">{line.why}</span>
      ) : null}
    </div>
  );
}
