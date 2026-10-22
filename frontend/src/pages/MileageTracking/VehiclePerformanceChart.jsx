import {
  BarChart,
  Bar,
  ReferenceLine,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { Gauge, AlertTriangle } from 'lucide-react';
import SearchableDropdown from '../../components/SearchableDropdown/SearchableDropdown';
import { STATUS_COLORS } from './modelComparisonLogic';
import { VehicleTooltip } from './modelComparisonCells';

/**
 * The selected model row's trucks against that model's own Σkm ÷ ΣL.
 *
 * The reference line is the model's pooled ratio, not an average of its trucks,
 * and the healthy/watch/poor bands come from that model's learned tolerance —
 * so a fleet whose trucks scatter widely is not painted red for being itself.
 */
const VehiclePerformanceChart = (props) => {
  const {
    selectedModelData,
    allVehicleChartData,
    vehicleChartData,
    vehicleOptions,
    selectedVehicles,
    atRiskCount,
    onToggleVehicle,
    onRemoveVehicle,
  } = props;

  const pooled = selectedModelData?.bill?.kmPerL ?? null;
  const tolerance = selectedModelData?.tolerancePct ?? null;
  const threshold = tolerance == null ? null : pooled * (1 - tolerance / 100);

  return (
    <div className="mc-card">
      <div className="mc-card-header mc-card-header--tall">
        <div className="mc-card-icon" style={{ background: 'rgba(16,185,129,0.10)' }}>
          <Gauge size={16} color="#10B981" />
        </div>
        <div className="mc-card-header-text">
          <div className="mc-card-title-row">
            <h3 className="mc-card-title">Trucks behind the model figure</h3>
            {selectedModelData ? (
              <span className="mc-card-model-tag">{selectedModelData.model}</span>
            ) : null}
          </div>
          <span className="mc-card-sub">
            {selectedModelData
              ? `Pooled Σkm ÷ ΣL ${pooled ?? '—'} km/L · tolerance ${
                  tolerance == null ? 'not learned yet (needs two measured trucks)' : `±${tolerance}%`
                }`
              : 'Pick a model row above to see the trucks it rests on.'}
          </span>
          {selectedModelData && atRiskCount > 0 && (
            <span className="mc-card-sub">
              <span className="mc-at-risk-inline">
                <AlertTriangle size={11} />
                {atRiskCount} truck{atRiskCount !== 1 ? 's' : ''} below this model&apos;s own tolerance
              </span>
            </span>
          )}
        </div>
      </div>

      {allVehicleChartData.length === 0 ? (
        <div className="mc-empty mc-empty-sm">
          <p>No usable full-tank cycles for this model yet, so there is nothing to place on a chart.</p>
        </div>
      ) : (
        <>
          <div className="mc-chart-controls" style={{ padding: '0 24px 16px', zIndex: 10 }}>
            <SearchableDropdown
              options={vehicleOptions}
              selectedOptions={selectedVehicles}
              onSelect={onToggleVehicle}
              onRemove={onRemoveVehicle}
              placeholder="Search and select trucks (max 10)..."
            />
          </div>
          {allVehicleChartData.length >= 3 && selectedVehicles.length < 3 ? (
            <div className="mc-empty mc-empty-sm">
              <p>Select at least 3 trucks to view the comparison graph.</p>
            </div>
          ) : (
            <>
              <div className="mc-chart-area" style={{ overflowX: 'auto', overflowY: 'hidden' }}>
                <div style={{ minWidth: Math.max(600, selectedVehicles.length * 75) + 'px' }}>
                  <ResponsiveContainer width="100%" height={320}>
                    <BarChart
                      data={vehicleChartData}
                      margin={{ top: 24, right: 24, left: 0, bottom: 48 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#94a3b8"
                        opacity={0.15}
                        vertical={false}
                      />
                      <XAxis
                        dataKey="vehicleNumber"
                        tick={{ fontSize: 11, fill: '#64748b', fontFamily: 'Inter, sans-serif' }}
                        axisLine={false}
                        tickLine={false}
                        interval={0}
                        angle={-25}
                        textAnchor="end"
                        dy={8}
                      />
                      <YAxis
                        yAxisId="left"
                        tick={{ fontSize: 11, fill: '#64748b', fontFamily: 'Inter, sans-serif' }}
                        axisLine={false}
                        tickLine={false}
                        unit=" km/L"
                        width={68}
                      />
                      <Tooltip
                        content={<VehicleTooltip modelKmPerL={pooled} />}
                        cursor={false}
                      />
                      {threshold != null ? (
                        <ReferenceLine
                          yAxisId="left"
                          y={threshold}
                          stroke="#F59E0B"
                          strokeDasharray="2 3"
                          label={{
                            position: 'top',
                            value: `This model's own tolerance: ${tolerance}%`,
                            fill: '#B45309',
                            fontSize: 11,
                            dy: -8,
                          }}
                        />
                      ) : null}
                      <ReferenceLine
                        yAxisId="left"
                        y={pooled}
                        stroke="#3B82F6"
                        strokeWidth={2}
                        strokeDasharray="4 4"
                        label={{
                          position: 'top',
                          value: `Model Σkm ÷ ΣL: ${pooled ?? '—'} km/L`,
                          fill: '#3B82F6',
                          fontSize: 12,
                          fontWeight: 600,
                          dy: -8,
                        }}
                      />
                      <Bar
                        yAxisId="left"
                        dataKey="kmPerL"
                        name="Truck Σkm÷ΣL"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={48}
                        animationDuration={1500}
                      >
                        {vehicleChartData.map((entry) => (
                          <Cell key={String(entry.vehicleId)} fill={entry.color} opacity={0.9} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="mc-perf-legend">
                {Object.entries(STATUS_COLORS).map(([status, color]) => (
                  <span key={status} className="mc-perf-legend-item">
                    <span className="mc-perf-legend-dot" style={{ background: color }} />
                    {status}
                  </span>
                ))}
                <span className="mc-perf-legend-item">
                  <span className="mc-perf-legend-dash" style={{ background: '#3B82F6' }} />
                  Model Σkm ÷ ΣL
                </span>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
};

export default VehiclePerformanceChart;