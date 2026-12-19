import { createPortal } from 'react-dom';

/** Reuse the view's own data and actions in the hub's top KPI row. */
export default function ViewKpiBar({ target = null, items }) {
  const cards = (
    <div className="mhub-kpis">
      {items.map(({ label, value, unit, note, critical, onClick, pressed }) => (
        <section className="mhub-kpi" aria-label={label} key={label}>
          <div className="mhub-kpi-head">
            {onClick ? (
              <button
                type="button"
                className="mhub-kpi-link"
                onClick={onClick}
                aria-pressed={pressed}
              >
                {label}
              </button>
            ) : (
              label
            )}
          </div>
          <div className={`mhub-kpi-value${critical ? ' mhub-kpi-value--critical' : ''}`}>
            {value ?? '—'}
            {unit ? <small>{unit}</small> : null}
          </div>
          <div className="mhub-kpi-foot">{note}</div>
        </section>
      ))}
    </div>
  );
  return target ? createPortal(cards, target) : cards;
}
