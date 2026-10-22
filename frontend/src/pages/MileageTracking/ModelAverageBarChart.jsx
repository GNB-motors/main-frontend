import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { BarChart2 } from 'lucide-react';
import { BAR_COLORS, dutyTitleOf, groupByDuty, rankLabel } from './modelComparisonLogic';
import { ModelTooltip } from './modelComparisonCells';

/**
 * km/L per model — ONE CHART PER DUTY, never one chart for the fleet.
 *
 * The old version drew every model's bar on a single axis, which is exactly the
 * comparison this feature must not make: a 7.5t tipper's bar and a 12t tractor's
 * bar side by side says "the tractor is more efficient", when the truth is that
 * they did different work. Small multiples keep each axis to one duty.
 *
 * A row the backend refused to rank is drawn unfilled with its reason as a tick
 * label, so a thin model is visible without being crowned.
 */
const ModelAverageBarChart = ({ data, meta, selectedKey, onSelectModel }) => {
  const groups = groupByDuty(data);
  if (!groups.length) return null;

  return (
    <div className="mc-card">
      <div className="mc-card-header">
        <div className="mc-card-icon" style={{ background: 'rgba(59,130,246,0.10)' }}>
          <BarChart2 size={16} color="#3B82F6" />
        </div>
        <div className="mc-card-header-text">
          <h3 className="mc-card-title">Bill km/L by model — one axis per duty</h3>
          <span className="mc-card-sub">
            Hatched bars are reported but not ranked. Click a bar to inspect its trucks.
          </span>
        </div>
      </div>
      <div className="mc-chart-area" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {groups.map((group, gi) => (
          <div key={group.id}>
            <p className="mc-duty-caption" style={{ borderLeftColor: BAR_COLORS[gi % BAR_COLORS.length] }}>
              {dutyTitleOf(group.id, meta)}
            </p>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart
                data={group.rows}
                margin={{ top: 8, right: 24, left: 0, bottom: 56 }}
                onClick={(e) => {
                  if (e?.activePayload?.[0]) onSelectModel(e.activePayload[0].payload.key);
                }}
                style={{ cursor: 'pointer' }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis
                  dataKey="model"
                  tick={{ fontSize: 11, fill: '#64748b', fontFamily: 'Inter, sans-serif' }}
                  axisLine={false}
                  tickLine={false}
                  interval={0}
                  angle={-20}
                  textAnchor="end"
                  dy={8}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: '#64748b', fontFamily: 'Inter, sans-serif' }}
                  axisLine={false}
                  tickLine={false}
                  unit=" km/L"
                  width={72}
                />
                <Tooltip content={<ModelTooltip />} cursor={{ fill: 'rgba(59,130,246,0.05)' }} />
                <Bar dataKey={(row) => row.bill?.kmPerL ?? null} radius={[6, 6, 0, 0]} maxBarSize={56}>
                  {group.rows.map((entry, index) => {
                    const ranked = rankLabel(entry).ranked;
                    const color = entry.key === selectedKey ? '#1D4ED8' : BAR_COLORS[index % BAR_COLORS.length];
                    return (
                      <Cell
                        key={entry.key}
                        fill={color}
                        fillOpacity={ranked ? (entry.key === selectedKey ? 1 : 0.7) : 0.18}
                        stroke={ranked ? 'none' : '#94A3B8'}
                        strokeDasharray="3 2"
                      />
                    );
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ModelAverageBarChart;