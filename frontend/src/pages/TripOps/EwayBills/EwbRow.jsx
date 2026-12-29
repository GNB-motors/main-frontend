import OpsPill from '../shared/OpsPill';
import { day, qtyText } from '../shared/opsFormat';
import { isCancelledBill, matchStateOf, routeText, tripOptionLabel, validityOf } from './ewbModel';
import './ewb.css';

/**
 * One received e-way bill. The source branch and the transporter GSTIN are on
 * every row (decision A2); a bill linked on the ERP page shows that link
 * read-only (D4).
 */
export default function EwbRow({ ewb, busy, onAttachSuggested, onAttach, onIgnore }) {
  const validity = validityOf(ewb.validUpto, {
    status: ewb.ewbStatus,
    expiring: ewb.expiring === true,
  });
  const match = matchStateOf(ewb);
  const route = routeText(ewb);
  const load = [
    ewb.material,
    ewb.qty != null ? qtyText({ qty: ewb.qty, unitRaw: ewb.qtyUnit }) : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const cancelled = isCancelledBill(ewb.ewbStatus);
  const suggested =
    !cancelled && ewb.matchStatus === 'SUGGESTED' && ewb.suggestedTrip?.key
      ? ewb.suggestedTrip
      : null;
  return (
    <tr>
      <td>
        <span className="ewb-num">{ewb.ewbNumber}</span>
        <span className="ewb-sub">{ewb.ewbDate ? day(ewb.ewbDate) : 'Date not on record'}</span>
      </td>
      <td>
        {validity.missing ? (
          <span className="tops-missing">Not on record</span>
        ) : (
          <OpsPill tone={validity.tone} small>
            {validity.text}
          </OpsPill>
        )}
      </td>
      <td className="ewb-num">
        {ewb.vehicleNumber || <span className="tops-chip">No vehicle</span>}
      </td>
      <td title={route || undefined}>
        {route || <span className="tops-missing">Places not on record</span>}
        {load ? <span className="ewb-sub">{load}</span> : null}
      </td>
      <td>
        {ewb.branch?.name || <span className="tops-missing">Branch not known</span>}
        <span className="ewb-sub ewb-num">{ewb.transporterGstin || '—'}</span>
      </td>
      <td>
        <OpsPill tone={match.tone} small>
          {match.text}
        </OpsPill>
        {suggested ? <span className="ewb-sub">{tripOptionLabel(suggested)}</span> : null}
      </td>
      <td>
        {match.actionable ? (
          <span className="ewb-actions">
            {suggested ? (
              <button
                type="button"
                className="tops-link"
                disabled={busy}
                aria-label={`Attach e-way bill ${ewb.ewbNumber} to the suggested trip`}
                onClick={() => onAttachSuggested(ewb)}
              >
                Attach
              </button>
            ) : null}
            {cancelled ? null : (
              <button
                type="button"
                className="tops-link"
                disabled={busy}
                aria-label={`Attach e-way bill ${ewb.ewbNumber} to a trip`}
                onClick={() => onAttach(ewb)}
              >
                {suggested ? 'Other trip…' : 'Attach…'}
              </button>
            )}
            <button
              type="button"
              className="tops-link"
              disabled={busy}
              aria-label={`Ignore e-way bill ${ewb.ewbNumber}`}
              onClick={() => onIgnore(ewb)}
            >
              Ignore
            </button>
          </span>
        ) : (
          <span className="tops-missing">{match.erp ? 'Handled on ERP' : '—'}</span>
        )}
      </td>
    </tr>
  );
}
