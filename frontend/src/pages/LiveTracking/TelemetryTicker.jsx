import { useEffect, useState } from 'react';
import { formatAgoText } from './minutesAgoFormat.js';
import { fuelSlot, speedSlot } from './vehicleCardSlots.js';

/**
 * Live telemetry strip: the selected vehicle, or a rotation through the live
 * ones every 3.2 s. Owns the rotation so the tick re-renders only this strip.
 */
export default function TelemetryTicker({
  selectedVehicle,
  vehicles,
  rotating,
  highlighted,
  icon,
}) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (!rotating) return undefined;
    const timer = setInterval(() => setIndex((prev) => prev + 1), 3200);
    return () => clearInterval(timer);
  }, [rotating]);

  const live = selectedVehicle ? null : vehicles.filter((v) => v.live);
  const vehicle = selectedVehicle || (live.length ? live[index % live.length] : null);
  if (!vehicle) return null;
  const speed = speedSlot(vehicle);
  const fuel = fuelSlot(vehicle);

  return (
    <div className={`telemetry ${highlighted ? 'on' : ''}`}>
      <span style={{ color: 'var(--nova-fern-500)', display: 'flex' }}>{icon}</span>
      <span className="tplate">{vehicle.plate}</span>
      <span className="tsep" />
      <span className="tval">
        <b title={speed.title || undefined}>
          {speed.estimated ? '≈ ' : ''}
          {speed.empty ? 'No speed' : speed.text}
        </b>
      </span>
      <span className="tsep" />
      <span className="tval tfuel">
        {fuel.kind === 'engine' ? 'Engine on' : 'Fuel'}{' '}
        <b title={fuel.title || `Fuel ${fuel.text}`}>{fuel.text}</b>
      </span>
      {vehicle.ignition && vehicle.ignition !== '—' ? (
        <>
          <span className="tsep opt0" />
          <span className="tval opt0">
            Ign <b>{vehicle.ignition}</b>
          </span>
        </>
      ) : null}
      <span className="tsep opt1" />
      <span className="tval opt1">
        GPS <b>{vehicle.gps}</b>
      </span>
      <span className="tsep opt2" />
      <span className="tval opt2">
        {vehicle.ago != null ? formatAgoText(vehicle.ago) : 'No update yet'}
      </span>
    </div>
  );
}
