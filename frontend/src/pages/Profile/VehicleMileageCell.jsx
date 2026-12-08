import { Link } from 'react-router-dom';

/**
 * The Vehicles-list km/L cell. A missing figure is a dash WITH its reason; an
 * engine-data figure is marked as an estimate so it never passes for a
 * fill-cycle measurement.
 */
export default function VehicleMileageCell({ vehicle }) {
  const val = vehicle.averageMileage != null ? Number(vehicle.averageMileage) : null;
  if (val == null || !Number.isFinite(val) || val <= 0) {
    return (
      <span
        title={vehicle.mileageUnavailableReason || 'No full-tank rounds yet.'}
        style={{ color: 'var(--fg-secondary)', fontSize: 12 }}
      >
        —
      </span>
    );
  }
  const expected = Number(vehicle.mileageExpected);
  const comparable = Number.isFinite(expected) && expected > 0;
  const isGood = comparable && val >= expected;
  const isFair = comparable && val >= expected * 0.9 && val < expected;
  const ecu = vehicle.mileageEstimated ? vehicle.mileageEcu : null;
  return (
    <Link
      to={`/mileage?tab=performance&search=${encodeURIComponent(vehicle.registration_no || '')}`}
      onClick={(e) => e.stopPropagation()}
      title={
        vehicle.mileageEstimated
          ? 'Estimated from the truck’s engine data (km driven ÷ litres burnt, idling included) — no full-tank fills logged yet. Log fills for a measured figure.'
          : 'View vehicle mileage details in Mileage Hub'
      }
      style={{ textDecoration: 'none' }}
    >
      <span
        className="vehicle-badge"
        style={{
          fontFamily: 'var(--font-sans)',
          fontWeight: 600,
          fontSize: 12,
          cursor: 'pointer',
          background: !comparable
            ? 'var(--bg-secondary)'
            : isGood
              ? '#ecfdf5'
              : isFair
                ? '#fefce8'
                : '#fef2f2',
          color: !comparable
            ? 'var(--fg-secondary)'
            : isGood
              ? '#047857'
              : isFair
                ? '#a16207'
                : '#b91c1c',
          border: `1px solid ${!comparable ? 'var(--border)' : isGood ? '#a7f3d0' : isFair ? '#fef08a' : '#fecaca'}`,
        }}
      >
        {vehicle.mileageEstimated ? '≈ ' : ''}
        {val.toFixed(2)} km/L
        <small className="block">
          {vehicle.mileageEstimated ? (
            `Engine estimate${ecu ? ` · ${ecu.km} km / ${ecu.litres} L · ${ecu.days} days` : ''}`
          ) : (
            <>
              {comparable ? `Expected ${expected.toFixed(2)}` : 'No comparable baseline'}
              {vehicle.mileageCycles != null ? ` · ${vehicle.mileageCycles} cycles` : ''}
              {vehicle.mileageDutyGroup != null ? ` · ${vehicle.mileageDutyGroup}` : ''}
            </>
          )}
        </small>
      </span>
    </Link>
  );
}
