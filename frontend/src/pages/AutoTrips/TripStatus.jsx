import { Link } from 'react-router-dom';
import { STATUS_CLASS, STATUS_LABEL } from './autoTripFormat';

/**
 * The trip's status pill. A truck still on the road links to itself on Live
 * Tracking, where its position and likely destination are.
 */
export default function TripStatus({ status, registrationNumber = null }) {
  const className = `atx-status ${STATUS_CLASS[status] || 'atx-status--open'}`;
  const label = STATUS_LABEL[status] || status;
  if (status === 'OPEN' && registrationNumber) {
    return (
      <Link
        className={`${className} atx-status--link`}
        to={`/live-tracking?vehicle=${encodeURIComponent(registrationNumber)}`}
        title="See this truck live"
        onClick={(event) => event.stopPropagation()}
      >
        {label}
      </Link>
    );
  }
  return <span className={className}>{label}</span>;
}
