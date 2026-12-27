import { useId, useState } from 'react';
import { acknowledgeItem } from '../../services/AlertInboxService';
import useMutation from '../../hooks/useMutation';
import { billCheckView } from '../../utils/billCheck';
import { formatIST } from '../OwnerAlerts/ownerAlertsModel';
import { alertBoxView } from './trackAlertPresentation';

/** One alert of a truck, readable in five seconds; the older reports are one click away. */
export default function VehicleAlertItem({ alert }) {
  const [showEarlier, setShowEarlier] = useState(false);
  const earlierId = useId();
  const view = alertBoxView(alert);
  const bill = billCheckView(alert.billCheck);
  // The service tells the page that the inbox changed, and the feed reads again.
  const { mutate, data, loading, error } = useMutation(() => acknowledgeItem(view.id));

  return (
    <li>
      <div className="lt-truck-alert-heading">
        <strong>{view.title}</strong>
        {view.severity ? <span>{view.severity.toLowerCase()}</span> : null}
      </div>
      <p className="lt-truck-alert-what" title={view.what}>
        {view.what}
      </p>
      {view.todo ? (
        <p className="lt-truck-alert-todo">
          <span>To do:</span> {view.todo}
        </p>
      ) : null}
      {bill ? <p className="lt-truck-alert-todo">{bill.label}.</p> : null}
      <p className="lt-truck-alert-meta">
        <time dateTime={view.at || undefined} title={view.at ? formatIST(view.at) : undefined}>
          {view.when}
        </time>
        {view.reports ? ` · ${view.reports}` : ''}
      </p>
      <div className="lt-truck-alert-actions">
        {view.id ? (
          <button
            type="button"
            onClick={() => mutate().catch(() => {})}
            disabled={loading || Boolean(data)}
          >
            {data ? 'Acknowledged' : loading ? 'Saving…' : 'Acknowledge'}
          </button>
        ) : null}
        {view.earlier.length ? (
          <button
            type="button"
            className="is-quiet"
            aria-expanded={showEarlier}
            aria-controls={earlierId}
            onClick={() => setShowEarlier((open) => !open)}
          >
            {showEarlier ? 'Hide earlier' : `Show earlier (${view.earlier.length})`}
          </button>
        ) : null}
      </div>
      {error ? (
        <p className="lt-truck-alert-error" role="alert">
          Could not save. Try again.
        </p>
      ) : null}
      {showEarlier ? (
        <ul id={earlierId} className="lt-truck-alert-earlier">
          {view.earlier.map((line) => (
            <li key={line.key}>
              <span>{line.when}</span>
              {line.text}
            </li>
          ))}
          {view.notListed ? <li>{view.notListed} older reports are not listed.</li> : null}
        </ul>
      ) : null}
    </li>
  );
}
