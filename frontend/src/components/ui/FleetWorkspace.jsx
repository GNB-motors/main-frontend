import { Card } from './card';
import { Search } from 'lucide-react';
import { Skeleton } from './skeleton';
import './fleetWorkspace.css';

export function FleetMetric({ label, loading, value, unit, note, title }) {
  return (
    <Card className="fleet-metric" role="group" aria-label={label} title={title}>
      <span className="fleet-metric-label">{label}</span>
      {loading ? (
        <Skeleton className="h-8 w-24" />
      ) : (
        <span className="fleet-figure">
          {value}
          {unit && <small>{unit}</small>}
        </span>
      )}
      {note ? <span className="fleet-metric-note">{note}</span> : null}
    </Card>
  );
}

export function FleetSearch({ label, placeholder, value, onChange, fieldLabel = 'Search' }) {
  return (
    <label className="fleet-field fleet-search">
      <span>{fieldLabel}</span>
      <span className="fleet-search-box">
        <Search size={15} aria-hidden="true" />
        <input
          type="text"
          aria-label={label}
          placeholder={placeholder}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </span>
    </label>
  );
}
