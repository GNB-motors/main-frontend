import { MapPin } from 'lucide-react';

const coordsText = (c) => `${c.lat.toFixed(3)}, ${c.lng.toFixed(3)}`;

/** A fill's pump: its name, and one button to view, name or save it. */
export default function FillPumpCell({ row, onName }) {
  const name = row.location;

  return (
    <span className="mhub-pump-cell">
      <span
        className={name ? 'mhub-pump-name' : 'mhub-pump-unnamed'}
        title={row.coords ? `Coordinates: ${coordsText(row.coords)}` : undefined}
      >
        {name || 'Unknown pump'}
        {row.pumpNameSource === 'BILL' && (
          <span className="mhub-sub">
            From bill · {row.place ? 'saved pump unnamed' : 'place not saved'}
          </span>
        )}
      </span>
      {onName && (
        <button
          type="button"
          className={`mhub-pump-action${name ? ' mhub-pump-action--edit' : ''}`}
          onClick={() => onName(row)}
        >
          {row.place?.name && <MapPin size={13} aria-hidden="true" />}
          {row.place?.name ? 'View pump' : row.place ? 'Name pump' : 'Save pump'}
        </button>
      )}
    </span>
  );
}
