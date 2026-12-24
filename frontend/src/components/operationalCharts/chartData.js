import { toISTDateString } from '../../utils/dateUtils';

export function finite(value) {
  return (typeof value === 'number' || (typeof value === 'string' && value.trim())) &&
    Number.isFinite(Number(value))
    ? Number(value)
    : null;
}

export function difference(actual, baseline) {
  const a = finite(actual);
  const b = finite(baseline);
  return a == null || b == null ? null : a - b;
}

export function dated(rows, date, value, details) {
  return rows.flatMap((row) => {
    const at = date(row);
    const time = at ? new Date(at).getTime() : NaN;
    return Number.isFinite(time)
      ? [{ time, value: finite(value(row)), details: details?.(row) }]
      : [];
  });
}

// Keep endpoints and the two extreme observations in each bucket. Retain one
// missing observation per bucket to avoid drawing a line through absent data.
export function sampleSeries(points, limit = 480) {
  if (points.length <= limit) return points;
  const size = Math.ceil((points.length - 2) / Math.floor((limit - 2) / 3));
  const sampled = [points[0]];
  for (let start = 1; start < points.length - 1; start += size) {
    let low = -1;
    let high = -1;
    let gap = -1;
    for (let i = start; i < Math.min(start + size, points.length - 1); i += 1) {
      const { value } = points[i];
      if (value == null) {
        if (gap === -1) gap = i;
      } else {
        if (low === -1 || value < points[low].value) low = i;
        if (high === -1 || value > points[high].value) high = i;
      }
    }
    const indices = [...new Set([low, high, gap])].filter((index) => index >= 0);
    indices.sort((a, b) => a - b).forEach((index) => sampled.push(points[index]));
  }
  sampled.push(points.at(-1));
  return sampled;
}

export function groupSum(rows, key, value) {
  const groups = new Map();
  for (const row of rows) {
    const label = key(row);
    const amount = finite(value(row));
    if (label && amount != null) groups.set(label, (groups.get(label) ?? 0) + amount);
  }
  return Array.from(groups, ([label, value]) => ({ label, value }));
}

export function dailyGaps(points) {
  const ordered = [...points].sort((a, b) => a.time - b.time);
  return ordered.flatMap((point, index) =>
    index && point.time - ordered[index - 1].time > 86400000
      ? [{ time: ordered[index - 1].time + 86400000, value: null }, point]
      : [point],
  );
}

export function idleDays(events) {
  const days = groupSum(
    events,
    (event) => {
      const time = new Date(event.startAt).getTime();
      return event.startAt && Number.isFinite(time) ? toISTDateString(event.startAt) : null;
    },
    (event) => {
      const minutes = finite(event.durationMin);
      return minutes == null || minutes < 0 ? null : minutes / 60;
    },
  );
  const ordered = days.sort((a, b) => a.label.localeCompare(b.label));
  if (ordered.length === 0) return [];
  const mean = ordered.reduce((sum, row) => sum + row.value, 0) / ordered.length;
  const points = dated(
    ordered,
    (row) => row.label,
    (row) => (ordered.length > 1 ? row.value - mean : row.value),
    (row) => [
      ['Recorded idle time', row.value, 'h'],
      ...(ordered.length > 1 ? [['Recorded-day average', mean, 'h']] : []),
    ],
  );
  // A day without records can mean no idling or no coverage. Show it as a gap.
  return dailyGaps(points);
}

export function idleTrend(events, prefix = '') {
  const points = idleDays(events);
  const hasBaseline = points.filter((p) => p.value != null).length > 1;
  return {
    type: 'area',
    title: hasBaseline ? 'Daily idling vs recorded-day average' : 'Recorded daily idling',
    unit: 'h',
    note: `${prefix}Closed stops are counted on their start day (IST).${hasBaseline ? ' The baseline is the average across days with recorded idle time in this selection.' : ''}`,
    positive: hasBaseline ? 'Above average' : null,
    negative: hasBaseline ? 'Below average' : null,
    positiveTone: 'bad',
    points,
  };
}

export function bandDeviation(value, min, max) {
  const v = finite(value);
  const lo = finite(min);
  const hi = finite(max);
  if (v == null || lo == null || hi == null || lo > hi) return null;
  return v - Math.max(lo, Math.min(v, hi));
}
