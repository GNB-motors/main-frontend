import { useLocation } from 'react-router-dom';
import RedirectWithState from './RedirectWithState';

// Place Intelligence was folded into Place Hub; `?place=<siteId>` still opens that place.
function PlacesRedirect() {
  const id = new URLSearchParams(useLocation().search).get('place');
  const to = id ? `/place-hub?place=${encodeURIComponent(`site:${id}`)}` : '/place-hub';
  return <RedirectWithState to={to} />;
}

export default PlacesRedirect;
