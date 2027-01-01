import PlaceLabel from '../../components/ui/PlaceLabel';
import { UNNAMED_PLAZA } from './tollCrossingFacts';

/**
 * The name of a toll plaza. A booth with no name on file says so, with the
 * nearest place we know beside it, and never passes as a plaza called "Toll Plaza".
 */
export default function PlazaName({ name, named, lat, lng }) {
  if (named !== false) return <span className="tolls-primary">{name}</span>;
  return (
    <span className="tolls-unnamed">
      <span className="tolls-primary">{UNNAMED_PLAZA}</span>
      {lat != null && lng != null && (
        <PlaceLabel lat={lat} lng={lng} showMap={false} showDetails={false} />
      )}
    </span>
  );
}
