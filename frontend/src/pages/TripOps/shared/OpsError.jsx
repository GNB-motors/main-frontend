import { AlertCircle } from 'lucide-react';
import { isNotFound, opsErrorMessage } from './opsErrors';
import OpsUnavailable from './OpsUnavailable';
import './tripOps.css';

/**
 * "Could not load this section", the reason, and Try again — inside its own
 * card only. A section whose read answered 404 (it has `onRetry`) is not
 * broken: the server does not serve it yet, so it shows the empty state
 * instead of a red error. A failed save keeps the error.
 */
export default function OpsError({ title = 'Could not load this section', error, onRetry }) {
  if (onRetry && isNotFound(error)) return <OpsUnavailable />;
  return (
    <div className="tops-error" role="alert">
      <AlertCircle size={18} aria-hidden="true" />
      <div>
        <strong>{title}</strong>
        {error ? <p>{opsErrorMessage(error)}</p> : null}
      </div>
      {onRetry ? (
        <button type="button" className="tops-btn tops-btn--sm" onClick={onRetry}>
          Try again
        </button>
      ) : null}
    </div>
  );
}
