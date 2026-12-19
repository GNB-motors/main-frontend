import { Route } from 'lucide-react';
import ExportButton from '../../components/ui/ExportButton';
import { formatKm, formatLitres } from '../../utils/formatters';
import DataTable from '../../components/ui/DataTable';
import {
  BAR_COLORS,
  MODEL_SUMMARY_EXPORT_COLUMNS,
  countAtRisk,
  modelSummaryExportRows,
} from './modelComparisonLogic';

/** Shared table in the hub; standalone reports retain their original chart selection layout. */
const ModelSummaryTable = ({
  data,
  selectedModel,
  maxAvg,
  onSelectModel,
  showExport = true,
  embedded = false,
  toolbarTarget = null,
}) => {
  if (embedded) {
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
  }
  return (
    <div className="mc-card">
      <div className="mc-card-header">
        <div className="mc-card-icon" style={{ background: 'rgba(99,102,241,0.10)' }}>
          <Route size={16} color="#6366F1" />
        </div>
        <h3 className="mc-card-title">Model summary</h3>
        {showExport ? (
          <div style={{ marginLeft: 'auto' }}>
            <ExportButton
              rows={modelSummaryExportRows(data)}
              columns={MODEL_SUMMARY_EXPORT_COLUMNS}
              filename="model-comparison"
              meta={{
                filters: [{ label: 'Models compared', value: data.length }],
                generatedAt: new Date(),
              }}
            />
          </div>
        ) : null}
      </div>
      <div className="mc-table-wrapper">
        <table className="mc-table">
          <thead>
            <tr>
              <th>Model</th>
              <th className="mc-th-right">Vehicles</th>
              <th className="mc-th-right">Records</th>
              <th className="mc-th-right">Avg mileage</th>
              <th className="mc-th-right">Min</th>
              <th className="mc-th-right">Max</th>
              <th className="mc-th-right">Total distance</th>
              <th className="mc-th-right">Total fuel</th>
              <th className="mc-th-right">At risk</th>
            </tr>
          </thead>
          <tbody>
            {data.map((row, index) => {
              const atRisk = countAtRisk(row.vehicles, row.avgMileage);
              const isSelected = row.model === selectedModel;
              return (
                <tr
                  key={row.model}
                  className={`mc-table-row${isSelected ? ' mc-row-selected' : ''}`}
                  tabIndex={0}
                  aria-selected={isSelected}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onSelectModel(row.model);
                    }
                  }}
                  onClick={() => onSelectModel(row.model)}
                >
                  <td className="mc-td-model">
                    <div className="mc-model-cell">
                      <span
                        className="mc-model-dot"
                        style={{ background: BAR_COLORS[index % BAR_COLORS.length] }}
                      />
                      <span>{row.model}</span>
                      {row.avgMileage === maxAvg && <span className="mc-best-badge">Best</span>}
                    </div>
                  </td>
                  <td className="mc-td-right">{row.vehicleCount}</td>
                  <td className="mc-td-right">{row.recordCount}</td>
                  <td className="mc-td-right mc-td-primary">{row.avgMileage} km/L</td>
                  <td className="mc-td-right">{row.minMileage ?? '—'}</td>
                  <td className="mc-td-right">{row.maxMileage ?? '—'}</td>
                  <td className="mc-td-right">{formatKm(row.totalDistanceKm)}</td>
                  <td className="mc-td-right">{formatLitres(row.totalFuelL)}</td>
                  <td className="mc-td-right">
                    {atRisk > 0 ? (
                      <span className="mc-at-risk-badge">{atRisk}</span>
                    ) : (
                      <span className="mc-ok-badge">✓</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ModelSummaryTable;
