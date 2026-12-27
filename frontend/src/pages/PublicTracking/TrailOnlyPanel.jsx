import { windowText } from '../LiveTracking/shareOptions.js';
import Icon from './PublicTrackingIcon.jsx';

/** Panel of a trail-only link: which hours it shows, and nothing about now. */
export default function TrailOnlyPanel({ vehicle, color }) {
  return (
    <>
      <div className="pt-panel-head">
        <div className="pt-tile" style={{ '--c': color }}>
          <Icon name="truck" size={22} />
        </div>
        <div className="pt-idblock">
          <div className="pt-plate">{vehicle.registrationNumber}</div>
          <div className="pt-sub">{vehicle.label || 'Shared trail'}</div>
        </div>
      </div>
      <div className="pt-lines">
        <div className="pt-line">
          <Icon name="clock" />
          <span>{windowText(vehicle.trailFrom, vehicle.trailTo) || 'Past hours'}</span>
        </div>
        <div className="pt-line">
          <Icon name="route" />
          <span>Where the truck was in these hours. Its position now is not shared.</span>
        </div>
      </div>
    </>
  );
}
