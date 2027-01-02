import ViewToggle from '@/components/operationalCharts/ViewToggle';
import ManufacturerFilter from '../../components/filters/ManufacturerFilter';
import useManufacturerFilter from '../../hooks/useManufacturerFilter';
import { useState, useEffect, useMemo } from 'react';
import { Search } from 'lucide-react';
import { toast } from 'react-toastify';
import { useApi } from '../../hooks/useApi';
import ToolbarPortal from '../../components/ui/ToolbarPortal';
import EmptyState from '../../components/cluster/EmptyState';
import ErrorCard from '../../components/redesign/ErrorCard';
import { Skeleton } from '../../components/ui/skeleton';
import ExportButton from '../../components/ui/ExportButton';
import ReportDataNotice from '../../components/ui/ReportDataNotice';
import { toStartOfDayIso, toEndOfDayIso } from '../Reports/reports/mileageIntervalReportUtils';
import { exportFilterMeta } from '../Reports/reports/fleetReportUtils';
import { matchesSearch } from '../Reports/reports/reportFilters';
import {
  MODEL_SUMMARY_EXPORT_COLUMNS,
  buildVehicleChartData,
  defaultVehicleSelection,
  countAtRisk,
  methodNoteOf,
  modelSummaryExportRows,
} from './modelComparisonLogic';
import ViewKpiBar from '../Mileage/components/ViewKpiBar';
import ModelAverageBarChart from './ModelAverageBarChart';
import VehiclePerformanceChart from './VehiclePerformanceChart';
import ModelSummaryTable from './ModelSummaryTable';
import { MileageTrackingService } from './MileageTrackingService';
import './MileageTracking.css';
const MIN_CYCLE_OPTIONS = [1, 2, 3, 5];
const NO_RANGE = { from: '', to: '' };

/**
 * The Mileage hub's Models view. `range` ({ from, to } calendar days) is the
 * hub's shared dates; the page follows it and has no date inputs of its own.
 *
 * The Reports page has its own Model Comparison report
 * (Reports/reports/ModelComparisonReport.jsx) on the same endpoint.
 */
const ModelComparisonPage = ({
  range: hubRange = null,
  kpiTarget = null,
  toolbarTarget = null,
}) => {
  const { manufacturer: urlManufacturer } = useManufacturerFilter();
  const manufacturer = hubRange?.manufacturer ?? urlManufacturer;
  const [viewMode, setViewMode] = useState('table');
  const [data, setData] = useState([]);
  const [meta, setMeta] = useState(null);
  const [selectedModel, setSelectedModel] = useState(null);
  const [selectedVehicles, setSelectedVehicles] = useState([]);
  const range = hubRange || NO_RANGE;
  const [minCycles, setMinCycles] = useState(1);
  const [search, setSearch] = useState('');
  const params = useMemo(() => {
    // minCycles=1 is the API default; leaving it out keeps the request valid
    // against a backend that predates the parameter.
    const p =
      minCycles > 1
        ? {
            minCycles,
          }
        : {};
    // The hub's range is local calendar days.
    const from = toStartOfDayIso(range.from);
    const to = toEndOfDayIso(range.to);
    if (manufacturer) p.manufacturer = manufacturer;
    if (from) p.from = from;
    if (to) p.to = to;
    return p;
  }, [range, minCycles, manufacturer]);
  const {
    data: comparisonResponse,
    loading: isLoading,
    error: comparisonError,
    refetch: refetchComparison,
  } = useApi(
    (signal) =>
      MileageTrackingService.getModelComparison(params, {
        signal,
      }),
    [JSON.stringify(params)],
    {
      scopeKey: JSON.stringify(params),
    },
  );
  useEffect(() => {
    if (!comparisonResponse) {
      setData([]);
      setMeta(null);
    }
    if (comparisonResponse) {
      const fetched = comparisonResponse.data || [];
      setData(fetched);
      setMeta(comparisonResponse.meta || null);
      setSelectedModel((current) =>
        fetched.some((d) => d.model === current) ? current : (fetched[0]?.model ?? null),
      );
    }
  }, [comparisonResponse]);
  useEffect(() => {
    if (comparisonError) toast.error('Failed to load model comparison data');
  }, [comparisonError]);
  const query = search.trim();
  // `data` itself when nothing is searched, so the charts keep a stable array.
  const models = useMemo(
    () => (query ? data.filter((d) => matchesSearch(query, [d.model])) : data),
    [data, query],
  );
  const activeModel = models.some((d) => d.model === selectedModel)
    ? selectedModel
    : (models[0]?.model ?? null);
  const selectedModelData = models.find((d) => d.model === activeModel) ?? null;
  const allVehicleChartData = buildVehicleChartData(selectedModelData);
  const atRiskCount = countAtRisk(allVehicleChartData, selectedModelData?.avgMileage);
  useEffect(() => {
    if (!selectedModelData || allVehicleChartData.length === 0) {
      setSelectedVehicles([]);
      return;
    }
    setSelectedVehicles(defaultVehicleSelection(allVehicleChartData));
    // we only want to re-calculate defaults when the model changes (data doesn't mutate dynamically here)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedModelData]);
  const vehicleChartData = allVehicleChartData.filter((v) =>
    selectedVehicles.includes(v.vehicleNumber),
  );
  const vehicleOptions = allVehicleChartData.map((v) => v.vehicleNumber);
  const handleVehicleToggle = (vehicleNumber) => {
    if (selectedVehicles.includes(vehicleNumber)) {
      setSelectedVehicles(selectedVehicles.filter((v) => v !== vehicleNumber));
      return;
    }
    if (selectedVehicles.length >= 10) {
      toast.error('Maximum 10 vehicles can be selected');
      return;
    }
    setSelectedVehicles([...selectedVehicles, vehicleNumber]);
  };
  const totalRecords = models.reduce((s, d) => s + d.recordCount, 0);
  const totalVehicles = models.reduce((s, d) => s + d.vehicleCount, 0);
  const bestModel = models[0] ?? null;
  const maxAvg = models.length ? Math.max(...models.map((d) => d.avgMileage)) : 0;
  const methodNote = methodNoteOf(meta);
  const body =
    viewMode === 'chart' ? (
      <>
        <ModelAverageBarChart
          data={models}
          selectedModel={activeModel}
          onSelectModel={setSelectedModel}
        />

        <VehiclePerformanceChart
          selectedModel={activeModel}
          selectedModelData={selectedModelData}
          allVehicleChartData={allVehicleChartData}
          vehicleChartData={vehicleChartData}
          vehicleOptions={vehicleOptions}
          selectedVehicles={selectedVehicles}
          atRiskCount={atRiskCount}
          onToggleVehicle={handleVehicleToggle}
          onRemoveVehicle={(vehicleNumber) =>
            setSelectedVehicles(selectedVehicles.filter((v) => v !== vehicleNumber))
          }
        />
      </>
    ) : (
      <ModelSummaryTable
        toolbarTarget={toolbarTarget}
        data={models}
        selectedModel={activeModel}
        maxAvg={maxAvg}
        onSelectModel={setSelectedModel}
      />
    );
  const dataNotice = meta ? (
    <ReportDataNotice
      dataAsOf={meta.dataAsOf}
      label="Latest completed cycle"
      emptyText="No completed full-tank cycles yet."
      staleHint="A cycle completes only when the next full-tank bill is logged."
    />
  ) : null;
  const methodNoteText = methodNote ? (
    <p
      className="mc-empty-sub"
      style={{
        margin: 0,
      }}
    >
      {methodNote}
    </p>
  ) : null;
  return (
    <div className="mhub mhub-model-view">
      <ToolbarPortal target={toolbarTarget} className="mhub-toolbar">
        <label className="mhub-field mhub-search-field">
          <span>Search records</span>
          <span className="mhub-search">
            <Search size={15} className="mhub-search-icon" aria-hidden="true" />
            <input
              type="search"
              aria-label="Search model"
              placeholder="Model name"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </span>
        </label>
        <label className="mhub-field">
          <span>Min cycles per truck</span>
          <select value={minCycles} onChange={(event) => setMinCycles(Number(event.target.value))}>
            {MIN_CYCLE_OPTIONS.map((count) => (
              <option key={count} value={count}>
                {count}
              </option>
            ))}
          </select>
        </label>
        <ExportButton
          rows={modelSummaryExportRows(models)}
          columns={MODEL_SUMMARY_EXPORT_COLUMNS}
          filename="model-comparison"
          buttonClass="pshell-btn"
          disabled={!models.length}
          meta={{
            filters: [
              ...exportFilterMeta({ manufacturer, ...range, entityLabel: query || null }),
              { label: 'Min cycles per vehicle', value: minCycles },
            ],
          }}
        />
        <ViewToggle mode={viewMode} onChange={setViewMode} />
      </ToolbarPortal>
      <ViewKpiBar
        target={kpiTarget}
        items={[
          {
            label: 'Models tracked',
            value: comparisonError ? '—' : isLoading && !data.length ? '…' : models.length,
            note: 'Models in the selected dates',
          },
          {
            label: 'Best average mileage',
            value: comparisonError
              ? '—'
              : isLoading && !data.length
                ? '…'
                : bestModel
                  ? `${bestModel.avgMileage} km/L`
                  : '—',
            note: 'From eligible completed cycles',
          },
          {
            label: 'Cycles used',
            value: comparisonError ? '—' : isLoading && !data.length ? '…' : totalRecords,
            note: 'Eligible completed cycles',
          },
          {
            label: 'Trucks covered',
            value: comparisonError ? '—' : isLoading && !data.length ? '…' : totalVehicles,
            note: 'Trucks with eligible cycles',
          },
        ]}
      />
      {isLoading && !data.length ? (
        <div className="mhub-table-skeleton" role="status" aria-label="Loading model comparison">
          <span className="sr-only">Loading…</span>
          {[0, 1, 2, 3, 4].map((row) => (
            <Skeleton key={row} className="h-10 w-full" />
          ))}
        </div>
      ) : comparisonError ? (
        <ErrorCard error={comparisonError} onRetry={refetchComparison} />
      ) : data.length === 0 ? (
        <EmptyState
          title="No completed cycles to compare"
          hint="Model comparisons appear once trucks complete full-tank cycles. Pick a wider date range."
        />
      ) : models.length === 0 ? (
        <EmptyState
          title="No model matches this search"
          hint="Try another model name or clear the search."
        />
      ) : (
        body
      )}
      {meta ? (
        <div className="mhub-view-notes">
          {dataNotice}
          {methodNoteText}
        </div>
      ) : null}
    </div>
  );
};
export default ModelComparisonPage;
