import { Navigate, useLocation } from 'react-router-dom';
import { fleetDestination } from '../../utils/redesign/fleetDestination';

export default function AlertsRedirect() {
  const location = useLocation();
  return (
    <Navigate
      to={fleetDestination(location.pathname + location.search + location.hash) || '/alert-inbox'}
      state={location.state}
      replace
    />
  );
}
