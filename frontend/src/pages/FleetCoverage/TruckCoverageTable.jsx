import { useMemo, useState } from 'react';
import DataTable from '../../components/ui/DataTable';
import ExportButton from '../../components/ui/ExportButton';
import NewButton from '../../components/ui/NewButton';
import { useFleetLink } from '../../contexts/fleetLinkContext';
import { pausedLinkFor } from '../../lib/fleetLink';
import BulkUploadVehiclesResultSummary from '../Profile/bulkUploadVehiclesResultSummary.jsx';
import AddTruckDialog from './AddTruckDialog.jsx';
import TableShell from './TableShell.jsx';
import { truckAction, truckKey } from './coverageModel.js';
import {
  HIDDEN_COLUMNS,
  exportColumns,
  exportRows,
  truckActionCell,
  truckColumns,
} from './truckColumns.jsx';
import useAddTrucks from './useAddTrucks.js';

/** Every truck once: which GPS accounts list it, and whether it is in the fleet. */
export default function TruckCoverageTable({
  trucks,
  shown,
  activeFilters,
  filterLabels,
  canAdd,
  onAdded,
}) {
  const { index } = useFleetLink();
  const [selectedKeys, setSelectedKeys] = useState(() => new Set());
  const [incomplete, setIncomplete] = useState(null);
  const { addOne, adding, addMany, addingMany, result, clearResult } = useAddTrucks(onAdded);
  const [now] = useState(() => Date.now());

  const columns = truckColumns({
    trucks,
    now,
    action: (truck) =>
      truckActionCell({
        truck,
        deadLink: pausedLinkFor(index, truck.registrationNumber, truck.lastSignalAt),
        canAdd,
        adding,
        onAdd: addOne,
        onDetails: setIncomplete,
      }),
  });
  // Only a truck that needs no question can be added together with others.
  const selected = shown.filter(
    (truck, i) => truckAction(truck) === 'add' && selectedKeys.has(truckKey(truck, i)),
  );
  const fileColumns = useMemo(() => exportColumns(trucks), [trucks]);
  const fileRows = useMemo(() => exportRows(shown), [shown]);

  const addSelected = async () => {
    if (await addMany(selected)) setSelectedKeys(new Set());
  };

  return (
    <TableShell
      title="Your trucks and their GPS accounts"
      caption="A truck that is not in your fleet yet is missing from mileage, trips and alerts until you add it."
      actions={
        <div className="flex items-center gap-2">
          {canAdd && selected.length > 0 ? (
            <NewButton
              variant="primary"
              size="sm"
              text={`Add ${selected.length} to fleet`}
              loading={addingMany}
              onClick={addSelected}
            />
          ) : null}
          <ExportButton
            rows={fileRows}
            columns={fileColumns}
            filename="fleet-coverage"
            meta={{
              filters: [{ label: 'Filter', value: filterLabels || 'All trucks' }],
              generatedAt: new Date(),
            }}
          />
        </div>
      }
    >
      <DataTable
        columns={columns}
        rows={shown}
        rowKey={truckKey}
        showing={shown.length}
        total={trucks.length}
        activeFilters={activeFilters}
        emptyTitle="No trucks match"
        emptyHint="Clear the search or a filter to see more trucks."
        defaultHidden={HIDDEN_COLUMNS}
        columnPrefsKey="fleet-coverage"
        selectable={canAdd && trucks.some((truck) => truckAction(truck) === 'add')}
        selectedKeys={selectedKeys}
        onSelectionChange={setSelectedKeys}
        isRowSelectable={(truck) => truckAction(truck) === 'add'}
      />
      {result ? (
        <div className="px-4 pb-4">
          <BulkUploadVehiclesResultSummary result={result} />
          <button type="button" className="text-dim mt-2 text-xs underline" onClick={clearResult}>
            Dismiss
          </button>
        </div>
      ) : null}
      {incomplete ? (
        <AddTruckDialog truck={incomplete} onClose={() => setIncomplete(null)} onAdded={onAdded} />
      ) : null}
    </TableShell>
  );
}
