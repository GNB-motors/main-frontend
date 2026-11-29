import { AlertCircle } from 'lucide-react';
import { opsErrorMessage } from './opsErrors';
import './tripOps.css';

/** "Could not load this section", the reason, and Try again — inside its own card only. */
export default function OpsError({ title = 'Could not load this section', error, onRetry }) {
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
