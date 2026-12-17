const MIN_KM = 100; // below this a few litres either way swing km/L wildly
const MIN_PANEL = 3; // a model with fewer trucks joins "Other models"
const MAX_PANELS = 9;
const MIN_JUDGED = 5; // trucks a model needs before one can be called far from it
const FAR_SD = 3.5; // robust standard deviations (MAD × 1.4826) from the model's median
const MIN_GAP_KMPL = 0.3; // a very tight model never flags a truck a few decimals off
export const NO_MODEL = 'Model not recorded';
export const OTHER_MODELS = 'Other models';

const finite = (v) => typeof v === 'number' && Number.isFinite(v);
const round2 = (v) => Math.round(v * 100) / 100;
const median = (values) => {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

function panel(family, trucks, judge) {
  const km = trucks.map((t) => t.kmPerL);
  const mid = median(km);
  const spread = median(km.map((v) => Math.abs(v - mid))) * 1.4826;
  const far = Math.max(FAR_SD * spread, MIN_GAP_KMPL);
  const judged = judge && trucks.length >= MIN_JUDGED;
  return {
    family,
    trucks: trucks.length,
    judged,
    medianKmPerL: round2(mid),
    medianKm: Math.round(median(trucks.map((t) => t.odometerKm))),
    points: trucks.map((t) => ({ ...t, outlier: judged && Math.abs(t.kmPerL - mid) > far })),
  };
}

/**
 * The mileage chart's panels: one per truck model (the API's modelFamily),
 * biggest first, each judged only against its own model. Models with fewer
 * than MIN_PANEL trucks, and trucks with no model, share one "Other models"
 * panel, where nobody is ringed: their peers are too few. Every panel shares
 * one domain so models compare at a glance.
 */
export default function telematicsModelGroups(rows) {
  const usable = [];
  let excluded = 0;
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!finite(r.kmPerL) || !finite(r.odometerKm)) continue;
    if (r.odometerKm < MIN_KM) {
      excluded += 1;
      continue;
    }
    usable.push({ ...r, family: r.modelFamily || NO_MODEL });
  }
  const byFamily = new Map();
  for (const t of usable) {
    if (!byFamily.has(t.family)) byFamily.set(t.family, []);
    byFamily.get(t.family).push(t);
  }
  const ranked = [...byFamily.entries()]
    .filter(([family, list]) => family !== NO_MODEL && list.length >= MIN_PANEL)
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  const shown = ranked.slice(0, MAX_PANELS);
  const shownSet = new Set(shown.map(([family]) => family));
  const rest = usable.filter((t) => !shownSet.has(t.family));

  const panels = shown.map(([family, list]) => panel(family, list, true));
  const other = rest.length ? panel(OTHER_MODELS, rest, false) : null;
  // The shared km/L scale comes from the trucks that are not far from their
  // model: one truck at 10 km/L would otherwise squash every panel flat. A
  // far truck outside it is drawn at the edge (TelematicsModelPanels).
  const ordinary = [...panels, ...(other ? [other] : [])]
    .flatMap((p) => p.points)
    .filter((t) => !t.outlier);
  const x = usable.map((t) => t.odometerKm);
  const y = (ordinary.length ? ordinary : usable).map((t) => t.kmPerL);
  return {
    panels,
    other,
    excluded,
    domain: usable.length
      ? { x: [Math.min(...x), Math.max(...x)], y: [Math.min(...y), Math.max(...y)] }
      : null,
  };
}
