import PlaceIcon from '../../../components/Icons/PlaceIcon.jsx';
import {
  Building2,
  Focus,
  Map as MapIcon,
  MapPinned,
  Maximize2,
  Minimize2,
  Satellite,
} from 'lucide-react';
import LocationSearch from '../LocationSearch.jsx';

export default function MapToolbar({
  isLoaded,
  onMapSearch,
  tab,
  showContext,
  setShowContext,
  showPoi,
  setShowPoi,
  showUsedTolls,
  setShowUsedTolls,
  showAllTolls,
  setShowAllTolls,
  satellite,
  setSatellite,
  setFitNonce,
  fullScreen,
  onFullScreen,
}) {
  return (
    <div className="ph-map-top">
      <div className="ph-map-search">
        <LocationSearch
          isLoaded={isLoaded}
          onPick={onMapSearch}
          placeholder="Go to a town or address"
        />
      </div>
      <div className="ph-map-tools">
        {tab !== 'places' && tab !== 'routes' && (
          <button
            type="button"
            className={`ph-tool${showContext ? ' is-on' : ''}`}
            onClick={() => setShowContext((v) => !v)}
            aria-pressed={showContext}
            title="Show your warehouses and zones"
          >
            <MapPinned size={15} /> Your places
          </button>
        )}
        <button
          type="button"
          className={`ph-tool${showPoi ? ' is-on' : ''}`}
          onClick={() => setShowPoi((v) => !v)}
          aria-pressed={showPoi}
          title="Plants, sidings, pumps and dhabas the map data knows about — zoom in to see them"
        >
          <Building2 size={15} /> Map data
        </button>
        <button
          type="button"
          className={`ph-tool${showUsedTolls ? ' is-on' : ''}`}
          onClick={() => setShowUsedTolls((v) => !v)}
          aria-pressed={showUsedTolls}
          title="Show toll plazas your trucks have used"
        >
          <PlaceIcon layer="tolls" size={17} /> Used tolls
        </button>
        <button
          type="button"
          className={`ph-tool${showAllTolls ? ' is-on' : ''}`}
          onClick={() => setShowAllTolls((v) => !v)}
          aria-pressed={showAllTolls}
          title="Show used toll plazas and every other plaza in view — zoom in to see them"
        >
          <PlaceIcon layer="tolls" size={17} /> All tolls
        </button>
        <button
          type="button"
          className={`ph-tool${satellite ? ' is-on' : ''}`}
          onClick={() => setSatellite((v) => !v)}
          aria-pressed={satellite}
          title={satellite ? 'Road map' : 'Satellite'}
        >
          {satellite ? <MapIcon size={15} /> : <Satellite size={15} />}
          {satellite ? 'Map' : 'Satellite'}
        </button>
        <button
          type="button"
          className="ph-tool"
          onClick={() => setFitNonce((n) => n + 1)}
          title="Zoom out until everything in the list is on the map"
        >
          <Focus size={15} aria-hidden="true" /> Fit all
        </button>
        <button
          type="button"
          className={`ph-tool${fullScreen ? ' is-on' : ''}`}
          onClick={onFullScreen}
          aria-pressed={fullScreen}
          title={fullScreen ? 'Back to the list (Esc)' : 'Only the map, without the menu and list'}
        >
          {fullScreen ? (
            <Minimize2 size={15} aria-hidden="true" />
          ) : (
            <Maximize2 size={15} aria-hidden="true" />
          )}
          {fullScreen ? 'Exit full screen' : 'Full screen'}
        </button>
      </div>
    </div>
  );
}
