import { useState } from 'react';
import { Droplet, Fuel, Gauge, Route, Zap } from 'lucide-react';
import VehicleRefuelDialog from './VehicleRefuelDialog.jsx';
import useRefuelAdvisories from './useRefuelAdvisories.js';
import { refuelState } from './refuelState.js';
import Skel from './Skel.jsx';
import VehicleCardSkeleton from './VehicleCardSkeleton.jsx';
import AddWheelseyeVehicleDialog from './AddWheelseyeVehicleDialog.jsx';
import renderIconSvg from './renderIconSvg.jsx';
import { NOVA_STATUS } from './statusPalettes.js';
import { formatAgoText } from './minutesAgoFormat.js';
import VehicleLocation from './VehicleLocation.jsx';
import TrackLoadError from './TrackLoadError.jsx';
import AlertBadge from './AlertBadge.jsx';
import { plateKey } from './trackIdlingModel.js';
import { fuelTileValues, modelLabel } from './vehiclePanelModel.js';
import { formatFuelValue, fuelUnitTitle } from '../../utils/liveView.js';
import { sortFleet } from './fleetSortModel.js';
import { alertsForVehicle } from './trackAlertsModel';
import { trackAlertView } from './trackAlertPresentation';
import { DASH, formatKm } from '../../utils/redesign/format';
import { activityDuration, cardSpeed, isWheelsEye, todayReadings } from './vehicleCardReadings';

const SKEL_CARD_COUNT = 6;

export default function FleetListView({
  isLiveLoading,
  vehicles,
  filteredVehicles,
  counts,
  setIsRailOpen,
  triggerMapResize,
  selectedId,
  setSelectedId,
  error = null,
  onRetry = null,
  alertCounts = new Map(),
  alerts = [],
  filter = 'all',
  onVehicleAdded = null,
  showToast = null,
  canViewRefuel = true,
}) {
  // A failed load is not an empty fleet. Say so instead of showing "0 vehicles".
  const loadFailed = Boolean(error) && vehicles.length === 0;
  const [dialog, setDialog] = useState(null);
  const refuel = useRefuelAdvisories(canViewRefuel && !isLiveLoading && vehicles.length > 0);
  const advisoriesByPlate = new Map(
    (refuel.data?.advisories || []).map((row) => [plateKey(row.registrationNumber), row]),
  );

  return (
    <div className="railview railview--fleet">
      <div className="fhead">
        <div className="ftitle">
          <h2>Fleet</h2>
          <div className="fsub">
            {isLiveLoading ? (
              <Skel w={120} h={10} />
            ) : loadFailed ? (
              "Couldn't load your fleet"
            ) : vehicles.length === 0 ? (
              '0 vehicles · 0 live'
            ) : filteredVehicles.length === vehicles.length ? (
              `${vehicles.length} vehicles · ${counts.gps} live`
            ) : (
              `${filteredVehicles.length} of ${vehicles.length} vehicles`
            )}
          </div>
        </div>

        <button
          className="btn btn--sm gap-1.5"
          title="Hide list"
          aria-label="Hide list"
          onClick={() => {
            setIsRailOpen(false);
            setTimeout(triggerMapResize, 240);
          }}
        >
          {renderIconSvg('chevRight', 16)}
          <span>Hide</span>
        </button>
      </div>

      {/* Cards List. The search box lives on the map now (F1.3), so the list
          starts straight at the trucks. */}
      <div className="flist" aria-busy={isLiveLoading}>
        {isLiveLoading ? (
          Array.from({ length: SKEL_CARD_COUNT }, (_, i) => <VehicleCardSkeleton key={i} />)
        ) : loadFailed ? (
          <TrackLoadError onRetry={onRetry} />
        ) : !filteredVehicles.length ? (
          <div className="fempty">
            {vehicles.length === 0
              ? "No vehicles found in your organization's fleet."
              : 'No vehicles match this filter.'}
          </div>
        ) : (
          sortFleet(filteredVehicles, { filter, alertCounts }).map((v) => {
            const s = NOVA_STATUS[v.status] || NOVA_STATUS.offline;
            const isSel = v.id === selectedId;
            const vehicleAlerts = alertsForVehicle(alerts, v.plate);
            const fuelState = refuelState(advisoriesByPlate.get(plateKey(v.plate)), refuel);
            const speed = cardSpeed(v);
            const activity = activityDuration(v);
            const today = todayReadings(v);
            const wheelsEye = isWheelsEye(v);
            const fuel = fuelTileValues(v.readings).main;
            const fuelUnit = { litres: 'L', pct: '%' };
            const fuelReading = wheelsEye
              ? null
              : fuel
                ? { value: fuel.value, unit: fuelUnit[fuel.kind] ?? null }
                : v.fuelReading;
            const vehicleModel = [v.manufacturer, modelLabel(v.model)].filter(Boolean).join(' · ');

            return (
              <article
                key={v.id}
                className={`vcard ${isSel ? 'is-sel' : ''}`}
                style={{ '--c': s.c }}
              >
                <button
                  type="button"
                  className="vc-select"
                  aria-label={`View ${v.plate} details`}
                  onClick={() => setSelectedId(v.id)}
                />
                <div className="vc-top">
                  <div className="vc-id">
                    <div className="vc-plate">
                      {v.plate}
                      <AlertBadge
                        count={alertCounts.get(plateKey(v.plate)) || 0}
                        alerts={vehicleAlerts}
                        registrationNumber={v.plate}
                      />
                    </div>
                    {vehicleModel ? <div className="vc-make">{vehicleModel}</div> : null}
                    {vehicleAlerts.length ? (
                      <p className="vc-alert-reason">{trackAlertView(vehicleAlerts[0]).title}</p>
                    ) : null}
                  </div>
                  <span className="vc-state">
                    <i />
                    {v.neverReported ? 'No GPS updates' : s.label}
                  </span>
                </div>

                {/* Current location (real position) */}
                <div className="vc-loc">
                  <VehicleLocation vehicle={v} showPlaceDetails={false} />
                </div>

                <div className="vc-meta">
                  <div className="vc-metric vc-speed">
                    <span>
                      <Gauge size={13} aria-hidden="true" />
                      Speed
                    </span>
                    <b title={speed.estimated ? 'GPS estimate' : undefined}>
                      {speed.estimated ? '≈ ' : ''}
                      {speed.text}
                      {speed.estimated ? <span className="sr-only"> GPS estimate</span> : null}
                    </b>
                  </div>
                  <div className="vc-metric">
                    <span>
                      <Route size={13} aria-hidden="true" />
                      Today
                    </span>
                    <b>
                      {today.distanceKm == null
                        ? DASH
                        : `${today.distanceEstimated ? '≈ ' : ''}${formatKm(today.distanceKm, { digits: 1 })}`}
                    </b>
                  </div>
                  <div
                    className="vc-metric vc-fuel"
                    title={
                      wheelsEye
                        ? 'WheelsEye doesn’t send fuel data'
                        : fuelUnitTitle(fuelReading) || undefined
                    }
                  >
                    <span>
                      <Droplet size={13} aria-hidden="true" />
                      Fuel
                    </span>
                    <b>{formatFuelValue(fuelReading)}</b>
                    {wheelsEye ? (
                      <span className="sr-only">WheelsEye doesn’t send fuel data</span>
                    ) : null}
                  </div>
                  {canViewRefuel ? (
                    <button
                      type="button"
                      className="vc-refuel"
                      data-refuel-state={fuelState.tone}
                      aria-label={`Refuel advice for ${v.plate}: ${fuelState.label}`}
                      title={fuelState.label}
                      aria-haspopup="dialog"
                      onClick={() => setDialog({ kind: 'refuel', plate: v.plate })}
                    >
                      <Fuel size={14} aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
                <div className="vc-activity">
                  <div className="vc-activity-info">
                    {v.ignition === 'ON' || v.ignition === 'OFF' ? (
                      <span className="vc-engine" data-engine={v.ignition}>
                        <Zap size={12} aria-hidden="true" />
                        {v.ignition === 'ON' ? 'Engine on' : 'Engine off'}
                      </span>
                    ) : null}
                    <span className="vc-last-update">
                      {activity ||
                        (v.ago != null ? `Updated ${formatAgoText(v.ago)}` : 'No update yet')}
                    </span>
                  </div>
                  {v.inVehicleList === false ? (
                    <button
                      type="button"
                      className="vc-add-btn"
                      onClick={() => setDialog({ kind: 'add', plate: v.plate })}
                    >
                      Add to Vehicles
                    </button>
                  ) : null}
                </div>
              </article>
            );
          })
        )}
      </div>

      {dialog?.kind === 'add' ? (
        <AddWheelseyeVehicleDialog
          plate={dialog.plate}
          showToast={showToast}
          onClose={() => setDialog(null)}
          onAdded={onVehicleAdded}
        />
      ) : null}
      {dialog?.kind === 'refuel' ? (
        <VehicleRefuelDialog
          plate={dialog.plate}
          advisory={advisoriesByPlate.get(plateKey(dialog.plate))}
          loading={refuel.loading}
          error={refuel.error}
          errorInfo={refuel.errorInfo}
          onRetry={refuel.refetch}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </div>
  );
}
