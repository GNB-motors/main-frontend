/**
 * inboxModel — the alert inbox's presentation logic, kept beside the component
 * so it can be tested.
 *
 * The one rule this file has to hold: an inbox item without a `wants` sentence
 * is a bug, not a rendering problem. `assertEveryItemSaysWhatItWants` is used by
 * the page before it renders anything, so an empty ask can never reach a user.
 */

import { fuelChecksLink } from '@/pages/FuelInsights/fuelChecks/fuelChecksModel';

export const SEVERITY_COPY = Object.freeze({
  critical: { label: 'Needs someone now', rank: 0 },
  caution: { label: 'Needs a decision', rank: 1 },
  info: { label: 'Worth a look', rank: 2 },
});

/** The empty inbox is a real state and has to say what it means. */
export function emptyInboxCopy() {
  return {
    title: 'Nothing needs doing',
    hint: 'No open items in this inbox. Source feeds update periodically; continue to check urgent alerts in their dedicated pages.',
  };
}

/** Items grouped for reading — but every item is still its own row. */
export function groupByCondition(items = []) {
  const groups = new Map();
  for (const item of items) {
    if (!groups.has(item.condition)) {
      groups.set(item.condition, {
        condition: item.condition,
        label: item.label || item.condition,
        items: [],
      });
    }
    groups.get(item.condition).items.push(item);
  }
  return [...groups.values()].sort((a, b) => {
    const ra = SEVERITY_COPY[a.items[0]?.severity]?.rank ?? 9;
    const rb = SEVERITY_COPY[b.items[0]?.severity]?.rank ?? 9;
    if (ra !== rb) return ra - rb;
    return b.items.length - a.items.length;
  });
}

/**
 * Guard used by the page: every item states what it wants done.
 * Returns the offending items rather than throwing, so a caller can log and
 * still render the rest — a broken ask must not empty the inbox.
 */
export function assertEveryItemSaysWhatItWants(items = []) {
  return items.filter((item) => !item.wants || !String(item.wants).trim());
}

/** "reported by N modules" as a readable phrase, not a count alone. */
export function sourcesLine(item) {
  const names = [...new Set((item.sources || []).map((s) => s.source))];
  if (!names.length) return 'No source detail available.';
  if (names.length === 1) return `Reported by ${names[0]}.`;
  return `Reported by ${names.length} modules: ${names.join(', ')}.`;
}

/**
 * The card title of an org-level alert. The feed sends it in lower case
 * ("your organisation"), so the first letter is capitalised here rather than
 * being shown as it arrived.
 */
export function subjectTitle(label) {
  const text = String(label ?? '').trim();
  if (!text) return 'Your organisation';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Relative time without pulling in a date library, for the list subtitle. */
export function sinceLabel(iso) {
  if (!iso) return 'unknown';
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return 'unknown';
  const mins = Math.round((Date.now() - then) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} d ago`;
  return new Date(iso).toISOString().slice(0, 10);
}
export const SOURCE_LABELS = Object.freeze({
  ownerAlerts: 'System alerts',
  fleetAlerts: 'Vehicle alerts',
  hotspotWatch: 'Fuel hotspots',
  supportTicket: 'Support',
  incidents: 'Driver incident reports',
  documents: 'Vehicle and driver documents',
  challans: 'Traffic notices',
  deviations: 'Route checks',
});

const FUEL_CONDITIONS = new Set([
  'FUEL_RISK',
  'LEVEL_DROP_PARKED',
  'GAUGE_FAULT',
  'FUEL_DATA_REVIEW',
]);

export function isFuelIssue(item) {
  return FUEL_CONDITIONS.has(item?.condition);
}

/**
 * The truck an item is about, URL-encoded, or null. `subjectKey` is a plate for
 * truck alerts and 'ORG' / 'HOTSPOT:…' / 'TICKET:…' otherwise, so anything
 * with ':' or 'ORG' has no vehicle page to open.
 */
function vehiclePlate(item) {
  const key = item?.subjectKey;
  if (!key || key === 'ORG' || String(key).includes(':')) return null;
  return encodeURIComponent(String(key));
}

/**
 * Where a condition sends the user to act on it. Org-wide pages (papers,
 * mileage, challans, route checks) are offered even when the alert names no
 * truck; the rest open the right tab of the truck's own page, and anything
 * without a special home opens the vehicle. The inbox stores no trip id, so
 * there is no per-trip destination — the alert is about a truck, not a trip.
 * (Fuel hotspots and detours are opened by their own id in `reviewTarget`.)
 */
function targetForCondition(condition, plate) {
  switch (condition) {
    case 'CHALLAN':
      return { to: '/challans', label: 'View challans' };
    case 'MILEAGE':
      return { to: '/mileage', label: 'View mileage' };
    case 'PAPERS':
    case 'PAPERS_SETUP':
    case 'MANAGER_PAPERS_WAITING':
    case 'EWB_AT_RISK':
    case 'ETP_AT_RISK':
    case 'EWB_REJECT_WINDOW':
    case 'POD_MISSING':
      return { to: '/papers', label: 'View papers' };
    default:
      break;
  }
  if (!plate) return null;
  if (isFuelIssue({ condition }))
    return { to: `/vehicles/${plate}?tab=fuel`, label: 'Review fuel' };
  switch (condition) {
    case 'DRIVER_ASSIGNMENT':
      return { to: `/vehicles/${plate}?tab=drivers`, label: 'View assignment' };
    case 'MANAGER_DOCUMENT_EXPIRING':
      return { to: `/vehicles/${plate}?tab=documents`, label: 'View documents' };
    case 'UNAPPROVED_SERVICE':
      return { to: `/vehicles/${plate}?tab=service`, label: 'View service' };
    case 'TYRE':
      return { to: `/vehicles/${plate}?tab=tyres`, label: 'View tyres' };
    default:
      return { to: `/vehicles/${plate}`, label: 'Open vehicle' };
  }
}

// Only known internal destinations are used; API text never becomes a URL.
export function reviewTarget(item) {
  const ticket = item.sources?.find((s) => s.source === 'supportTicket' && s.refId);
  if (ticket) return { ticketId: ticket.refId, label: 'Open ticket' };
  if (item.condition === 'HOTSPOT_REVIEW') {
    const hotspot = item.sources?.find((s) => s.source === 'hotspotWatch' && s.refId);
    return {
      to: `/place-hub?tab=fuel${hotspot ? `&hotspot=${encodeURIComponent(hotspot.refId)}` : ''}`,
      label: 'Review hotspot',
    };
  }
  if (item.condition === 'DEVIATION') {
    // Several detours of one truck merge into one item; the first is the one it opens.
    const detour = item.sources?.find((s) => s.source === 'deviations' && s.refId);
    return {
      to: `/route-hub?tab=deviation${detour ? `&d=${encodeURIComponent(detour.refId)}` : ''}`,
      label: 'View route',
    };
  }
  if (isFuelIssue(item) && item.latest?.caseId) {
    const { caseId, at } = item.latest;
    return { to: fuelChecksLink({ caseId, from: at }), label: 'Review fuel drop' };
  }
  // Every other condition routes to the page where it is acted on, keyed by the
  // condition and the truck (`subjectKey`). An org-level alert with no truck and
  // no org-wide page returns null, so no dead link is shown.
  return targetForCondition(item.condition, vehiclePlate(item));
}

export function filterInbox(
  items,
  { status = 'OPEN', query = '', severity = '', source = '', fuelOnly = false } = {},
) {
  const needle = query.trim().toLowerCase();
  return items.filter(
    (item) =>
      (status === 'ALL' || item.status === status) &&
      (!fuelOnly || isFuelIssue(item)) &&
      (!severity || item.severity === severity) &&
      (!source || item.sources?.some((s) => s.source === source)) &&
      (!needle ||
        [item.subjectLabel, item.subjectKey, item.label, item.wants].some((value) =>
          String(value || '')
            .toLowerCase()
            .includes(needle),
        )),
  );
}
