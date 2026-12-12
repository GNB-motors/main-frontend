import { useId } from 'react';
import { MapPin, Route } from 'lucide-react';

export default function VehicleLayerToggles({
  selectedVehicle,
  isTrailVisible,
  onToggleTrail,
  trailLoading = false,
  tripColourNote = null,
  segmentByTrip,
  setSegmentByTrip,
  isHabitualHaltsVisible,
  habitualHaltsLoading,
  toggleHabitualHalts,
  habitualHalts = [],
}) {
  const hintId = useId();
  const canColourTrips = isTrailVisible && !trailLoading && !tripColourNote;
  const tripHint = trailLoading
    ? 'Loading trail…'
    : !isTrailVisible
      ? 'Show the trail first'
      : tripColourNote || 'See each trip in a different colour';
  const stopCount =
    isHabitualHaltsVisible && habitualHalts.length > 0 ? habitualHalts.length : null;

  return (
    <section className="vehicle-map-options" aria-label="Vehicle map options">
      <div className="vehicle-map-options-heading">
        <h3>Map options</h3>
        {onToggleTrail ? (
          <button
            type="button"
            className="vehicle-trail-toggle"
            onClick={() => onToggleTrail(selectedVehicle)}
          >
            {isTrailVisible ? 'Hide trail' : 'Show trail'}
          </button>
        ) : null}
      </div>
      <div className="vehicle-map-options-grid">
        <div>
          <button
            type="button"
            className="vehicle-map-option"
            aria-pressed={canColourTrips && segmentByTrip}
            aria-describedby={`${hintId}-trips`}
            disabled={!canColourTrips}
            onClick={() => setSegmentByTrip(!segmentByTrip)}
          >
            <Route size={15} aria-hidden="true" />
            Group by trip
          </button>
          <p id={`${hintId}-trips`}>{tripHint}</p>
        </div>
        <div>
          <button
            type="button"
            className="vehicle-map-option"
            aria-pressed={isHabitualHaltsVisible}
            aria-describedby={`${hintId}-stops`}
            aria-busy={habitualHaltsLoading || undefined}
            onClick={() => toggleHabitualHalts(selectedVehicle)}
          >
            <MapPin size={15} aria-hidden="true" />
            Regular stops
            {stopCount ? <span className="vehicle-map-option-count">{stopCount}</span> : null}
          </button>
          <p id={`${hintId}-stops`}>
            {habitualHaltsLoading ? 'Loading stops…' : 'Where this truck often stops'}
          </p>
        </div>
      </div>
    </section>
  );
}
