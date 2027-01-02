import { formatKm, formatLitres } from '../../utils/formatters';
import DataTable from '../../components/ui/DataTable';
import { countAtRisk } from './modelComparisonLogic';

/** The Mileage hub's model table: one row per model, a click selects it for the charts. */
const ModelSummaryTable = ({
  data,
  selectedModel,
  maxAvg,
  onSelectModel,
  toolbarTarget = null,
}) => {
  const columns = [
    {
      key: 'model',
      label: 'Model',
      render: (row) => (
        <span className="mhub-cell">
          <span>{row.model || '—'}</span>
          {row.avgMileage === maxAvg ? (
            <span className="tmil-pill tmil-pill--info">Best</span>
          ) : null}
        </span>
      ),
    },
    { key: 'vehicleCount', label: 'Trucks', align: 'right' },
    { key: 'recordCount', label: 'Cycles', align: 'right' },
    {
      key: 'avgMileage',
      label: 'Avg mileage',
      align: 'right',
      render: (row) => (row.avgMileage == null ? '—' : `${row.avgMileage} km/L`),
    },
    { key: 'minMileage', label: 'Min', align: 'right', render: (row) => row.minMileage ?? '—' },
    { key: 'maxMileage', label: 'Max', align: 'right', render: (row) => row.maxMileage ?? '—' },
    {
      key: 'totalDistanceKm',
      label: 'Distance',
      align: 'right',
      render: (row) => formatKm(row.totalDistanceKm),
    },
    {
      key: 'totalFuelL',
      label: 'Diesel',
      align: 'right',
      render: (row) => formatLitres(row.totalFuelL),
    },
    {
      key: 'atRisk',
      label: 'At risk',
      align: 'right',
      render: (row) => {
        const count = countAtRisk(row.vehicles, row.avgMileage);
        return count > 0 ? (
          <span className="tmil-pill tmil-pill--warn">{count}</span>
        ) : (
          <span className="mhub-dim">None</span>
        );
      },
    },
  ];
  return (
    <DataTable
      columns={columns}
      rows={data}
      rowKey={(row) => row.key || row.model}
      rowClassName={(row) => (row.model === selectedModel ? 'dt-row--selected' : '')}
      onRowClick={(row) => onSelectModel(row.model)}
      toolbarTarget={toolbarTarget}
      showing={data.length}
      total={data.length}
      emptyTitle="No models match these filters"
    />
  );
};

export default ModelSummaryTable;
