import { Link } from 'react-router-dom';
import { truckOwnerAlertsLink } from './trackAlertPresentation';
import VehicleAlertItem from './VehicleAlertItem';
import './VehicleAlertSummary.css';

export default function VehicleAlertSummary({ alerts = [], registrationNumber }) {
  if (!alerts.length) return null;
  return (
    <section className="lt-truck-alert-content" aria-label="Truck alerts to review">
      <ul className="lt-truck-alert-list">
        {alerts.map((alert) => (
          <VehicleAlertItem key={alert.id || alert._id} alert={alert} />
        ))}
      </ul>
      <Link to={truckOwnerAlertsLink(alerts[0]?.vehicleNumber || registrationNumber)}>
        Review this truck&apos;s alerts
      </Link>
    </section>
  );
}
