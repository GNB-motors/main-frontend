import RoadTrailLegend from '../../components/map/RoadTrailLegend';
import { toLayers, summaryOf } from '../../lib/roadTrail';
import renderIconSvg from './renderIconSvg.jsx';
import TrailDateFilter from './TrailDateFilter.jsx';

export default function MapOverlayControls({
  setIsRailOpen,
  triggerMapResize,
  handleZoomIn,
  handleZoomOut,
  onFitFleet,
  isTrailVisible,
  roadTrail,
  mapMode,
  setMapMode,
  selectedVehicle,
  replayState,
  trailSelection,
  trailLoading,
  trailNotice,
  loadTrail,
  listLabel = 'Fleet list',
  searchBox = null,
  legend = null,
  trafficToggle = null,
  followCameraToggle = null,
  trackTollStatus = null,
}) {
  const showTrailDates = Boolean(selectedVehicle && isTrailVisible && !replayState?.on);
  const showRoadLegend = Boolean(isTrailVisible && roadTrail);

  // The map has four corners and each one holds ONE stack, so nothing can be
  // drawn on top of anything else: the left column (search, live telemetry,
  // the filters), the right column (traffic, fleet list, trail dates, road
  // legend), the zoom at the bottom-right and Map/Satellite at the
  // bottom-left. Each stack grows downwards (or upwards) inside its own box.
  return (
    <>
      <div className="ov ov--left">
        {searchBox ? <div className="ov-left-row">{searchBox}</div> : null}
        {legend}
      </div>

      <div className="ov ov--right">
        <div className="ov-right-row">
          {/* Fleet list re-opener: only when the rail is closed. */}
          <button
            className="mbtn ov-fleet-reopen"
            onClick={() => {
              setIsRailOpen?.(true);
              setTimeout(() => triggerMapResize?.(), 240);
            }}
          >
            {renderIconSvg('list', 15)}
            {listLabel}
          </button>
          {trafficToggle}
          {followCameraToggle}
        </div>

        {trackTollStatus ? <div className="w-[280px] max-w-full">{trackTollStatus}</div> : null}

        {showTrailDates && (
          <div className="ov-trail-dates">
            <TrailDateFilter
              selection={trailSelection}
              loading={trailLoading}
              notice={trailNotice}
              onSelect={(selection) => loadTrail(selectedVehicle, selection)}
            />
          </div>
        )}

        {showRoadLegend && (
          <div className="road-legend-card">
            <RoadTrailLegend
              layers={toLayers(roadTrail)}
              calibrated={roadTrail.calibrated}
              summary={summaryOf(roadTrail)}
            />
          </div>
        )}
      </div>

      {/* Bottom-right: zoom and fleet overview. */}
      <div className="ov ov--lc">
        <button className="ctrl" title="Zoom in" aria-label="Zoom in" onClick={handleZoomIn}>
          {renderIconSvg('plus', 18)}
        </button>

        <button className="ctrl" title="Zoom out" aria-label="Zoom out" onClick={handleZoomOut}>
          {renderIconSvg('minus', 18)}
        </button>

        {onFitFleet ? (
          <button
            type="button"
            className="ctrl"
            title="Fit all"
            aria-label="Fit all"
            onClick={onFitFleet}
          >
            {renderIconSvg('expand', 18)}
          </button>
        ) : null}
      </div>

      {/* Bottom-left: Map/Satellite. */}
      <div className="ov ov--bl">
        <div className="segmented">
          <button aria-pressed={mapMode === 'map'} onClick={() => setMapMode?.('map')}>
            Map
          </button>
          <button aria-pressed={mapMode === 'sat'} onClick={() => setMapMode?.('sat')}>
            Satellite
          </button>
        </div>
      </div>
    </>
  );
}
