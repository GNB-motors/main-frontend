import { useId } from 'react';
import './tripOps.css';

/**
 * The skill's card (section 6.1–6.2): title and count on the left, one action
 * on the right, 18px 20px padding. `flush` runs a table or strip edge to edge.
 */
export default function OpsCard({
  title,
  subtitle,
  count = null,
  countBad = false,
  actions = null,
  flush = false,
  className = '',
  as = 'section',
  children,
}) {
  const id = useId();
  const Tag = as;
  return (
    <Tag
      className={['tops-card', flush && 'tops-card--flush', className].filter(Boolean).join(' ')}
      aria-labelledby={title ? id : undefined}
    >
      {title || actions ? (
        <div className="tops-card-head">
          <div>
            {title ? (
              <h3 id={id} className="tops-card-title">
                {title}
                {count != null ? (
                  <span className={`tops-count${countBad ? ' tops-count--bad' : ''}`}>{count}</span>
                ) : null}
              </h3>
            ) : null}
            {subtitle ? <p className="tops-card-sub">{subtitle}</p> : null}
          </div>
          {actions ? <div className="tops-card-actions">{actions}</div> : null}
        </div>
      ) : null}
      {children}
    </Tag>
  );
}
