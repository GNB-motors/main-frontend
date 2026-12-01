import { Link } from 'react-router-dom';
import { formatDateIST } from '../../utils/dateUtils';

/** Unknown is never zero: an em dash, and the sentence that says why. */
const EM_DASH = '—';

/** A count that is unknown reads as an em dash, never as a zero. */
function countLabel(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return EM_DASH;
  return value.toLocaleString('en-IN');
}

/**
 * Why a feature has no rows, in plain words.
 *
 * `reasonHidden` is the card's own reason and always wins. The older `reason`
 * is only shown when the coverage sentence does not already say it (the API
 * puts it there when the store is empty).
 */
function reasonOf(feature, coverageText) {
  if (feature?.reasonHidden) return feature.reasonHidden;
  const reason = feature?.reason;
  if (!reason) return null;
  return coverageText.includes(reason) ? null : reason;
}

/** One feature: what it is, how much data it has, and where it lives. */
export default function IntelHomeCard({ feature }) {
  const coverage = feature?.coverage || {};
  const coverageText = coverage.text || '';
  const have = coverage.have;
  const total = coverage.total;
  const route = Array.isArray(feature?.routes) && feature.routes.length ? feature.routes[0] : null;
  const reason = reasonOf(feature, coverageText);
  const asOf = feature?.asOf ? formatDateIST(feature.asOf) : null;

  return (
    <article className="intel-home-card">
      <div className="intel-home-card-head">
        <h4 className="intel-home-card-name">{feature?.name}</h4>
        {route ? (
          <Link className="intel-home-card-link" to={route} title={`Open ${route}`}>
            {route}
          </Link>
        ) : null}
      </div>
      {coverageText ? <p className="intel-home-card-coverage">{coverageText}</p> : null}
      <p className="intel-home-card-counts">
        <span className="intel-home-count">
          <span
            className={`intel-home-count-value${have == null ? ' intel-home-count-value--unknown' : ''}`}
            title={have == null ? coverageText || 'Not counted yet' : undefined}
          >
            {countLabel(have)}
          </span>
          <span className="intel-home-count-label">in the last 7 days</span>
        </span>
        <span className="intel-home-count">
          <span
            className={`intel-home-count-value${total == null ? ' intel-home-count-value--unknown' : ''}`}
            title={total == null ? coverageText || 'Not counted yet' : undefined}
          >
            {countLabel(total)}
          </span>
          <span className="intel-home-count-label">in total</span>
        </span>
      </p>
      {reason ? <p className="intel-home-card-reason">{reason}</p> : null}
      {asOf ? <p className="intel-home-card-asof">As of {asOf}</p> : null}
    </article>
  );
}

