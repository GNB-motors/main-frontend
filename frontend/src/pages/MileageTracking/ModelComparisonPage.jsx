import ViewToggle from '@/components/operationalCharts/ViewToggle';
import ManufacturerFilter from '../../components/filters/ManufacturerFilter';
import useManufacturerFilter from '../../hooks/useManufacturerFilter';
import { useState, useEffect, useMemo } from 'react';
import { Car, FileText, Gauge, Fuel, Search } from 'lucide-react';
import { toast } from 'react-toastify';
import { useApi } from '../../hooks/useApi';
import ToolbarPortal from '../../components/ui/ToolbarPortal';
import EmptyState from '../../components/cluster/EmptyState';
import ErrorCard from '../../components/redesign/ErrorCard';
import { Skeleton } from '../../components/ui/skeleton';
import ExportButton from '../../components/ui/ExportButton';
import ReportDataNotice from '../../components/ui/ReportDataNotice';
import { toStartOfDayIso, toEndOfDayIso } from '../Reports/reports/mileageIntervalReportUtils';
import ReportFrame, {
  ReportClear,
  ReportDateRange,
  ReportFooter,
  ReportSearch,
  ReportSelect,
} from '../Reports/reports/ReportFrame';
import { exportFilterMeta } from '../Reports/reports/fleetReportUtils';
import { istDayEnd, istDayStart, matchesSearch } from '../Reports/reports/reportFilters';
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
const MIN_CYCLE_SELECT_OPTIONS = MIN_CYCLE_OPTIONS.map((n) => ({
  value: String(n),
  label: String(n),
}));

/**
 * `range` ({ from, to } calendar days): the /mileage hub's shared dates. When
 * given, the page follows it and hides its own date inputs.
 *
 * Not embedded, it is the Reports page's Model Comparison report and uses the
 * shared ReportFrame layout.
 */
const ModelComparisonPage = ({
  embedded = false,
  range: hubRange = null,
  kpiTarget = null,
  toolbarTarget = null,
}) => {
  const { manufacturer: urlManufacturer, setManufacturer } = useManufacturerFilter();
  const manufacturer = hubRange?.manufacturer ?? urlManufacturer;
  const [viewMode, setViewMode] = useState('table');
  const [data, setData] = useState([]);
  const [meta, setMeta] = useState(null);
  const [selectedModel, setSelectedModel] = useState(null);
  const [selectedVehicles, setSelectedVehicles] = useState([]);
  const [ownRange, setRange] = useState({
    from: '',
    to: '',
  });
  const range = hubRange || ownRange;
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
    // The hub's range is local calendar days; the report sends whole IST days.
    const from = embedded ? toStartOfDayIso(range.from) : istDayStart(range.from);
    const to = embedded ? toEndOfDayIso(range.to) : istDayEnd(range.to);
    if (manufacturer) p.manufacturer = manufacturer;
    if (from) p.from = from;
    if (to) p.to = to;
    return p;
  }, [range, minCycles, embedded, manufacturer]);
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
  const activeFilters = hubRange
    ? minCycles > 1
      ? 1
      : 0
    : (manufacturer ? 1 : 0) +
      (range.from ? 1 : 0) +
      (range.to ? 1 : 0) +
      (minCycles > 1 ? 1 : 0) +
      (query ? 1 : 0);
  const methodNote = methodNoteOf(meta);
  const loadingState = (
    <div className="mc-loading">
      <p>Loading model comparison data...</p>
    </div>
  );
  const emptyState = (
    <div className="mc-empty">
      <FileText size={48} color="#9ca3af" />
      <p>No completed mileage records found</p>
      <p className="mc-empty-sub">
        Model comparison data will appear once vehicles complete mileage intervals.
      </p>
    </div>
  );
  const renderCharts = ({ showExport, showControls = true }) => (
    <>
      {showControls && <ViewToggle mode={viewMode} onChange={setViewMode} />}
      {viewMode === 'chart' ? (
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
          embedded={embedded}
          toolbarTarget={toolbarTarget}
          data={models}
          selectedModel={activeModel}
          maxAvg={maxAvg}
          onSelectModel={setSelectedModel}
          showExport={showExport}
        />
      )}
    </>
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
  if (!embedded) {
    const kpis = models.length
      ? [
          {
            label: 'Models tracked',
            value: models.length,
            icon: Car,
          },
          {
            label: 'Best avg mileage',
            value: bestModel ? `${bestModel.avgMileage} km/L` : '—',
            icon: Gauge,
            tone: 'green',
          },
          {
            label: 'Cycles used',
            value: totalRecords,
            icon: FileText,
            tone: 'violet',
          },
          {
            label: 'Total vehicles',
            value: totalVehicles,
            icon: Fuel,
            tone: 'orange',
          },
        ]
      : null;
    return (
      <ReportFrame
        title="Model Comparison"
        subtitle="Average mileage performance by vehicle model"
        filters={
          <>
            <ReportDateRange from={ownRange.from} to={ownRange.to} onChange={setRange} />
            <ManufacturerFilter value={manufacturer} onChange={setManufacturer} />
            <ReportSearch value={search} onChange={setSearch} placeholder="Search model" />
            <ReportSelect
              label="Min cycles"
              value={String(minCycles)}
              onChange={(v) => setMinCycles(Number(v))}
              options={MIN_CYCLE_SELECT_OPTIONS}
            />
            <ReportClear
              active={activeFilters > 0}
              onClear={() => {
                setRange({
                  from: '',
                  to: '',
                });
                setSearch('');
                setManufacturer('');
                setMinCycles(1);
              }}
            />
          </>
        }
        actions={
          <ExportButton
            rows={modelSummaryExportRows(models)}
            columns={MODEL_SUMMARY_EXPORT_COLUMNS}
            filename="model-comparison"
            buttonClass="rpt-btn"
            meta={{
              filters: [
                ...exportFilterMeta({
                  manufacturer,
                  ...ownRange,
                  entityLabel: query ? `“${query}”` : null,
                }),
                {
                  label: 'Min cycles per vehicle',
                  value: minCycles,
                },
                {
                  label: 'Models compared',
                  value: models.length,
                },
              ],
            }}
            disabled={!models.length}
          />
        }
        notice={
          dataNotice ? (
            <>
              {dataNotice}
              {methodNoteText}
            </>
          ) : null
        }
        kpis={kpis}
        footer={
          data.length ? (
            <ReportFooter
              summary={`${query ? `${models.length} of ${data.length}` : data.length} models · ${totalVehicles.toLocaleString('en-IN')} vehicles`}
            />
          ) : null
        }
      >
        {isLoading && !data.length ? (
          loadingState
        ) : data.length === 0 ? (
          emptyState
        ) : models.length === 0 ? (
          <div className="mc-empty">
            <FileText size={48} color="#9ca3af" />
            <p>No model matches “{query}”</p>
            <p className="mc-empty-sub">Try another model name or clear the search.</p>
          </div>
        ) : (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 20,
            }}
          >
            {renderCharts({
              showExport: false,
            })}
          </div>
        )}
      </ReportFrame>
    );
  }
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
        renderCharts({ showExport: false, showControls: false })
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
