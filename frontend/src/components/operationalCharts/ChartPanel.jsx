import { useId, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  usePlotArea,
} from 'recharts';
import { finite, sampleSeries } from './chartData';

const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
const tickDate = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: '2-digit',
  timeZone: 'Asia/Kolkata',
});
const fullDate = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Kolkata',
});
const istDate = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'Asia/Kolkata',
});
const inputDate = (time) => istDate.format(time).split('/').reverse().join('-');
const print = (value, unit) =>
  value == null ? 'Unavailable' : `${number.format(value)}${unit ? ` ${unit}` : ''}`;
const signed = (value, unit) => `${value > 0 ? '+' : ''}${print(value, unit)}`;
const color = (tone) => `var(--operational-${tone})`;
const RANK_PAGE_SIZE = 12;

function Details({ details }) {
  return details?.map(([label, value, unit]) => (
    <div key={label}>
      {label} · {typeof value === 'string' ? value : print(value, unit)}
    </div>
  ));
}

function TrendTooltip({ active, payload, chart }) {
  const point = payload?.[0]?.payload;
  if (!active || !point || point.value == null) return null;
  return (
    <div className="operational-tooltip">
      <strong>{point.label || fullDate.format(point.time)}</strong>
      <div>
        {chart.positive ? 'Difference' : chart.title} ·{' '}
        {chart.positive ? signed(point.value, chart.unit) : print(point.value, chart.unit)}
      </div>
      <Details details={point.details} />
    </div>
  );
}

function DeviationGradient({ id, positive, negative }) {
  const plot = usePlotArea();
  if (!plot) return null;
  return (
    <defs>
      <linearGradient
        id={id}
        x1={0}
        x2={0}
        y1={plot.y}
        y2={plot.y + plot.height}
        gradientUnits="userSpaceOnUse"
      >
        <stop offset="50%" stopColor={positive} />
        <stop offset="50%" stopColor={negative} />
      </linearGradient>
    </defs>
  );
}

function Trend({ chart, emptyTitle }) {
  const gradient = useId();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const ordered = useMemo(() => [...chart.points].sort((a, b) => a.time - b.time), [chart.points]);
  const min = ordered.length ? inputDate(ordered[0].time) : '';
  const max = ordered.length ? inputDate(ordered.at(-1).time) : '';
  const start = from && from >= min && from <= max ? from : min;
  const end = to && to >= min && to <= max ? to : max;
  const { points, count, highest, known, gaps } = useMemo(() => {
    const low = min && start !== min ? Date.parse(`${start}T00:00:00+05:30`) : -Infinity;
    const high = max && end !== max ? Date.parse(`${end}T23:59:59.999+05:30`) : Infinity;
    const window = ordered.filter((p) => p.time >= low && p.time <= high);
    let highest = 0;
    let known = 0;
    let gaps = false;
    for (const point of window) {
      if (point.value == null) gaps = true;
      else {
        known += 1;
        highest = Math.max(highest, Math.abs(point.value));
      }
    }
    return { points: sampleSeries(window), count: window.length, highest, known, gaps };
  }, [ordered, start, end, min, max]);
  const diverging = Boolean(chart.positive);
  const upper = highest ? highest * 1.1 : 1;
  const positive = color(chart.positiveTone || 'neutral');
  const negative = color(chart.negativeTone || 'good');
  const stroke = diverging ? `url(#${gradient})` : color('neutral');

  return (
    <>
      {min !== max && (
        <div className="operational-zoom" role="group" aria-label={`Zoom ${chart.title}`}>
          <label>
            From{' '}
            <input
              type="date"
              aria-label="Chart zoom from"
              min={min}
              max={end}
              value={start}
              onChange={(e) => {
                setFrom(e.target.value);
                if (e.target.value > end) setTo(e.target.value);
              }}
            />
          </label>
          <label>
            To{' '}
            <input
              type="date"
              aria-label="Chart zoom to"
              min={start}
              max={max}
              value={end}
              onChange={(e) => {
                setTo(e.target.value);
                if (e.target.value && e.target.value < start) setFrom(e.target.value);
              }}
            />
          </label>
          {(start !== min || end !== max) && (
            <button
              type="button"
              className="pshell-btn"
              onClick={() => {
                setFrom('');
                setTo('');
              }}
            >
              Reset zoom
            </button>
          )}
        </div>
      )}
      {diverging && (
        <div className="operational-legend">
          <span style={{ '--legend-color': positive }}>{chart.positive}</span>
          <span style={{ '--legend-color': negative }}>{chart.negative}</span>
        </div>
      )}
      {known ? (
        <div className="operational-trend">
          <ResponsiveContainer width="100%" height={290} minWidth={0} debounce={100}>
            <AreaChart
              data={points}
              accessibilityLayer
              title={chart.title}
              margin={{ top: 12, right: 16, bottom: 8, left: 0 }}
            >
              {diverging && (
                <DeviationGradient id={gradient} positive={positive} negative={negative} />
              )}
              <CartesianGrid vertical={false} stroke="var(--ds-border)" />
              <XAxis
                dataKey="time"
                type="number"
                scale="time"
                domain={['dataMin', 'dataMax']}
                tickFormatter={(time) => tickDate.format(time)}
                tick={{ fontSize: 11 }}
                minTickGap={36}
              />
              <YAxis
                domain={[diverging ? -upper : 0, upper]}
                width={68}
                tickFormatter={(value) =>
                  diverging ? signed(value, chart.unit) : print(value, chart.unit)
                }
                tick={{ fontSize: 11 }}
              />
              {diverging && <ReferenceLine y={0} stroke="var(--ds-ink2)" strokeDasharray="4 3" />}
              <Tooltip content={<TrendTooltip chart={chart} />} />
              <Area
                type="linear"
                dataKey="value"
                baseValue={0}
                stroke={stroke}
                fill={diverging ? `url(#${gradient})` : color('neutral')}
                fillOpacity={0.24}
                strokeWidth={2}
                isAnimationActive={false}
                connectNulls={false}
                dot={known <= 25 || gaps ? { r: 2, fill: color('neutral'), stroke: 'none' } : false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p role="status">{emptyTitle}</p>
      )}
      {points.length < count && (
        <p className="operational-note">
          Showing a sampled trend with local highs and lows. Zoom to inspect more observations.
        </p>
      )}
    </>
  );
}

function Ranking({ chart, emptyTitle }) {
  const [page, setPage] = useState(0);
  const values = useMemo(
    () =>
      chart.points
        .filter((row) => finite(row.value) != null && row.label)
        .sort((a, b) => (chart.signed ? Math.abs(b.value) - Math.abs(a.value) : b.value - a.value)),
    [chart.points, chart.signed],
  );
  if (!values.length) return <p role="status">{emptyTitle}</p>;

  const current = Math.min(page, Math.ceil(values.length / RANK_PAGE_SIZE) - 1);
  const start = current * RANK_PAGE_SIZE;
  const scale = values.reduce((max, row) => Math.max(max, Math.abs(row.value)), 0) || 1;
  const visible = values.slice(start, start + RANK_PAGE_SIZE);
  const renderRow = (row) => {
    const width = (Math.abs(row.value) / scale) * (chart.signed ? 50 : 100);
    const left = chart.signed ? (row.value < 0 ? 50 - width : 50) : 0;
    const tone = row.value < 0 ? chart.negativeTone || 'good' : chart.positiveTone || 'neutral';
    return (
      <>
        <span className="operational-bar-label">{row.label}</span>
        <span
          className="operational-bar-track"
          data-signed={Boolean(chart.signed)}
          aria-hidden="true"
        >
          <span style={{ left: `${left}%`, width: `${width}%`, background: color(tone) }} />
        </span>
        <strong>
          {chart.signed ? signed(row.value, chart.unit) : print(row.value, chart.unit)}
        </strong>
      </>
    );
  };
  return (
    <>
      {chart.positive && (
        <div className="operational-legend">
          <span style={{ '--legend-color': color(chart.positiveTone || 'neutral') }}>
            {chart.positive}
          </span>
          <span style={{ '--legend-color': color(chart.negativeTone || 'good') }}>
            {chart.negative}
          </span>
        </div>
      )}
      <ol className="operational-ranking" start={start + 1}>
        {visible.map((row, i) => (
          <li key={row.id ?? `${row.label}-${start + i}`}>
            {row.onSelect ? (
              <button type="button" className="operational-bar" onClick={row.onSelect}>
                {renderRow(row)}
              </button>
            ) : (
              <div className="operational-bar">{renderRow(row)}</div>
            )}
            {row.details && (
              <div className="operational-note">
                <Details details={row.details} />
              </div>
            )}
          </li>
        ))}
      </ol>
      {values.length > RANK_PAGE_SIZE && (
        <div className="operational-pager">
          <button
            type="button"
            className="pshell-btn"
            disabled={!current}
            onClick={() => setPage(current - 1)}
          >
            Previous
          </button>
          <span aria-live="polite">
            {start + 1}–{start + visible.length} of {values.length}
          </span>
          <button
            type="button"
            className="pshell-btn"
            disabled={start + visible.length >= values.length}
            onClick={() => setPage(current + 1)}
          >
            Next
          </button>
        </div>
      )}
    </>
  );
}

export default function ChartPanel({ charts, emptyTitle }) {
  return charts().map((chart) => (
    <figure className="operational-chart" key={chart.title} aria-label={chart.title}>
      <figcaption>{chart.title}</figcaption>
      {chart.note && <p className="operational-note">{chart.note}</p>}
      {chart.type === 'area' ? (
        <Trend chart={chart} emptyTitle={emptyTitle} />
      ) : (
        <Ranking chart={chart} emptyTitle={emptyTitle} />
      )}
    </figure>
  ));
}
