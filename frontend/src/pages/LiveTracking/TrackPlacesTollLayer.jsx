import { memo, useState } from 'react';
import { InfoWindowF, MarkerF } from '@react-google-maps/api';
import { PLACE_GROUP } from '../PlaceHub/intelligence/placeTypes.js';
import { tollPopupLines } from '../PlaceHub/model/tollPlazas.js';

/** The same colour as a place of the type toll. */
const TOLL = PLACE_GROUP.toll.color;
const SQUARE = 'M -5 -5 L 5 -5 L 5 5 L -5 5 z';

function icon(visited) {
  return {
    path: SQUARE,
    scale: visited ? 1.1 : 0.8,
    fillColor: visited ? TOLL : '#ffffff',
    fillOpacity: 1,
    strokeColor: TOLL,
    strokeWeight: 2,
  };
}

/**
 * Toll plazas: solid where this org's trucks have been, hollow for the rest (shown only with the
 * "All tolls" toggle). Clicking one opens what is known about it.
 */
const TollLayer = memo(function TollLayer({
  plazas,
  interactive,
  markerIcon = icon,
  onSelect,
  selectedId,
}) {
  const [openId, setOpenId] = useState(null);
  const open = (!onSelect && plazas.find((p) => p.id === openId)) || null;
  return (
    <>
      {plazas.map((p) => (
        <MarkerF
          key={`toll-${p.id}`}
          position={{ lat: p.lat, lng: p.lng }}
          icon={markerIcon(p.visited)}
          title={p.name || 'Toll Plaza'}
          clickable={interactive}
          onClick={() => (onSelect ? onSelect(p) : setOpenId(p.id))}
          zIndex={p.id === selectedId ? 4 : p.visited ? 2 : 1}
        />
      ))}
      {open ? (
        <InfoWindowF
          position={{ lat: open.lat, lng: open.lng }}
          onCloseClick={() => setOpenId(null)}
        >
          <div className="ph-toll-pop">
            <strong className="ph-toll-pop-title">{open.name || 'Toll Plaza'}</strong>
            <dl className="ph-toll-pop-lines">
              {tollPopupLines(open).map(([label, text]) => (
                <div key={label} className="ph-toll-pop-line">
                  <dt>{label}</dt>
                  <dd>{text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </InfoWindowF>
      ) : null}
    </>
  );
});

export default TollLayer;
