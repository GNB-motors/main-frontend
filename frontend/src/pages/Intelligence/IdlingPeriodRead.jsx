import { toISTDateString } from '../../utils/dateUtils';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatInr, formatNumber } from '@/utils/redesign/format';
import { idlingDuration } from '../Idling/idlingDuration';
import { MAX_IDLE_STOPS } from '../IdlingConsole/allIdleHistory.js';
import { overLimitText } from '../Idling/idlingText';
import './idlingMileageStyle.css';

export default function IdlingPeriodRead({
  live,
  history,
  open = [],
  loading,
  errors,
  truncated,
  limitMin = null,
  onLive,
  onHistory,
}) {
  const liveReady = !loading && !errors['live idling'] && !errors['driver assignments'];
  const historyReady = !loading && !errors['idle history'] && !errors['driver assignments'];
  const hasNumber = (value) => value != null && value !== '' && Number.isFinite(Number(value));
  const excess = history.filter((row) => row.legitimacy === 'excess');
  // Finished stops plus the ones still running that started in the period:
  // the same stops the idle-moments log lists, so the two counts agree.
  const stops = historyReady && liveReady ? [...history, ...open] : history;
  const runningKnown = historyReady && liveReady;
  const hours =
    historyReady && stops.every((row) => hasNumber(row.durationMin))
      ? stops.reduce((sum, row) => sum + Number(row.durationMin), 0) / 60
      : null;
  const duration = historyReady ? idlingDuration(stops) : null;
  const excessPct = duration?.excessShare == null ? null : Math.round(duration.excessShare * 100);
  const cost =
    historyReady && excess.every((row) => hasNumber(row.rupees))
      ? excess.reduce((sum, row) => sum + Number(row.rupees), 0)
      : null;
  const truckHours = new Map();
  const dayHours = new Map();
  if (historyReady) {
    for (const row of stops) {
      if (!hasNumber(row.durationMin) || Number(row.durationMin) < 0) continue;
      const duration = Number(row.durationMin) / 60;
      const truck = row.registrationNumber;
      const day = row.startAt ? toISTDateString(row.startAt) : null;
      if (truck) truckHours.set(truck, (truckHours.get(truck) || 0) + duration);
      if (day) dayHours.set(day, (dayHours.get(day) || 0) + duration);
    }
  }
  // Only stops at or over the limit are loaded here; the Idling page adds up the short ones.
  const over = overLimitText(limitMin);
  const trucks = [...truckHours.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  const days = [...dayHours.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, h]) => ({ day, hours: Number(h.toFixed(2)) }));

  const kpis = [
    {
      label: 'Idling now',
      value: liveReady ? formatNumber(live.length) : '—',
      unit: liveReady ? 'trucks' : '',
      note: 'Current live activity',
      onClick: onLive,
    },
    {
      label: 'Idle stops',
      value: historyReady ? formatNumber(stops.length) : '—',
      unit: '',
      note: truncated
        ? 'Loaded records · incomplete'
        : runningKnown && open.length
          ? `Selected period · ${formatNumber(open.length)} still going`
          : `Selected period · ${over}`,
      onClick: onHistory,
    },
    {
      label: 'Idle hours',
      value: hours == null ? '—' : `${formatNumber(hours, { digits: 1 })} h`,
      unit: excessPct != null ? `${excessPct}% excess` : '',
      bar: excessPct,
      note: `Selected period · ${over}`,
      onClick: onHistory,
    },
    {
      label: 'Excess idling',
      value: cost == null ? '—' : formatInr(cost),
      unit: '',
      alert:
        excess.length > 0
          ? `${formatNumber(excess.length)} excess ${excess.length === 1 ? 'stop' : 'stops'}`
          : '',
      note: 'Estimated cost · finished stops',
      onClick: onHistory,
    },
  ];

  return (
    <section className="idl-period-read" aria-label="Idling period read" aria-busy={loading}>
      <div className="idl-kpi-grid">
        {kpis.map((item) => (
          <button type="button" key={item.label} className="idl-kpi-card" onClick={item.onClick}>
            <div className="idl-kpi-head">
              <span className="idl-kpi-label">{item.label}</span>
              {item.alert ? <span className="idl-kpi-alert">{item.alert}</span> : null}
            </div>
            <div className="idl-kpi-value-row">
              <strong className="idl-kpi-value">{item.value}</strong>
              {item.unit ? <span className="idl-kpi-unit">{item.unit}</span> : null}
            </div>
            {item.bar != null ? (
              <span className="idl-kpi-bar" aria-hidden="true">
                <span
                  className="idl-kpi-bar-fill idl-kpi-bar-fill--excess"
                  style={{ width: `${item.bar}%` }}
                />
                <span className="idl-kpi-bar-fill" style={{ width: `${100 - item.bar}%` }} />
              </span>
            ) : null}
            <small className="idl-kpi-note">{item.note}</small>
          </button>
        ))}
      </div>

      <div className="idl-summary-strip">
        <p>
          {loading ? (
            'Loading recorded idling activity…'
          ) : (
            <>
              {liveReady ? (
                <>
                  <button type="button" className="idl-summary-link" onClick={onLive}>
                    {formatNumber(live.length)} trucks are idling now
                  </button>
                  .{' '}
                </>
              ) : (
                'Live idling is unavailable. '
              )}
              {historyReady ? (
                <>
                  <button type="button" className="idl-summary-link" onClick={onHistory}>
                    {formatNumber(stops.length)} idle stops
                  </button>{' '}
                  in the selected period
                  {runningKnown && open.length
                    ? `, ${formatNumber(open.length)} of them still going`
                    : ''}
                  .
                </>
              ) : (
                'Idle history is unavailable.'
              )}
            </>
          )}
        </p>
        <span className="idl-summary-meta">
          {runningKnown ? '' : 'Stops still going could not be loaded. '}
          {truncated
            ? `First ${formatNumber(MAX_IDLE_STOPS)} history records loaded; totals incomplete.`
            : 'Includes open stops in range.'}
        </span>
      </div>

      {trucks.length || days.length ? (
        <div className="idl-charts-grid">
          {trucks.length ? (
            <figure className="idl-chart-card" aria-label="Recorded idle hours by truck">
              <figcaption>Recorded idle hours · top {trucks.length} trucks</figcaption>
              <div className="idl-bar-list">
                {trucks.map(([truck, value]) => (
                  <div className="idl-bar-row" key={truck}>
                    <span className="idl-bar-label">{truck}</span>
                    <i className="idl-bar-track" aria-hidden="true">
                      <b style={{ width: `${(100 * value) / (trucks[0][1] || 1)}%` }} />
                    </i>
                    <span className="idl-bar-val">{formatNumber(value, { digits: 1 })} h</span>
                  </div>
                ))}
              </div>
            </figure>
          ) : null}
          {days.length ? (
            <figure className="idl-chart-card" aria-label="Recorded idle hours by day">
              <figcaption>Recorded idle hours by day</figcaption>
              <ResponsiveContainer width="100%" height={170}>
                <LineChart data={days} margin={{ top: 6, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid stroke="#ececee" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="day"
                    tickFormatter={(day) => day.slice(5)}
                    tick={{ fill: '#747476', fontSize: 11 }}
                    axisLine={{ stroke: '#ececee' }}
                    tickLine={false}
                  />
                  <YAxis
                    unit=" h"
                    tick={{ fill: '#747476', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip />
                  <Line
                    dataKey="hours"
                    stroke="#4469f0"
                    strokeWidth={2}
                    dot={{ r: 3, fill: '#4469f0' }}
                    activeDot={{ r: 5 }}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </figure>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
