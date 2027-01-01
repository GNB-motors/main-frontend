import { formatL } from '@/utils/redesign/format';

/** The fuel of one day, line by line, so the owner can follow the sum. */
export default function FuelDayBalance({ day }) {
  const lines = [
    ['In the tank at the start', day.openL],
    ['Filled, from the bills', day.billedL],
    ['Burned by the engine', day.burnedL],
    ['In the tank at the end', day.closeL],
  ];
  return (
    <dl className="fck-day" aria-label="Fuel of the day">
      {lines.map(([label, litres]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{litres == null ? 'Not known' : formatL(litres)}</dd>
        </div>
      ))}
      <div className="is-total">
        <dt>Missing</dt>
        <dd>{day.missingL == null ? 'Not known' : formatL(day.missingL)}</dd>
      </div>
    </dl>
  );
}
