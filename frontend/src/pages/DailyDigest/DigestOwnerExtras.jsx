/**
 * The owner-value extras the redesign's daily digest had no place for:
 * fleet health, the trucks at risk of going down, the fleet calendar and
 * today's refuelling.
 *
 * The release digest reads the eight owner-value sections in one request
 * (OwnerValueService.getDigest) and draws them in its own layout. The new
 * digest read none of them, so the owner saw a page without the fleet's
 * health and without the trucks that are about to go down. This reads the
 * same single request and draws the four parts that have no place in the new
 * layout.
 *
 * A number that could not be measured reads as an em dash, never as a zero.
 */
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import useApi from '../../hooks/useApi';
import OwnerValueService from '../../services/OwnerValueService';
import { startOfDaysAgoIST } from './dailyDigestLogic';
import NdCalendarCard from './sections/NdCalendarCard.jsx';
import NdRefuelCard from './sections/NdRefuelCard.jsx';
import NdHealthCard from './sections/NdHealthCard.jsx';
import NdDowntimeCard from './sections/NdDowntimeCard.jsx';
import '../../styles/nova/novaDesignSystem.css';
import './digestOwnerExtras.css';
import { Skeleton } from '../../components/ui/skeleton';
import EmptyState from '../../components/cluster/EmptyState';
import OpsError from '../TripOps/shared/OpsError';

/**
 * The extras of the daily digest.
 *
 * `refreshTick` changes when the owner presses Refresh on the page: the read
 * goes out again with the rest of the digest.
 */
export default function DigestOwnerExtras({ refreshTick = 0 }) {
  const navigate = useNavigate();
  // The same window the release digest reads: the last two days (most trips
  // span about two), with the health score over its own last seven days.
  const from = useMemo(() => startOfDaysAgoIST(1), []);
  const digest$ = useApi(
    (signal) => OwnerValueService.getDigest({ from, efficiencyDays: 7, calendarDays: 14 }, signal),
    [from, refreshTick],
  );

  const data = digest$.data;
  const healthScore = data?.healthScore ?? null;
  const downtime = data?.downtimeRisk ?? null;
  const calendar = data?.fleetCalendar ?? null;
  const refuelling = data?.refuellingToday ?? null;
  const efficiency = data?.fuelEfficiency ?? null;

  // The calendar knows a truck by its id, the refuel log by its plate: both
  // open the same truck.
  const plateOf = useMemo(() => {
    const map = new Map();
    (calendar?.vehicles || []).forEach((vehicle) => {
      if (vehicle?.vehicleId) map.set(String(vehicle.vehicleId), vehicle.registrationNumber);
      if (vehicle?.registrationNumber)
        map.set(String(vehicle.registrationNumber), vehicle.registrationNumber);
    });
    return map;
  }, [calendar]);

  const openVehicle = (idOrPlate) => {
    const plate = plateOf.get(String(idOrPlate));
    if (plate) navigate(`/vehicles/${encodeURIComponent(plate)}`);
  };
  // The mileage list carries real plates (not calendar ids), so it opens the
  // truck directly rather than through the calendar lookup.
  const openPlate = (plate) => {
    if (plate) navigate(`/vehicles/${encodeURIComponent(plate)}`);
  };

  if (!data && digest$.loading)
    return (
      <div
        className="nova-digest digest-owner-extras"
        role="status"
        aria-label="Loading fleet health and plans"
        aria-busy="true"
      >
        <div className="nd-load">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="mt-3 h-20 w-full" />
        </div>
      </div>
    );
  if (!data && digest$.error)
    return (
      <OpsError
        title="Fleet health and plans could not load"
        error={digest$.error}
        onRetry={digest$.refetch}
      />
    );
  if (!data) return null;

  return (
    <div className="nova-digest digest-owner-extras">
      <div className="nd-page">
        {digest$.error ? (
          <OpsError
            title="Fleet health and plans could not refresh"
            error={digest$.error}
            onRetry={digest$.refetch}
          />
        ) : null}
        <section className="nd-cols nd-cols--half">
          <NdHealthCard
            healthScore={healthScore}
            efficiency={efficiency}
            onOpenVehicle={openPlate}
          />
          <NdDowntimeCard downtime={downtime} />
        </section>
        {calendar ? (
          <NdCalendarCard vehicles={calendar.vehicles} days={14} onOpenVehicle={openVehicle} />
        ) : (
          <section className="nd-card">
            <EmptyState
              title="Fleet calendar is not available"
              hint="No planning readings have been returned yet."
            />
          </section>
        )}
        <NdRefuelCard data={refuelling} onOpenVehicle={openVehicle} />
      </div>
    </div>
  );
}
