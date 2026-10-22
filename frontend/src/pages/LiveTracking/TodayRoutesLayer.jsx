import { useState, Fragment } from 'react';
import { PolylineF, MarkerF, InfoWindowF } from '@react-google-maps/api';
import { createGapMarkerIcon } from './trailMarkerIcons.js';
import { gapPolylineOptions, gapMidpoint, gapDescription } from './trailGaps.js';

/* TodayRoutesLayer — the fleet-wide "where everyone went today" overlay.
 *
 * It renders as CHILDREN of the existing <GoogleMap> in LiveMapCanvas: this is
 * a layer on the page's one map, not a second map. Two deliberate rules:
 *
 *   1. Observed stretches are solid; missing stretches are dashed and carry a
 *      "?" badge. They are never merged into one polyline — a merged line
 *      would claim the truck drove ground we have no record of.
 *   2. Clicking a dash opens a window that says what is missing and why, in
 *      words. A gap is not only styled differently, it SAYS it is a gap. */
export default function TodayRoutesLayer({ layer }) {
  const [openGap, setOpenGap] = useState(null);
  if (!layer) return null;
  const { lines = [], gapLines = [] } = layer;
  if (!lines.length && !gapLines.length) return null;

  const icon = createGapMarkerIcon();

  return (
    <>
      {/* Observed ground — solid, thin, under everything else. */}
      {lines.map((l) => (
        <PolylineF
          key={l.key}
          path={l.coords}
          options={{ strokeColor: l.color, strokeOpacity: 0.55, strokeWeight: 3, zIndex: 10 }}
        />
      ))}

      {/* Missing ground — dashed, on top, never dressed up as a road. */}
      {gapLines.map((g) => {
        const mid = gapMidpoint(g);
        if (!mid) return null;
        const isOpen = openGap === g.key;
        return (
          <Fragment key={g.key}>
            <PolylineF path={[g.from, g.to].filter(Boolean)} options={gapPolylineOptions('#DC2626')} />
            <MarkerF
              position={mid}
              icon={icon}
              title={`${g.registrationNumber} — ${gapDescription(g)}`}
              zIndex={1100}
              onClick={() => setOpenGap(isOpen ? null : g.key)}
            />
            {isOpen && (
              <InfoWindowF position={mid} onCloseClick={() => setOpenGap(null)}>
                <div className="lp-gapinfo">
                  <strong className="lp-gapinfo__title">
                    {g.registrationNumber} · missing stretch
                  </strong>
                  <div className="lp-gapinfo__body">{gapDescription(g)}</div>
                  <div className="lp-gapinfo__note">
                    No fixes were reported for the ground between these two points. The dashed
                    line joins them; it is not a road the vehicle drove.
                  </div>
                </div>
              </InfoWindowF>
            )}
          </Fragment>
        );
      })}
    </>
  );
}