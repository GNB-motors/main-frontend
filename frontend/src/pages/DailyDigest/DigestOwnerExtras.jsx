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

  // Nothing to draw until the one request has answered.
  if (!data) return null;

  return (
    <div className="nova-digest">
      <div className="nd-page">
        <section className="nd-cols nd-cols--half">
          <NdHealthCard healthScore={healthScore} />
          <NdDowntimeCard downtime={downtime} />
        </section>
        <NdCalendarCard vehicles={calendar?.vehicles} days={14} onOpenVehicle={openVehicle} />
        <section className="nd-cols nd-cols--half">
          <NdRefuelCard data={refuelling} onOpenVehicle={openVehicle} />
        </section>
      </div>
    </div>
  );
}
