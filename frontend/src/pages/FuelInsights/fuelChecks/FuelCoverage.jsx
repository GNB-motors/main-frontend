import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { coverageText, uncheckedGroups } from './fuelChecksModel';

/** Which trucks the figures are about, and why the others are not in them. */
export default function FuelCoverage({ coverage }) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const text = coverageText(coverage);
  if (!text) return null;
  const groups = uncheckedGroups(coverage);

  return (
    <div className="fck-coverage">
      <p>
        {text}
        {groups.length ? (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={listId}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? 'Hide trucks' : 'See trucks'}
          </button>
        ) : null}
      </p>
      {open ? (
        <dl id={listId}>
          {groups.map((group) => (
            <div key={group.key}>
              <dt>{group.title}</dt>
              <dd>
                {group.trucks.map((truck) => (
                  <span key={truck.registrationNumber}>
                    <Link to={`/vehicles/${encodeURIComponent(truck.registrationNumber)}?tab=fuel`}>
                      {truck.registrationNumber}
                    </Link>
                    {truck.last ? ` ${truck.last}` : ''}
                  </span>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  );
}
