import { useState, useEffect, useMemo } from 'react';
import { Car, FileText, Gauge, Layers, AlertTriangle } from 'lucide-react';
import { toast } from 'react-toastify';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useApi } from '../../hooks/useApi';
import PageShell from '../../components/ui/PageShell';
import FilterBar from '../../components/ui/FilterBar';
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
  countAtRisk,
  defaultVehicleSelection,
  groupByDuty,
  methodNoteOf,
  modelSummaryExportRows,
} from './modelComparisonLogic';
import { KpiCard } from './modelComparisonCells';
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
 * Model comparison.
 *
 * Not a leaderboard. There is deliberately no "best model" tile on this page,
 * because the backend will not hand out a rank across duty groups and a tile
 * that picks a winner anyway is the failure this feature was written to remove.
 * What the page does instead: group models by the duty the backend learned, put
 * the coverage behind every number next to it, and say in words why a row was
 * not ranked.
 */
const ModelComparisonPage = ({ embedded = false, range: hubRange = null }) => {
  const [data, setData] = useState([]);
  const [meta, setMeta] = useState(null);
  const [selectedKey, setSelectedKey] = useState(null);
  const [selectedVehicles, setSelectedVehicles] = useState([]);
  const [ownRange, setRange] = useState({ from: '', to: '' });
  const range = hubRange || ownRange;
  const [minCycles, setMinCycles] = useState(1);
  const [search, setSearch] = useState('');

  const params = useMemo(() => {
    // minCycles=1 is the API default; leaving it out keeps the request valid
    // against a backend that predates the parameter.
    const p = minCycles > 1 ? { minCycles } : {};
    const from = embedded ? toStartOfDayIso(range.from) : istDayStart(range.from);
    const to = embedded ? toEndOfDayIso(range.to) : istDayEnd(range.to);
    if (from) p.from = from;
    if (to) p.to = to;
    return p;
  }, [range, minCycles, embedded]);

  const {
    data: comparisonResponse,
    loading: isLoading,
    error: comparisonError,
  } = useApi(
    (signal) => MileageTrackingService.getModelComparison(params, { signal }),
    [JSON.stringify(params)],
  );

  useEffect(() => {
    if (comparisonResponse) {
      const fetched = comparisonResponse.data || [];
      setData(fetched);
      setMeta(comparisonResponse.meta || null);
      setSelectedKey((current) =>
        fetched.some((d) => d.key === current) ? current : (fetched[0]?.key ?? null),
      );
    }
  }, [comparisonResponse]);

  useEffect(() => {
    if (comparisonError) toast.error('Failed to load model comparison data');
  }, [comparisonError]);

  const query = search.trim();
  const models = useMemo(
    () => (query ? data.filter((d) => matchesSearch(query, [d.model])) : data),
    [data, query],
  );
  const activeKey = models.some((d) => d.key === selectedKey)
    ? selectedKey
    : (models[0]?.key ?? null);
  const selectedRow = models.find((d) => d.key === activeKey) ?? null;
  const allVehicleChartData = buildVehicleChartData(selectedRow);
  const atRiskCount = countAtRisk(
    selectedRow?.vehicles,
    selectedRow?.bill?.kmPerL,
    selectedRow?.tolerancePct,
  );

  useEffect(() => {
    if (!selectedRow || allVehicleChartData.length === 0) {
      setSelectedVehicles([]);
      return;
    }
    setSelectedVehicles(defaultVehicleSelection(allVehicleChartData));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRow]);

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
      toast.error('Maximum 10 trucks can be selected');
      return;
    }
    setSelectedVehicles([...selectedVehicles, vehicleNumber]);
  };

  const totalCycles = models.reduce((s, d) => s + (d.sample?.cycles ?? 0), 0);
  const totalTrucks = models.reduce((s, d) => s + (d.sample?.trucks ?? 0), 0);
  const dutyGroups = groupByDuty(models);
  const unranked = models.filter((d) => d.rank == null).length;
  const unknownModels = meta?.modelsWithoutName ?? [];
  const activeFilters = hubRange
    ? minCycles > 1
      ? 1
      : 0
    : (range.from ? 1 : 0) + (range.to ? 1 : 0) + (minCycles > 1 ? 1 : 0) + (query ? 1 : 0);

  const methodNote = methodNoteOf(meta);

  const loadingState = (
    <div className="mc-loading">
      <p>Loading model comparison data...</p>
    </div>
  );
  const emptyState = (
    <div className="mc-empty">
      <FileText size={48} color="#9ca3af" />
      <p>No completed full-tank cycles in this window</p>
      <p className="mc-empty-sub">
        Every km/L on this page is Σkm ÷ ΣL over completed full-tank cycles, so nothing can be
        compared until at least one cycle has been logged.
      </p>
    </div>
  );

  const renderCharts = ({ showExport }) => (
    <>
      <ModelAverageBarChart
        data={models}
        meta={meta}
        selectedKey={activeKey}
        onSelectModel={setSelectedKey}
      />
      <VehiclePerformanceChart
        selectedModelData={selectedRow}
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
      <ModelSummaryTable
        data={models}
        meta={meta}
        selectedKey={activeKey}
        onSelectModel={setSelectedKey}
        showExport={showExport}
      />
    </>
  );

  const unknownPanel = unknownModels.length ? (
    <div className="mc-card">
      <div className="mc-card-header">
        <div className="mc-card-icon" style={{ background: 'rgba(245,158,11,0.12)' }}>
          <AlertTriangle size={16} color="#F59E0B" />
        </div>
        <div className="mc-card-header-text">
          <h3 className="mc-card-title">
            {unknownModels.length} truck{unknownModels.length === 1 ? '' : 's'} with no model on file
          </h3>
          <span className="mc-card-sub">
            These are counted and shown, never compared — a row with no model is a typing job, not a
            model.
          </span>
        </div>
      </div>
      <div className="mc-table-wrapper">
        <table className="mc-table">
          <thead>
            <tr>
              <th>Truck</th>
              <th>Manufacturer</th>
              <th>Category</th>
              <th className="mc-th-right">Cycles logged</th>
            </tr>
          </thead>
          <tbody>
            {unknownModels.map((t) => (
              <tr key={t.vehicleId}>
                <td>{t.vehicleNumber || '—'}</td>
                <td>{t.manufacturer || '—'}</td>
                <td>{t.vehicleCategory || '—'}</td>
                <td className="mc-td-right">{t.cycles}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  ) : null;

  const dataNotice = meta ? (
    <ReportDataNotice
      dataAsOf={meta.dataAsOf}
      label="Latest completed cycle"
      emptyText="No completed full-tank cycles yet."
      staleHint="A cycle completes only when the next full-tank bill is logged."
    />
  ) : null;
  const methodNoteText = methodNote ? (
    <p className="mc-empty-sub" style={{ margin: 0 }}>
      {methodNote}
    </p>
  ) : null;

  const kpisFor = () =>
    models.length
      ? [
          {
            label: 'Model rows',
            value: models.length,
            sub: `${dutyGroups.length} duty group${dutyGroups.length === 1 ? '' : 's'}`,
            icon: Car,
            iconBg: 'rgba(59,130,246,0.10)',
            iconColor: '#3B82F6',
          },
          {
            label: 'Ranked',
            value: models.length - unranked,
            sub: unranked ? `${unranked} not ranked — thin or unpaired` : 'all rows ranked in their duty',
            icon: Gauge,
            iconBg: 'rgba(16,185,129,0.10)',
            iconColor: '#10B981',
          },
          {
            label: 'Cycles used',
            value: totalCycles,
            icon: FileText,
            iconBg: 'rgba(99,102,241,0.10)',
            iconColor: '#6366F1',
          },
          {
            label: 'Trucks measured',
            value: totalTrucks,
            icon: Layers,
            iconBg: 'rgba(245,158,11,0.10)',
            iconColor: '#F59E0B',
          },
        ]
      : null;

  if (!embedded) {
    return (
      <ReportFrame
        title="Model Comparison"
        subtitle="Models compared inside the duty your fleet actually runs, with the coverage behind every number"
        filters={
          <>
            <ReportDateRange from={ownRange.from} to={ownRange.to} onChange={setRange} />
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
                setRange({ from: '', to: '' });
                setSearch('');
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
                  ...ownRange,
                  entityLabel: query ? `“${query}”` : null,
                }),
                { label: 'Min cycles per vehicle', value: minCycles },
                { label: 'Model rows', value: models.length },
                {
                  label: 'Duty split',
                  value: meta?.duty?.cutKmPerCycle == null ? 'none needed' : `${meta.duty.cutKmPerL} km`,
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
        kpis={kpisFor()}
        footer={
          data.length ? (
            <ReportFooter
              summary={`${query ? `${models.length} of ${data.length}` : data.length} model rows · ${totalTrucks.toLocaleString('en-IN')} trucks measured · ${unranked} not ranked`}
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
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {renderCharts({ showExport: false })}
            {unknownPanel}
          </div>
        )}
      </ReportFrame>
    );
  }

  return (
    <PageShell
      embedded={embedded}
      title="Model Comparison"
      subtitle="Models compared inside the duty your fleet actually runs"
      filters={
        <FilterBar
          from={range.from}
          to={range.to}
          onRangeChange={hubRange ? null : (patch) => setRange((prev) => ({ ...prev, ...patch }))}
          activeCount={activeFilters}
          onClear={() => {
            setRange({ from: '', to: '' });
            setMinCycles(1);
          }}
          right={
            <div className="date-input-group">
              <label htmlFor="model-comparison-min-cycles">Min cycles per truck</label>
              <Select value={String(minCycles)} onValueChange={(v) => setMinCycles(Number(v))}>
                <SelectTrigger id="model-comparison-min-cycles" className="h-9 w-[90px] text-sm">
                  <SelectValue>{minCycles}</SelectValue>
                </SelectTrigger>
                <SelectContent align="start">
                  {MIN_CYCLE_OPTIONS.map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          }
        />
      }
    >
      {meta ? (
        <div style={{ display: 'grid', gap: 8, marginBottom: 16 }}>
          {dataNotice}
          {methodNoteText}
        </div>
      ) : null}
      {isLoading && !data.length ? (
        loadingState
      ) : data.length === 0 ? (
        emptyState
      ) : (
        <>
          <div className="mc-kpi-row">
            {(kpisFor() ?? []).map((kpi) => (
              <KpiCard
                key={kpi.label}
                icon={kpi.icon}
                label={kpi.label}
                value={kpi.value}
                sub={kpi.sub}
                iconBg={kpi.iconBg}
                iconColor={kpi.iconColor}
              />
            ))}
          </div>

          {models.length === 0 ? (
            <div className="mc-empty">
              <FileText size={48} color="#9ca3af" />
              <p>No model matches “{query}”</p>
              <p className="mc-empty-sub">Try another model name or clear the search.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              {renderCharts({ showExport: true })}
              {unknownPanel}
            </div>
          )}
        </>
      )}
    </PageShell>
  );
};

export default ModelComparisonPage;