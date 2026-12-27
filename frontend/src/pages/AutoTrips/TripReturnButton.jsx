import { useSearchParams } from 'react-router-dom';
import TripBackButton from './TripBackButton';
import { cameFromTrips } from './tripWorkspace';

/**
 * The way back for a page the Trips list opened (Trip approvals, Trip report).
 * It shows only when the link says so (?returnTo=/auto-trips...): someone who
 * came from the menu has no list to go back to.
 */
export default function TripReturnButton() {
  const [params] = useSearchParams();
  return cameFromTrips(params) ? <TripBackButton /> : null;
}
