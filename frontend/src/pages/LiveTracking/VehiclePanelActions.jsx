import { Link } from 'react-router-dom';
import { Route, Share2 } from 'lucide-react';
import { trackLink } from '../../utils/redesign/links';
import AlertBadge from './AlertBadge';

/**
 * VehiclePanelActions — tracking, alerts and sharing for this truck.
 *
 * There is no separate Replay button any more: Replay is part of Track
 * mode, which opens the truck's last 24 hours on the map. Track is the
 * orange one because it is the action the owner takes most.
 */
export default function VehiclePanelActions({
  registrationNumber = null,
  onShare = null,
  shareCreating = false,
  alerts = [],
}) {
  const to = trackLink({
    reg: registrationNumber,
    from: new Date(Date.now() - 24 * 3600 * 1000),
    to: new Date(),
  });

  return (
    <div className="vehicle-panel-actions">
      <Link to={to} className="vehicle-panel-action vehicle-panel-action--primary">
        <Route size={15} aria-hidden="true" />
        Track
      </Link>
      <AlertBadge alerts={alerts} registrationNumber={registrationNumber} showLabel />
      <button
        type="button"
        onClick={onShare}
        disabled={shareCreating}
        className="vehicle-panel-action"
      >
        <Share2 size={15} aria-hidden="true" />
        Share
      </button>
    </div>
  );
}
