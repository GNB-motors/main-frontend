import { ChevronDown, CircleAlert } from 'lucide-react';
import './CoverageDetails.css';

/** A quiet summary keeps coverage warnings visible while the breakdown stays optional. */
export default function CoverageDetails({
  label,
  warning,
  children,
  showLabel = 'View details',
  hideLabel = 'Hide details',
  className = '',
}) {
  return (
    <details className={`coverage-details ${className}`}>
      <summary className="coverage-details-summary">
        <span className="coverage-details-heading">
          {label ? <span>{label}</span> : null}
          {warning ? (
            <span className="coverage-details-warning">
              <CircleAlert size={14} aria-hidden="true" />
              {warning}
            </span>
          ) : null}
        </span>
        <span className="coverage-details-action">
          <span className="coverage-details-show">{showLabel}</span>
          <span className="coverage-details-hide">{hideLabel}</span>
          <ChevronDown size={14} aria-hidden="true" />
        </span>
      </summary>
      <div className="coverage-details-body">{children}</div>
    </details>
  );
}
