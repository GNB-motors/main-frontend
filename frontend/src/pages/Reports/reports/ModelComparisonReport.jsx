import React, { useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import ViewToggle from '@/components/operationalCharts/ViewToggle';
import ManufacturerFilter from '../../../components/filters/ManufacturerFilter';
import CellHint from '../../../components/ui/CellHint';
import DataTable from '../../../components/ui/DataTable';
import ExportButton from '../../../components/ui/ExportButton';
import { useApi } from '../../../hooks/useApi';
import useCopy from '@/i18n/useCopy';
import REPORTS_COPY from '../copy';
import useManufacturerFilter from '../../../hooks/useManufacturerFilter';
import { MileageTrackingService } from '../../MileageTracking/MileageTrackingService';
import ModelAverageBarChart from '../../MileageTracking/ModelAverageBarChart';
import VehiclePerformanceChart from '../../MileageTracking/VehiclePerformanceChart';
import {
  buildVehicleChartData,
  countAtRisk,
  defaultVehicleSelection,
} from '../../MileageTracking/modelComparisonLogic';
import ReportFrame, {
  ReportClear,
  ReportDateRange,
  ReportFooter,
  ReportSearch,
  ReportSelect,
} from './ReportFrame';
import { exportFilterMeta } from './fleetReportUtils';
import {
  belowAverageCell,
  dieselCell,
  distanceCell,
  gapCell,
  modelCell,
  modelComparisonExportColumns,
  modelComparisonExportRow,
  modelComparisonKpis,
  modelComparisonNote,
  recordedCell,
  runsCell,
  sendsSensorSide,
  sensorCell,
  truckRangeCell,
} from './modelComparisonReportModel';
import { istDayEnd, istDayStart, matchesSearch } from './reportFilters';
// The two charts are the Mileage hub's own and are styled by its sheet.
import '../../MileageTracking/MileageTracking.css';
import './ModelComparisonReport.css';

const MIN_CYCLE_OPTIONS = [1, 2, 3, 5].map((n) => ({ value: String(n), label: String(n) }));
const MAX_CHART_TRUCKS = 10;
const NO_DATES = { from: '', to: '' };

/** One value on one line; the tooltip says where it came from. */
function Cell({ label, cell, kind = 'num', manual = false }) {
  const className = [
    kind === 'num' ? 'mcrpt-num' : kind === 'name' ? 'mcrpt-name' : 'mcrpt-text',
    manual ? 'is-manual' : '',
    cell.missing ? 'is-missing' : '',
    cell.muted ? 'is-muted' : '',
    cell.warn ? 'is-warn' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <CellHint
      label={label}
      details={cell.details}
      ariaLabel={`${label}: ${cell.text}. ${cell.details.join('. ')}`}
      className={className}
      align={kind === 'num' ? 'end' : 'start'}
    >
      {cell.text}
    </CellHint>
  );
}

const number = (key, label, build, manual = false) => ({
  key,
  label,
  align: 'right',
  render: (row) => <Cell label={label} cell={build(row)} manual={manual} />,
});

/** The sensor km/L first, then what the bills record, model by model. */
function buildColumns(withSensor, t) {
  return [
    {
      key: 'model',
      label: t('colModel'),
      render: (row) => <Cell label={t('colModel')} cell={modelCell(row, t)} kind="name" />,
    },
    withSensor
      ? {
          key: 'runs',
          label: t('mdlColRuns'),
          render: (row) => <Cell label={t('mdlColRuns')} cell={runsCell(row, t)} kind="text" />,
        }
      : null,
    { key: 'vehicleCount', label: t('colTrucks'), align: 'right' },
    {
      key: 'cycles',
      label: t('colCycles'),
      align: 'right',
      render: (row) => row.bill?.cycles ?? row.recordCount ?? '—',
    },
    withSensor ? number('sensor', t('colSensorKmpl'), (row) => sensorCell(row, t)) : null,
    number('recorded', t('colRecordedKmpl'), (row) => recordedCell(row, t), true),
    withSensor ? number('gap', t('colRecordedVsSensor'), (row) => gapCell(row, t)) : null,
    number('range', t('mdlColRange'), (row) => truckRangeCell(row, t), true),
    number('distance', t('mdlColDistance'), (row) => distanceCell(row, t), true),
    number('diesel', t('mdlColDiesel'), (row) => dieselCell(row, t), true),
    number('below', t('mdlColBelow'), (row) => belowAverageCell(row, t)),
  ].filter(Boolean);
}

/** How fresh the cycles are and what the averages leave out, in one line. */
function SourceNote({ note }) {
  return (
    <p className="rpt-note" role="status">
      <span className={note.cycles.warn ? 'is-warn' : ''}>{note.cycles.text} </span>
      {note.leftOut.length ? <span>{note.leftOut.join(' ')}</span> : null}
    </p>
  );
}

/**
 * Reports → Model Comparison: km/L by truck model, the sensor figure first and
 * the recorded one beside it (GET /api/mileage/model-comparison). The Mileage
 * hub's Models view reads the same endpoint with its own layout.
 */
export default function ModelComparisonReport() {
  const { t, lang } = useCopy(REPORTS_COPY);
  const { manufacturer, setManufacturer } = useManufacturerFilter();
  const [range, setRange] = useState(NO_DATES);
  const [minCycles, setMinCycles] = useState(1);
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState('table');
  const [pickedModel, setPickedModel] = useState(null);
  // The trucks charted for a model, until the owner changes them: { model, trucks }.
  const [pickedTrucks, setPickedTrucks] = useState(null);

  const params = useMemo(() => {
    // minCycles=1 is the API default; leaving it out keeps the request valid
    // against a backend that predates the parameter.
    const p = minCycles > 1 ? { minCycles } : {};
    if (manufacturer) p.manufacturer = manufacturer;
    if (range.from) p.from = istDayStart(range.from);
    if (range.to) p.to = istDayEnd(range.to);
    return p;
  }, [range, minCycles, manufacturer]);
  const paramsKey = JSON.stringify(params);

  const {
    data: response,
    loading,
    error,
    refetch,
  } = useApi(
    (signal) => MileageTrackingService.getModelComparison(params, { signal }),
    [paramsKey],
    {
      scopeKey: paramsKey,
    },
  );

  const data = useMemo(() => response?.data || [], [response]);
  const meta = response?.meta || null;
  const query = search.trim();
  const models = useMemo(
    () => (query ? data.filter((row) => matchesSearch(query, [row.model])) : data),
    [data, query],
  );
  const withSensor = sendsSensorSide(data);
  const columns = useMemo(
    () => buildColumns(withSensor, t),
    // `t` is a new function on every render; the language is what changes its words.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [withSensor, lang],
  );
  const note = modelComparisonNote(meta, undefined, t);
  const totalTrucks = models.reduce((total, row) => total + (row.vehicleCount || 0), 0);

  // Chart view: one model at a time, its trucks against the model's average.
  const rowKey = (row) => row.key || row.model;
  const activeRow = models.find((row) => rowKey(row) === pickedModel) || models[0] || null;
  const truckChartData = useMemo(() => buildVehicleChartData(activeRow), [activeRow]);
  const chartedTrucks =
    pickedTrucks && activeRow && pickedTrucks.model === rowKey(activeRow)
      ? pickedTrucks.trucks
      : defaultVehicleSelection(truckChartData);
  const setChartedTrucks = (trucks) =>
    setPickedTrucks(activeRow ? { model: rowKey(activeRow), trucks } : null);
  const toggleTruck = (plate) => {
    if (chartedTrucks.includes(plate)) {
      setChartedTrucks(chartedTrucks.filter((p) => p !== plate));
    } else if (chartedTrucks.length >= MAX_CHART_TRUCKS) {
      toast.error(t('mdlMaxTrucks', { n: MAX_CHART_TRUCKS }));
    } else {
      setChartedTrucks([...chartedTrucks, plate]);
    }
  };

  const activeFilters =
    (manufacturer ? 1 : 0) +
    (range.from ? 1 : 0) +
    (range.to ? 1 : 0) +
    (minCycles > 1 ? 1 : 0) +
    (query ? 1 : 0);

  return (
    <ReportFrame
      compact
      className="mcrpt"
      title={t('mdlTitle')}
      subtitle={withSensor || !data.length ? t('mdlSubtitleSensor') : t('mdlSubtitleBills')}
      filters={
        <>
          <ReportDateRange from={range.from} to={range.to} onChange={setRange} />
          <ManufacturerFilter value={manufacturer} onChange={setManufacturer} />
          <ReportSelect
            label={t('mdlMinCycles')}
            value={String(minCycles)}
            onChange={(value) => setMinCycles(Number(value))}
            options={MIN_CYCLE_OPTIONS}
            width={150}
          />
          <ReportSearch value={search} onChange={setSearch} placeholder={t('mdlSearch')} />
          <ReportClear
            active={activeFilters > 0}
            onClear={() => {
              setRange(NO_DATES);
              setSearch('');
              setManufacturer('');
              setMinCycles(1);
            }}
          />
        </>
      }
      actions={
        <>
          {models.length ? <ViewToggle mode={viewMode} onChange={setViewMode} /> : null}
          <ExportButton
            rows={models.map(modelComparisonExportRow)}
            columns={modelComparisonExportColumns(withSensor)}
            filename="model-comparison"
            buttonClass="rpt-btn"
            meta={{
              filters: [
                ...exportFilterMeta({
                  manufacturer,
                  ...range,
                  entityLabel: query ? `“${query}”` : null,
                }),
                { label: 'Min cycles per truck', value: minCycles },
              ],
            }}
            disabled={!models.length}
          />
        </>
      }
      notice={note ? <SourceNote note={note} /> : null}
      kpis={modelComparisonKpis(models, t)}
      footer={
        data.length ? (
          <ReportFooter
            summary={[
              query
                ? t(data.length === 1 ? 'mdlModelsOfOne' : 'mdlModelsOfMany', {
                    shown: models.length,
                    total: data.length,
                  })
                : t(data.length === 1 ? 'modelOne' : 'modelMany', { n: data.length }),
              t(totalTrucks === 1 ? 'truckOne' : 'truckMany', {
                n: totalTrucks.toLocaleString('en-IN'),
              }),
            ].join(' · ')}
          />
        ) : null
      }
    >
      {viewMode === 'chart' && models.length ? (
        <div className="mcrpt-charts">
          <ModelAverageBarChart
            data={models}
            selectedModel={activeRow?.model}
            onSelectModel={(model) =>
              setPickedModel(rowKey(models.find((row) => row.model === model) || {}))
            }
          />
          <VehiclePerformanceChart
            selectedModel={activeRow?.model}
            selectedModelData={activeRow}
            allVehicleChartData={truckChartData}
            vehicleChartData={truckChartData.filter((v) => chartedTrucks.includes(v.vehicleNumber))}
            vehicleOptions={truckChartData.map((v) => v.vehicleNumber)}
            selectedVehicles={chartedTrucks}
            atRiskCount={countAtRisk(truckChartData, activeRow?.avgMileage)}
            onToggleVehicle={toggleTruck}
            onRemoveVehicle={(plate) => setChartedTrucks(chartedTrucks.filter((p) => p !== plate))}
          />
        </div>
      ) : (
        <DataTable
          columns={columns}
          rows={models}
          rowKey={rowKey}
          loading={loading && !response}
          error={error ? t('mdlLoadFail') : null}
          onRetry={refetch}
          showing={models.length}
          total={data.length}
          activeFilters={activeFilters}
          onRowClick={(row) => {
            setPickedModel(rowKey(row));
            setViewMode('chart');
          }}
          emptyTitle={data.length ? t('mdlEmptySearch') : t('mdlEmptyNone')}
          emptyHint={data.length ? t('mdlEmptyHintSearch') : t('mdlEmptyHintNone')}
        />
      )}
    </ReportFrame>
  );
}
