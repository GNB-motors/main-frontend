import { formatNum } from '../../../utils/formatters';

/** The fleet's health this week: the grade and the points behind it. */
export default function NdHealthCard({ healthScore }) {
  const known = healthScore && healthScore.grade != null;
  return (
    <div className="nd-card">
      <div className="nd-card-head">
        <h2>Fleet health</h2>
        <span className="nd-sp" />
        <span className="nd-hint">Last 7 days</span>
      </div>
      <div className="nd-ministats">
        <div className="nd-ministat">
          <div className="nd-k">Health score</div>
          <div className="nd-v" title={known ? undefined : 'Not measured yet'}>
            {known ? `Grade ${healthScore.grade}` : '—'}
          </div>
        </div>
        <div className="nd-ministat">
          <div className="nd-k">Points</div>
          <div className="nd-v" title={known ? undefined : 'Not measured yet'}>
            {known ? `${formatNum(healthScore.score)}/100` : '—'}
          </div>
        </div>
      </div>
    </div>
  );
}

