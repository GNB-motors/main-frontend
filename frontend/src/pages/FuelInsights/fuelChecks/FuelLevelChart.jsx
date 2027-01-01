import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import DataTooltip from '@/components/ui/DataTooltip';
import { formatIst, formatL } from '@/utils/redesign/format';

const time = (ms) => formatIst(ms, { withDate: false });

function LevelTooltip({ active, payload }) {
  const point = active ? payload?.[0]?.payload : null;
  if (!point) return null;
  return (
    <DataTooltip
      label={formatIst(point.t, { withDate: true })}
      value={formatL(point.levelL)}
      details={[point.engineOn ? 'Key on' : 'Key off']}
    />
  );
}

/** The tank levels around one drop, in the order they were read. */
export default function FuelLevelChart({ levels, at }) {
  const data = levels.map((l) => ({ ...l, t: new Date(l.at).getTime() }));
  return (
    <figure className="fck-chart">
      <figcaption>Tank level in litres, from our own readings</figcaption>
      <div
        role="img"
        aria-label={`Tank level from ${formatL(data[0].levelL)} to ${formatL(data[data.length - 1].levelL)}`}
      >
        <ResponsiveContainer width="100%" height={180}>
          <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="var(--ui-line)" vertical={false} />
            <XAxis
              dataKey="t"
              type="number"
              domain={['dataMin', 'dataMax']}
              tickFormatter={time}
              tick={{ fill: 'var(--ui-ink-4)', fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: 'var(--ui-line)' }}
              minTickGap={40}
            />
            <YAxis
              width={40}
              domain={[0, 'auto']}
              tick={{ fill: 'var(--ui-ink-4)', fontSize: 11 }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip content={<LevelTooltip />} />
            {at ? (
              <ReferenceLine
                x={new Date(at).getTime()}
                stroke="var(--ui-bad)"
                strokeDasharray="4 3"
              />
            ) : null}
            <Line
              type="stepAfter"
              dataKey="levelL"
              stroke="var(--ui-brand)"
              strokeWidth={2}
              dot={{ r: 2, fill: 'var(--ui-brand)' }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="fck-chart-key">The red line marks the drop.</p>
    </figure>
  );
}
