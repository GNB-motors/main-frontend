import PlaceHoverTooltip from './PlaceHoverTooltip.jsx';
import { placeTypeText } from '../model/placeGroups.js';
import { memo, useCallback, useMemo, useState } from 'react';
import { CircleF, PolygonF } from '@react-google-maps/api';
import { RISK_COLOR, styleOfType } from '../placeHubStyle.js';

const PlaceShapeGeometry = memo(function PlaceShapeGeometry({
  place,
  selected,
  showCircle,
  interactive,
  onSelect,
  onMouseOver,
  onMouseOut,
}) {
  const { color } = styleOfType(place.type);
  const proposed = place.status === 'PROPOSED';
  // The fill keeps the colour of the place type, like the pin. A fuel risk is
  // the red edge around it, like the red ring of the pin.
  const risk = Boolean(place.risk);
  const edge = risk ? RISK_COLOR : color;
  const options = useMemo(
    () => ({
      strokeColor: edge,
      strokeOpacity: proposed && !risk ? 0.6 : 0.9,
      strokeWeight: selected ? 3 : risk ? 2.5 : 1.5,
      fillColor: color,
      fillOpacity: selected ? 0.22 : 0.08,
      clickable: interactive,
    }),
    [edge, color, proposed, risk, selected, interactive],
  );
  const areaOptions = useMemo(
    () => ({
      strokeColor: edge,
      strokeOpacity: proposed && !risk ? 0.6 : 0.9,
      strokeWeight: (selected ? 3 : 2) + (risk ? 0.5 : 0),
      fillColor: color,
      fillOpacity: selected ? 0.3 : 0.18,
      clickable: interactive,
    }),
    [edge, color, proposed, risk, selected, interactive],
  );
  // The busiest part sits on top, same colour, darker, with no edge of its own.
  const coreOptions = useMemo(
    () => ({
      ...areaOptions,
      strokeOpacity: 0,
      strokeWeight: 0,
      fillOpacity: 0.45,
    }),
    [areaOptions],
  );
  const click = useCallback(() => onSelect(place.id), [onSelect, place.id]);
  // A real area: one polygon per part, each with its holes — no circle on top.
  if (place.polygonParts?.length || place.coreParts?.length) {
    return (
      <>
        {place.polygonParts?.map((part, i) => (
          <PolygonF
            key={`a-${i}`}
            paths={part}
            options={areaOptions}
            onClick={click}
            onMouseOver={onMouseOver}
            onMouseOut={onMouseOut}
          />
        ))}
        {place.coreParts?.map((part, i) => (
          <PolygonF
            key={`c-${i}`}
            paths={part}
            options={coreOptions}
            onClick={click}
            onMouseOver={onMouseOver}
            onMouseOut={onMouseOut}
          />
        ))}
      </>
    );
  }
  if (place.polygon)
    return (
      <PolygonF
        paths={place.polygon}
        options={areaOptions}
        onClick={click}
        onMouseOver={onMouseOver}
        onMouseOut={onMouseOut}
      />
    );
  if (!showCircle || !place.radiusM) return null;
  return (
    <CircleF
      center={{ lat: place.lat, lng: place.lng }}
      radius={place.radiusM}
      options={options}
      onClick={click}
      onMouseOver={onMouseOver}
      onMouseOut={onMouseOut}
    />
  );
});

export default memo(function PlaceShape(props) {
  const [position, setPosition] = useState(null);
  // When the place also has a pin, that marker owns the hover card — the shape
  // staying silent avoids two identical tooltips stacking on the same place.
  const { place, interactive, showTooltip = true } = props;
  return (
    <>
      <PlaceShapeGeometry
        {...props}
        onMouseOver={(event) =>
          interactive && setPosition(event?.latLng || { lat: place.lat, lng: place.lng })
        }
        onMouseOut={() => setPosition(null)}
      />
      {position && interactive && showTooltip && (
        <PlaceHoverTooltip
          position={position}
          label={place.name || 'Unnamed place'}
          details={[placeTypeText(place), place.risk ? 'Fuel risk' : null]}
        />
      )}
    </>
  );
});
