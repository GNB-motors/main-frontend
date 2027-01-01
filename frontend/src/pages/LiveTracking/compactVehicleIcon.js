import { createVehicleMarkerIcon } from './vehicleMarkerIcon.js';

/** Live fleet adapter for the truck marker used in Trip Details. */
export function compactVehicleIcon(
  vehicle,
  selected = false,
  showLabel = false,
  zoom = 12,
  cameraHeading = 0,
) {
  const raw = vehicle.courseDegrees ?? vehicle.heading ?? null;
  const course = raw === null ? NaN : Number(raw);
  return createVehicleMarkerIcon({
    status: vehicle.status || 'offline',
    // null = the box sent no direction; the marker then shows none.
    courseDegrees: Number.isFinite(course) ? (((course - cameraHeading) % 360) + 360) % 360 : null,
    plate: String(vehicle.plate || vehicle.registrationNumber || '').replace(/[<>&"']/g, ''),
    isSelected: selected,
    showLabel,
    forceLabel: showLabel,
    zoom,
  });
}
