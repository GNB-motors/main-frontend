import { SAP_REASONS, verdictView } from './sapModel';
import './Sap.css';

/**
 * The verdict pill.
 *
 * `tolerance` is the org's own `tolerancePct`, which the resolver stamps on the
 * trip's SAP snapshot. There is deliberately no default: this component used to
 * fall back to a hard-coded 10%, which quietly disagreed with an org that had
 * set anything else. With no tolerance we say so rather than invent one.
 */
export default function SapPill({
  sap,
  comparison = sap?.oneWay,
  tolerance = sap?.tolerancePct,
}) {
  if (sap && sap.status !== 'MATCHED')
    return <span className="sap-muted">{SAP_REASONS[sap.status] || 'SAP not computed yet'}</span>;
  if (tolerance == null)
    return <span className="sap-muted">No tolerance set for this org</span>;
  const view = verdictView(comparison, tolerance);
  return <span className={`sap-pill sap-pill--${view.tone}`}>{view.text}</span>;
}
