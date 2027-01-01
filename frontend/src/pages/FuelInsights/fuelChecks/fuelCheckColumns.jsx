import { Link } from 'react-router-dom';
import { trackLink, tripLink } from '@/utils/redesign/links';
import { checkView } from './fuelChecksModel';

const stop = (event) => event.stopPropagation();

/** One line per drop: which truck, when, where, how much, and what it was. */
export function fuelCheckColumns({ onOpen }) {
  return [
    {
      key: 'truck',
      label: 'Truck',
      render: (row) => (
        <button
          type="button"
          className="fck-truck"
          aria-label={`Open the fuel check of ${row.registrationNumber}, ${checkView(row).when}`}
          onClick={(event) => {
            event.stopPropagation();
            onOpen(row);
          }}
        >
          {row.registrationNumber}
        </button>
      ),
    },
    {
      key: 'when',
      label: 'When',
      render: (row) => <span className="fck-when">{checkView(row).when}</span>,
    },
    {
      key: 'where',
      label: 'Where',
      render: (row) => {
        const { where } = checkView(row);
        return (
          <span className="fck-where" title={where}>
            {where}
          </span>
        );
      },
    },
    { key: 'levels', label: 'Before → after', render: (row) => checkView(row).levels },
    { key: 'litres', label: 'Litres', align: 'right', render: (row) => checkView(row).litres },
    { key: 'inr', label: 'Value', align: 'right', render: (row) => checkView(row).inr },
    {
      key: 'result',
      label: 'Result',
      render: (row) => {
        const view = checkView(row);
        return (
          <span className="fck-pill" data-tone={view.tone} title={view.text}>
            {view.label}
          </span>
        );
      },
    },
    {
      key: 'actions',
      label: '',
      render: (row) =>
        row.source === 'DAY' ? null : (
          <span className="fck-links">
            <Link
              to={trackLink({ reg: row.registrationNumber, at: row.at })}
              onClick={stop}
              aria-label={`Replay ${row.registrationNumber} at this time`}
            >
              Replay
            </Link>
            {row.trip?.id ? (
              <Link
                to={tripLink(row.trip.id)}
                onClick={stop}
                aria-label={`Open the trip of ${row.registrationNumber}`}
              >
                Trip
              </Link>
            ) : null}
          </span>
        ),
    },
  ];
}
