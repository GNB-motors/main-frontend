import { useMemo, useState } from 'react';
import { useLayerGroup, useLeafletMap } from '../../routeHubMap';
import NetworkChip from './NetworkChip.jsx';
import {
  COST_BANDS,
  COST_UNKNOWN,
  drawableRoutes,
  drawNetwork,
  OVERSPEED_COLOR,
  placedEvents,
  roadsLine,
} from './networkMap.js';

/** The map of the Overview: the fleet's routes on their real roads. */
export default function NetworkCard({ go, first, profit, overspeed }) {
  const [chip, setChip] = useState(null);
  const routes = useMemo(() => profit?.routes || [], [profit]);
  const drawable = useMemo(() => drawableRoutes(routes), [routes]);
  const events = useMemo(() => placedEvents(overspeed), [overspeed]);
  const { containerRef, mapRef } = useLeafletMap();

  useLayerGroup(
    mapRef,
    (group, map) =>
      drawNetwork(group, map, {
        drawable,
        events,
        onPick: setChip,
        onEvent: (vehicle) => go('overspeed', { v: vehicle.vehicleId }),
      }),
    [drawable, events, go],
  );

  return (
    <div className="card s8" style={{ minHeight: 560 }}>
      <div className="card-head">
        <h3>Your routes</h3>
        <span className="hint">Coloured by cost per km · last 30 days</span>
        <span className="sp" />
        <div className="legend">
          {[...Object.values(COST_BANDS), COST_UNKNOWN].map((band) => (
            <span key={band.label}>
              <i style={{ background: band.color }} />
              {band.label}
            </span>
          ))}
          <span>
            <i className="dot" style={{ background: OVERSPEED_COLOR }} />
            Overspeed
          </span>
        </div>
      </div>
      <div className="mapbox">
        <div className="lmap" ref={containerRef} />
        <NetworkChip
          chip={chip}
          setChip={setChip}
          go={go}
          first={first}
          routes={routes}
          failed={profit == null}
          note={roadsLine({
            failed: profit == null,
            total: routes.length,
            drawn: drawable.length,
          })}
        />
      </div>
    </div>
  );
}
