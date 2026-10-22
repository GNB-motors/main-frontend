/**
 * Pure comparison logic for the Model Comparison page.
 *
 * The page used to be a leaderboard: one chart of every model's km/L on one
 * axis, sorted, with the tallest bar badged "Best". Every function below exists
 * because that was wrong in a way that is easy to see only after you ship it.
 *
 *  - A model is only comparable inside a duty group, and the duty group is
 *    learned by the backend from this org's own cycles. So rows are grouped,
 *    never ranked across the whole fleet.
 *  - Every number travels with the data behind it. `coverageLabel` is not a
 *    nicety, it is the thing that makes the number readable, and it is rendered
 *    next to the number itself.
 *  - Nothing here decides who the winner is. The backend's `rank` and
 *    `compareNote` are passed through verbatim.
 *  - No ±5% / ±10% constants survive here. The tolerance is the model's own
 *    learned spread (`tolerancePct`); when the model has too few trucks to have
 *    a spread, the status is "Unmeasured" rather than a guess.
 */

export const BAR_COLORS = [
  '#3B82F6',
  '#6366F1',
  '#8B5CF6',
  '#EC4899',
  '#F59E0B',
  '#10B981',
  '#06B6D4',
  '#EF4444',
  '#F97316',
  '#84CC16',
];

export const STATUS_COLORS = {
  Healthy: '#10B981',
  Watch: '#F59E0B',
  Poor: '#EF4444',
  Unmeasured: '#6B7280',
};

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** "4 trucks · 61 cycles · 74 of 90 days (82%)" — the line that rides with every number. */
export function coverageLabel(row) {
  const s = row?.sample;
  if (!s) return 'No coverage data';
  const days = s.windowDays
    ? `${s.observedDays} of ${s.windowDays} days (${s.coveragePct ?? 0}%)`
    : `${plural(s.observedDays, 'day')} measured`;
  return `${plural(s.trucks, 'truck')} · ${plural(s.cycles, 'cycle')} · ${days}`;
}

/**
 * Duty groups, in the order the backend sent them. Rows are never merged across
 * groups — a quarry tipper and a highway tractor are two different questions.
 */
export function groupByDuty(rows) {
  const groups = [];
  const byId = new Map();
  for (const row of rows ?? []) {
    const id = row?.dutyGroup ?? 'UNGROUPED';
    if (!byId.has(id)) {
      const group = { id, rows: [] };
      byId.set(id, group);
      groups.push(group);
    }
    byId.get(id).rows.push(row);
  }
  return groups;
}

/** Heading for a duty group, naming the cut the backend learned so the reader can argue with it. */
export function dutyTitleOf(groupId, meta) {
  const cut = meta?.duty?.cutKmPerCycle;
  if (groupId === 'UNGROUPED') return 'Duty not established — trucks with no usable cycles';
  if (cut == null) return 'One duty — the backend found no split worth making';
  return groupId === 'D0'
    ? `Duty A — shorter fill-to-fill trips (split at ${cut} km)`
    : `Duty B — longer fill-to-fill trips (split at ${cut} km)`;
}

/**
 * The rank cell. The backend only hands out a rank inside a duty group and only
 * for rows at or above that group's median coverage; when it refuses, we show
 * its reason instead of quietly dropping the number or inventing a place for it.
 */
export function rankLabel(row) {
  if (row?.rank == null) return { text: row?.compareNote || 'Not ranked', ranked: false };
  return {
    text: `${row.rank} of ${row.rankedInGroup ?? '…'} in this duty`,
    ranked: true,
  };
}

export function getVariancePercent(vehicleKmPerL, pooledKmPerL) {
  if (!isNum(pooledKmPerL) || pooledKmPerL === 0 || !isNum(vehicleKmPerL)) return 0;
  return ((vehicleKmPerL - pooledKmPerL) / pooledKmPerL) * 100;
}

/**
 * Status of one truck inside its own model, judged against THAT MODEL's learned
 * tolerance. A model whose trucks scatter ±20% has a wide band because ±20% is
 * what "on model" means to it; a model with one truck has no band at all and is
 * reported as Unmeasured rather than given a made-up verdict.
 */
export function getPerformanceStatus(variancePct, tolerancePct) {
  if (!isNum(tolerancePct) || tolerancePct <= 0) return 'Unmeasured';
  if (variancePct >= -tolerancePct) return 'Healthy';
  if (variancePct >= -2 * tolerancePct) return 'Watch';
  return 'Poor';
}

export function getPerformanceColor(status) {
  return STATUS_COLORS[status] ?? '#6B7280';
}

/** One entry per truck on the selected model row, tagged for the vehicle chart. */
export function buildVehicleChartData(selectedRow) {
  const pooled = selectedRow?.bill?.kmPerL ?? null;
  return (selectedRow?.vehicles ?? [])
    .filter((v) => isNum(v.kmPerL))
    .map((v) => {
      const rawVp = getVariancePercent(v.kmPerL, pooled);
      const vp = Math.round(rawVp * 10) / 10;
      const status = getPerformanceStatus(vp, selectedRow?.tolerancePct);
      return {
        ...v,
        modelKmPerL: pooled,
        tolerancePct: selectedRow?.tolerancePct ?? null,
        variancePct: vp,
        status,
        color: getPerformanceColor(status),
      };
    })
    .sort((a, b) => b.kmPerL - a.kmPerL);
}

export function defaultVehicleSelection(vehicleChartData) {
  const top3 = vehicleChartData.slice(0, 3);
  const bottom3 = vehicleChartData
    .slice(-3)
    .filter((v) => !top3.some((t) => t.vehicleNumber === v.vehicleNumber));
  return [...top3, ...bottom3].map((v) => v.vehicleNumber);
}

/**
 * Trucks below the model's own learned tolerance. Returns 0 — never a verdict —
 * when the model has no tolerance to learn from.
 */
export function countAtRisk(vehicles, pooledKmPerL, tolerancePct) {
  if (!isNum(tolerancePct) || tolerancePct <= 0) return 0;
  return (vehicles ?? []).filter(
    (v) => getVariancePercent(v.kmPerL, pooledKmPerL) < -tolerancePct,
  ).length;
}

export const MODEL_SUMMARY_EXPORT_COLUMNS = [
  { key: 'dutyGroup', label: 'Duty group' },
  { key: 'model', label: 'Model' },
  { key: 'billKmPerL', label: 'Bill km/L (Σkm÷ΣL)', type: 'number' },
  { key: 'ecuKmPerL', label: 'ECU km/L (Σkm÷ΣL)', type: 'number' },
  { key: 'billEcuGapPct', label: 'Bill vs ECU gap %', type: 'number' },
  { key: 'dutyPoolKmPerL', label: 'Duty pool km/L', type: 'number' },
  { key: 'catalogKmPerL', label: 'Catalogue km/L', type: 'number' },
  { key: 'coverage', label: 'Coverage', type: 'string' },
  { key: 'tolerancePct', label: 'Model tolerance %', type: 'number' },
  { key: 'rank', label: 'Rank in duty', type: 'number' },
  { key: 'atRisk', label: 'Trucks under tolerance', type: 'number' },
];

/** Flat, coverage-carrying rows for CSV. Nothing in the export is unrankable-looked-at. */
export function modelSummaryExportRows(rows) {
  return (rows ?? []).map((row) => ({
    dutyGroup: row.dutyGroup,
    model: row.model,
    billKmPerL: row.bill?.kmPerL ?? '',
    ecuKmPerL: row.ecu?.kmPerL ?? '',
    billEcuGapPct: row.billEcuGapPct ?? '',
    dutyPoolKmPerL: row.expected?.dutyPoolKmPerL ?? '',
    catalogKmPerL: row.expected?.catalogKmPerL ?? '',
    coverage: coverageLabel(row),
    tolerancePct: row.tolerancePct ?? '',
    rank: row.rank ?? 'not ranked',
    atRisk: countAtRisk(row.vehicles, row.bill?.kmPerL, row.tolerancePct),
  }));
}

/** How the groups, the ratios and the exclusions were produced, from `meta`; null without it. */
export function methodNoteOf(meta) {
  if (!meta) return null;
  const duty = meta.duty;
  return [
    'Every km/L here is Σkm ÷ ΣL over the summed parts — never a mean of per-truck ratios.',
    duty?.cutKmPerCycle != null
      ? `Duty was learned from this org's own fill-to-fill distances, split at ${duty.cutKmPerCycle} km (${duty.shortDutyTrucks} short-haul, ${duty.longDutyTrucks} long-haul). Models are only compared inside a duty.`
      : 'No duty split was needed: this org\'s trucks all do comparable work.',
    duty?.groups
      ?.filter((g) => g.models < 2)
      .map((g) => `Duty ${g.id} has only ${g.models === 1 ? 'one model' : `${g.models} models`}, so nothing there can be compared.`)
      .join(' ') || null,
    meta.excludedCycleCount
      ? `${plural(meta.excludedCycleCount, 'cycle')} with no distance or an impossible km/L (${meta.plausibleKmPerL?.min}–${meta.plausibleKmPerL?.max}) left out.`
      : null,
    meta.belowMinVehicleCount
      ? `${plural(meta.belowMinVehicleCount, 'vehicle')} with fewer than ${meta.minCycles} usable cycles hidden.`
      : null,
    'Bill and ECU km/L are shown side by side and never averaged.',
  ]
    .filter(Boolean)
    .join(' ');
}