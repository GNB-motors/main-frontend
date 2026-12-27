import { useEffect, useState } from 'react';
import FleetDataService from '../../services/FleetDataService.js';
import { newestOdometer } from './vehicleMetricReadings.js';
import VehiclePanelHeader from './VehiclePanelHeader.jsx';
import VehicleReadingTiles from './VehicleReadingTiles.jsx';
import VehicleStats from './VehicleStats.jsx';
import VehicleNowCard from './VehicleNowCard.jsx';
import GpsBoxNote from './GpsBoxNote.jsx';
import WhereNextSection from './WhereNextSection.jsx';
import InsightChipsSection from './InsightChipsSection.jsx';
import VehicleIssuesSection from './VehicleIssuesSection.jsx';
import VehicleDriverSection from './VehicleDriverSection.jsx';
import HelpNearbySection from './HelpNearbySection.jsx';
import VehicleDetailsCard from './VehicleDetailsCard.jsx';
import VehicleAccountBanner from './VehicleAccountBanner.jsx';
import VehiclePanelActions from './VehiclePanelActions.jsx';
import WeatherSection from './WeatherSection.jsx';
import VehicleLayerToggles from './VehicleLayerToggles.jsx';
import TrackIdlingChip from './TrackIdlingChip.jsx';
import DestinationIntentSection from './DestinationIntentSection.jsx';
import KnownDestinationSection from './KnownDestinationSection.jsx';
import { formatKnownEtaLine, matchKnownEta } from '../../lib/knownEta';
import { fallbackNow } from './vehiclePanelModel';
import { pausedLinkFor } from '../../lib/fleetLink';
import { useFleetLink } from '../../contexts/fleetLinkContext';

/**
 * VehicleDetailPanel — what the owner needs to know about one truck.
 *
 * The order is the order of the owner's questions: what truck is this and
 * is the data live; what is it doing now; where is it going; is it doing
 * well; who is driving; who can help.
 *
 * The data comes from the live stream row for the truck, mapped into the
 * panel's view model — every section then shows its own honest empty state.
 */
export default function VehicleDetailPanel({
  selectedVehicle,
  setSelectedId,
  exitReplay,
  onBackToFleet,
  isTrailVisible,
  onToggleTrail,
  trailLoading,
  tripColourNote,
  shareCreating,
  handleShareVehicle,
  selectedDriver,
  weather,
  weatherLoading,
  weatherContext,
  segmentByTrip = true,
  setSegmentByTrip,
  isHabitualHaltsVisible = false,
  habitualHaltsLoading = false,
  toggleHabitualHalts,
  habitualHalts = [],
  idlingMinutes = null,
  vehicleAlerts = [],
  showIntent = false,
  knownEtas = [],
  onWhereNext = null,
}) {
  const reg = selectedVehicle?.plate ?? null;
  const vin = selectedVehicle?.vin ?? null;
  const { index: linkIndex, openPanel } = useFleetLink();
  const [odometerSources, setOdometerSources] = useState(null);
  useEffect(() => {
    setOdometerSources(null);
    if (!reg) return undefined;
    const controller = new AbortController();
    Promise.allSettled([
      FleetDataService.getVehicleHealth(reg, { days: 1, limit: 1 }, controller.signal),
      vin ? FleetDataService.getLatestVehicleStatus(vin, controller.signal) : Promise.resolve([]),
    ]).then(([health, status]) => {
      if (!controller.signal.aborted)
        setOdometerSources({
          reg,
          vin,
          health: health.status === 'fulfilled' ? health.value?.latest : null,
          status: status.status === 'fulfilled' ? status.value?.[0] : null,
        });
    });
    return () => controller.abort();
  }, [reg, vin]);

  // A destination we know (a trip plan, a SAP dispatch) beats a predicted one.
  const knownLine = formatKnownEtaLine(matchKnownEta(knownEtas, reg));

  // The live stream already carries the position row, so the panel reads it
  // straight from there — no second endpoint to keep alive.
  const now = fallbackNow(selectedVehicle, selectedDriver);
  // The dead login that explains why this truck is silent, whoever its provider is.
  const account = pausedLinkFor(linkIndex, reg, now?.view.lastFixAt);
  const sources =
    odometerSources?.reg === reg && odometerSources?.vin === vin ? odometerSources : null;
  const odometer = newestOdometer(selectedVehicle ?? {}, sources?.health, sources?.status);
  if (now && odometer)
    now.readings.odometerKm = {
      ...odometer,
      freshness: odometer.freshness ?? (odometer.isStale ? 'stale' : 'recent'),
    };

  return (
    <div
      className={`railview railview--detail ${selectedVehicle ? 'open' : ''}`}
      aria-live="polite"
    >
      {selectedVehicle && (
        <>
          <div className="dbody">
            <VehicleAccountBanner account={account} />

            <VehiclePanelHeader
              now={now}
              account={account}
              onOpenAccount={() => openPanel(account?.accountId)}
              onBackToFleet={() => {
                if (onBackToFleet) return onBackToFleet();
                setSelectedId(null);
                exitReplay();
              }}
              actions={
                <VehiclePanelActions
                  registrationNumber={reg}
                  alerts={vehicleAlerts}
                  onShare={() => handleShareVehicle(selectedVehicle)}
                  shareCreating={shareCreating}
                />
              }
            />

            {idlingMinutes ? (
              <div className="mb-2">
                <TrackIdlingChip minutes={idlingMinutes} />
              </div>
            ) : null}

            <VehicleNowCard now={now} vehicle={selectedVehicle} compact />

            <GpsBoxNote gpsBox={selectedVehicle.gpsBox} />

            <VehicleReadingTiles now={now} vehicle={selectedVehicle} />

            <VehicleStats now={now} vehicle={selectedVehicle} health={sources?.health} />

            <WhereNextSection registrationNumber={reg} onPrediction={onWhereNext} />

            <InsightChipsSection chips={now?.chips ?? []} registrationNumber={reg} />

            <VehicleIssuesSection issues={now?.issues ?? []} registrationNumber={reg} />

            <VehicleDriverSection driver={now?.driver ?? null} />

            <HelpNearbySection nearbyHelp={now?.nearbyHelp ?? []} />

            <VehicleDetailsCard now={now} />

            {setSegmentByTrip && toggleHabitualHalts ? (
              <VehicleLayerToggles
                selectedVehicle={selectedVehicle}
                isTrailVisible={isTrailVisible}
                onToggleTrail={onToggleTrail}
                trailLoading={trailLoading}
                tripColourNote={tripColourNote}
                segmentByTrip={segmentByTrip}
                setSegmentByTrip={setSegmentByTrip}
                isHabitualHaltsVisible={isHabitualHaltsVisible}
                habitualHaltsLoading={habitualHaltsLoading}
                toggleHabitualHalts={toggleHabitualHalts}
                habitualHalts={habitualHalts}
              />
            ) : null}

            <div className="sections">
              {knownLine ? (
                <KnownDestinationSection knownEtas={knownEtas} registrationNumber={reg} />
              ) : null}
              {showIntent && !knownLine ? (
                <DestinationIntentSection registrationNumber={reg} />
              ) : null}
              <WeatherSection
                weather={weather}
                loading={weatherLoading}
                contextLabel={weatherContext}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
