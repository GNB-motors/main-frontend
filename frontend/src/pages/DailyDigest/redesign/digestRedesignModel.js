import { buildOverview } from '../fleetOverviewModel';

/**
 * What the redesigned Daily report draws, from the same answers the current
 * page reads (digest, owner report sections, morning brief). Numbers only:
 * every word is picked by the page from its copy files, in the app language.
 */

const num = (v) => (v == null || !Number.isFinite(Number(v)) ? null : Number(v));

/** The five headline tiles. Live counts win for "now" when the page is on today. */
export function kpiValues({ byId, brief, isToday, liveCounts }) {
  const fleet = byId.fleetNow?.numbers || {};
  const work = byId.yesterdaysWork?.numbers || {};
  const trend = byId.trend?.numbers || {};
  const health = byId.dataHealth?.numbers || {};
  const live = isToday && liveCounts && liveCounts.all > 0 ? liveCounts : null;
  const delta = (pct) => (isToday ? null : num(pct));
  return {
    trucks: live ? live.all : num(health.trucks),
    live: Boolean(live),
    moving: live ? live.moving : num(fleet.moving),
    trips: num(work.trips),
    tripsDelta: work.trips == null ? null : delta(trend.tripsVsPrev7Pct),
    km: num(work.km),
    kmDelta: work.km == null ? null : delta(trend.kmVsPrev7Pct),
    kmPartial: Boolean(work.kmPartial),
    lost: num(brief?.totalRupees),
    lostPartial: Boolean(brief?.partial),
    // The server looked, and no truck could be checked: not "still counting".
    lostUnchecked:
      num(brief?.totalRupees) == null &&
      (brief?.sections || []).some((s) => s?.measured || s?.compared),
    dark: live ? live.offline : num(fleet.dark ?? health.trucksDark),
  };
}

/**
 * The extra-fuel parts (idling, extra diesel) as the brief sends them, and
 * the per-truck overlap removed from their sum.
 */
export function fuelCost(brief) {
  const sections = Array.isArray(brief?.sections) ? brief.sections : [];
  const parts = sections.map((s) => ({
    key: s?.key || 'leak',
    rupees: num(s?.rupees),
    partial: Boolean(s?.partial),
    action: s?.suggestedAction || null,
    unpricedHours: num(s?.unpricedHours),
    measuredHours: num(s?.measuredHours),
    estimatedHours: num(s?.estimatedHours),
    unpricedIgnitionHours: num(s?.unpricedIgnitionHours),
    unverifiedHours: num(s?.unverifiedHours),
    ignitionHours: num(s?.ignitionHours),
    potentialRupees: num(s?.potentialRupees),
    idleThresholdMin: num(s?.idleThresholdMin),
    shortStops: s?.shortStops ?? null,
    // What was and was not checked; an older server sends none of these.
    keyOn: s?.keyOn ?? null,
    measured: s?.measured ?? null,
    compared: s?.compared ?? null,
    trucks: (Array.isArray(s?.vehicles) ? s.vehicles : [])
      .filter((v) => v?.registrationNumber)
      .map((v) => ({
        reg: v.registrationNumber,
        rupees: num(v.rupees),
        excessL: num(v.excessL),
        normalL: num(v.normalL),
        week: v.week ?? null,
        durationMin: num(v.durationMin),
      }))
      .sort((a, b) => (b.rupees ?? -1) - (a.rupees ?? -1)),
  }));
  const sum = parts.reduce((s, p) => s + (p.rupees ?? 0), 0);
  const total = num(brief?.totalRupees);
  const overlap = total != null && brief?.totalRule ? Math.round((sum - total) * 100) / 100 : 0;
  const biggest = Math.max(0, ...parts.map((p) => p.rupees ?? 0));
  return {
    total,
    partial: Boolean(brief?.partial),
    sum,
    overlap: overlap > 0 ? overlap : 0,
    parts: parts.map((p) => ({ ...p, share: biggest > 0 ? (p.rupees ?? 0) / biggest : 0 })),
  };
}

/** The digest's next actions, most urgent first. */
export function waitingRows(digest) {
  if (!digest) return [];
  const model = buildOverview(digest, null, null);
  const issues = model.cards.issues;
  const firstCritical =
    issues?.items?.find((item) => item.link && item.value === 'critical')?.label || null;
  const places = (model.cards.questions?.items || [])
    .filter((i) => i.link)
    .map((i) =>
      String(i.label || '')
        .replace(/^A place we do not know yet,\s*/i, '')
        .trim(),
    )
    .filter(Boolean)
    .slice(0, 2);
  return model.attention
    .filter((item) => item.id !== 'accounts' || item.count > 0)
    .filter((item) => item.count !== 0 || (item.id === 'issues' && model.caution > 0))
    .map((item) => ({
      id: item.id,
      count: item.count ?? null,
      tone: item.tone,
      to: item.to,
      cautions: item.id === 'issues' ? (model.caution ?? null) : null,
      first: item.id === 'issues' ? firstCritical : null,
      places: item.id === 'questions' ? places : [],
      fuelNoBills: item.id === 'fuel' && /bills are recorded/i.test(item.description || ''),
    }));
}

const LIVE_KINDS = new Set(['papersWaiting', 'documentsExpiring', 'broadcastNotAcknowledged']);

/** Where each "Needs attention" box opens. Day events carry the date. */
export const ATTENTION_DESTINATION = {
  sos: '/alert-inbox?inboxView=INCIDENTS',
  // The page lists the same truck-days this box counts.
  moneyTheft: '/fuel-checks?result=DAY_SHORT',
  fuelOrRoute: '/fuel-checks',
  routeDeviations: '/intelligence?tab=detours',
  idling: '/intelligence?tab=idling&idleSubview=instances',
  stuckAtPlant: '/auto-trips?tab=history&minDwellMin=180',
  papersWaiting: '/khata-ledger?tab=all&expenseStatus=PENDING',
  documentsExpiring: '/vehicles/dashboard?docFilter=EXPIRING_SOON',
  broadcastNotAcknowledged: '/alert-inbox?inboxStatus=OPEN',
};

/** One box per kind the report sends, in its order; an older server's counts read the same. */
export function attentionRows(section) {
  const rows = Array.isArray(section?.rows) ? section.rows.filter((r) => r && r.kind) : [];
  const v2 = section?.numbers?.attentionVersion === 2;
  return rows.map((r) => {
    if (v2) {
      return {
        kind: r.kind,
        count: num(r.count),
        period: r.period || 'day',
        state: r.state || 'ok',
        trucks: (r.rows || []).map((x) => x?.registrationNumber).filter(Boolean),
        numbers: r.numbers || {},
      };
    }
    const count = num(r.count);
    const unmeasured = count == null || /not built yet/i.test(String(r.note || ''));
    return {
      kind: r.kind === 'moneyTheft' ? 'fuelOrRoute' : r.kind,
      count: unmeasured ? null : count,
      period: LIVE_KINDS.has(r.kind) ? 'live' : 'day',
      state: unmeasured ? 'unmeasured' : count > 0 ? 'ok' : 'empty',
      trucks: [],
    };
  });
}

/**
 * Where a box opens. Trucks picked in the Digest stay picked on the page, which
 * otherwise lists more trucks than the box counted.
 */
export function attentionDestination(kind, picked = []) {
  const to = ATTENTION_DESTINATION[kind];
  if (!to || !picked.length || !to.startsWith('/fuel-checks')) return to;
  const url = new URL(to, 'https://fleet.invalid');
  url.searchParams.set('trucks', picked.join(','));
  return `${url.pathname}${url.search}`;
}

/** The tone of a box: red for fuel loss and SOS, amber for the rest, quiet when none. */
export function attentionTone(row) {
  if (row.state === 'error') return 'red';
  if (!(row.count > 0)) return 'quiet';
  return row.kind === 'moneyTheft' || row.kind === 'sos' || row.kind === 'fuelOrRoute'
    ? 'red'
    : 'amber';
}

/**
 * Health score parts: each part's weight, the marks it took away, the share of
 * its weight still standing (0–1), and the measured value read from the
 * server's line ("6 of 126 …", "fleet empty-km 45.5%", "fleet 3.21 km/L vs target 4 km/L").
 * A part nobody could measure keeps its row, with no marks either way: hiding it
 * would hide that the papers or the fuel are missing.
 */
export function healthParts(healthScore) {
  const parts = healthScore?.components || {};
  return ['theft', 'utilization', 'compliance', 'mileage']
    .filter((key) => parts[key] && (num(parts[key].weight) > 0 || parts[key].unmeasured))
    .map((key) => {
      const { weight, penalty, detail, unmeasured, value, missingVehicles, totalVehicles } =
        parts[key];
      const lost = num(penalty);
      const left = unmeasured
        ? 0
        : Math.max(0, Math.min(1, (Number(weight) - (lost ?? 0)) / Number(weight)));
      return {
        key,
        weight: Number(weight),
        lost,
        left,
        detail: detail || null,
        unmeasured: Boolean(unmeasured),
        value: unmeasured ? null : value || healthValue(key, detail),
        // Trucks with no papers on file: the owner can fix this one.
        missing: num(missingVehicles) > 0 ? { n: missingVehicles, total: totalVehicles } : null,
      };
    });
}

function healthValue(key, detail) {
  const text = String(detail || '');
  if (key === 'theft' || key === 'compliance') {
    const m = text.match(/(\d+)\s+of\s+(\d+)/);
    return m ? { n: Number(m[1]), total: Number(m[2]) } : null;
  }
  if (key === 'utilization') {
    const m = text.match(/([\d.]+)%/);
    return m ? { pct: Number(m[1]) } : null;
  }
  if (key === 'mileage') {
    const m = text.match(/([\d.]+)\s*km\/L\s+vs\s+target\s+([\d.]+)/);
    return m ? { kmpl: Number(m[1]), target: Number(m[2]) } : null;
  }
  return null;
}

/** The live statuses, in the order the truck boxes are drawn. */
export const MATRIX_STATUSES = ['moving', 'idling', 'stopped', 'offline'];

/** One box per live truck, grouped by status (then by plate), and each status's count. */
export function truckMatrix(vehicles) {
  const list = (Array.isArray(vehicles) ? vehicles : [])
    .filter((v) => v?.plate && MATRIX_STATUSES.includes(v.status))
    .map((v) => ({ reg: v.plate, status: v.status }));
  const rank = (s) => MATRIX_STATUSES.indexOf(s);
  list.sort((a, b) => rank(a.status) - rank(b.status) || String(a.reg).localeCompare(b.reg));
  const counts = Object.fromEntries(
    MATRIX_STATUSES.map((s) => [s, list.filter((v) => v.status === s).length]),
  );
  return { boxes: list, counts };
}
