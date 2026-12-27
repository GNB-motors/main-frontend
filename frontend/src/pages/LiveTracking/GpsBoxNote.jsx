import { providerLabel } from '../Vehicle360/vehicle360Provider';

const nameOf = (box) => providerLabel(box) ?? 'other';

/**
 * One quiet line for a truck with two GPS boxes of which one stands still while
 * the truck drives: which one to have checked, and which one the panel shows.
 */
export default function GpsBoxNote({ gpsBox }) {
  const dead = gpsBox?.notUsed ?? [];
  if (!dead.length) return null;
  return (
    <p className="vehicle-reading-note">
      The {dead.map(nameOf).join(' and ')} box of this truck does not move; showing the{' '}
      {nameOf(gpsBox.used)} box
    </p>
  );
}
