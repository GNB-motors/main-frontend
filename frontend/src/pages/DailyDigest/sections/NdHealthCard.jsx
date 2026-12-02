import { formatNum } from '../../../utils/formatters';

/** The fleet's health this week: the grade and the points behind it. */
export default function NdHealthCard({ healthScore }) {
  const known = healthScore?.grade != null;
  const scoreKnown = healthScore?.score != null;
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
          <div className="nd-v">
            {known ? `Grade ${healthScore.grade}` : '—'}
            {!known ? <span className="nd-reading-note">Not measured yet</span> : null}
          </div>
        </div>
        <div className="nd-ministat">
          <div className="nd-k">Points</div>
          <div className="nd-v">
            {scoreKnown ? `${formatNum(healthScore.score)}/100` : '—'}
            {!scoreKnown ? <span className="nd-reading-note">Not measured yet</span> : null}
          </div>
        </div>
      </div>
    </div>
  );
}
