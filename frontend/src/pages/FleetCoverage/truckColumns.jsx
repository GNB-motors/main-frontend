import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import NewButton from '../../components/ui/NewButton';
import { humanise } from '../../lib/vocabulary';
import { RECONNECT_PATH } from '../../utils/redesign/links';
import { COVERAGE_PROVIDERS, truckAction } from './coverageModel.js';
import { displayValue } from './fleetCoverageActions.js';
import { DASH, formatLastFix } from './notSendingLogic.js';

const yesNo = (value) => (value ? 'Yes' : 'No');

/** A truck without a plate is known by its VIN, which has its own column. */
const plateCell = (truck) => {
  if (!truck.registrationNumber) return <span className="text-dim">No registration</span>;
  const plate = <span className="reg-plate">{truck.registrationNumber}</span>;
  if (!truck.inFleet) return plate;
  return <Link to={`/vehicles/${encodeURIComponent(truck.registrationNumber)}`}>{plate}</Link>;
};

const tickCell = (on) =>
  on ? (
    <Check size={16} role="img" aria-label="Yes" style={{ color: 'var(--ok)' }} />
  ) : (
    <span className="text-dim" role="img" aria-label="No">
      {DASH}
    </span>
  );

const providersOn = (trucks) =>
  COVERAGE_PROVIDERS.filter(({ key }) => trucks.some((truck) => truck.providers?.[key]));

/** Columns for the screen; a provider that lists none of the trucks has no column. */
export function truckColumns({ trucks, now, action = null }) {
  return [
    { key: 'registrationNumber', label: 'Vehicle', render: plateCell },
    {
      key: 'vin',
      label: 'VIN',
      render: (truck) => <span className="font-mono text-xs">{truck.vin || DASH}</span>,
    },
    ...providersOn(trucks).map(({ key, label }) => ({
      key,
      label,
      render: (truck) => tickCell(truck.providers?.[key]),
    })),
    { key: 'inFleet', label: 'In your fleet', render: (truck) => yesNo(truck.inFleet) },
    {
      key: 'lastSignalAt',
      label: 'Last signal',
      render: (truck) => formatLastFix(truck.lastSignalAt, now),
    },
    { key: 'model', label: 'Model', render: (truck) => displayValue(truck.model) },
    { key: 'manufacturer', label: 'Make', render: (truck) => displayValue(truck.manufacturer) },
    { key: 'status', label: 'Status', render: (truck) => humanise(truck.status) || DASH },
    ...(action ? [{ key: 'actions', label: '', render: action }] : []),
  ];
}

/** Columns the page starts without; the column menu brings them back. */
export const HIDDEN_COLUMNS = ['model', 'manufacturer', 'status'];

/** The file carries plain values, one column per provider. */
export const exportColumns = (trucks) => [
  { key: 'registrationNumber', label: 'Vehicle' },
  { key: 'vin', label: 'VIN' },
  ...providersOn(trucks).map(({ key, label }) => ({ key, label })),
  { key: 'inFleet', label: 'In your fleet' },
  { key: 'lastSignalAt', label: 'Last signal', type: 'date' },
  { key: 'model', label: 'Model' },
  { key: 'manufacturer', label: 'Make' },
  { key: 'status', label: 'Status' },
];

export const exportRows = (trucks) =>
  trucks.map((truck) => ({
    ...truck,
    ...Object.fromEntries(
      COVERAGE_PROVIDERS.map(({ key }) => [key, yesNo(truck.providers?.[key])]),
    ),
    inFleet: yesNo(truck.inFleet),
    status: humanise(truck.status) || null,
  }));

/** The one button of a row: add it, complete it, or bring its login back. */
export function truckActionCell({ truck, deadLink, canAdd, adding, onAdd, onDetails }) {
  const action = truckAction(truck, deadLink);
  if (action === 'reconnect') {
    return (
      <Link to={RECONNECT_PATH} className="text-xs font-semibold">
        Reconnect
      </Link>
    );
  }
  if (!action || !canAdd) return null;
  if (action === 'details') {
    return (
      <NewButton
        variant="tertiary"
        size="xs"
        text={truck.registrationNumber ? 'Add to fleet' : 'Enter plate'}
        onClick={() => onDetails(truck)}
      />
    );
  }
  return (
    <NewButton
      variant="tertiary"
      size="xs"
      text="Add to fleet"
      loading={adding === truck}
      onClick={() => onAdd(truck)}
    />
  );
}
