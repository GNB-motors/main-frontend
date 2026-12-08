/**
 * Alert types for the inbox's quick filters and grouping. The backend sends
 * one `condition` per item (alertInbox.conditions.js); an owner reads them by
 * kind — fuel, idling, safety — so each condition belongs to one type here.
 * A condition this file does not know lands in "Other", never disappears.
 */
export const ALERT_TYPES = Object.freeze([
  {
    key: 'fuel',
    label: 'Fuel',
    conditions: [
      'FUEL_RISK',
      'GAUGE_FAULT',
      'LEVEL_DROP_PARKED',
      'FUEL_DATA_REVIEW',
      'ADBLUE',
      'HOTSPOT_REVIEW',
      'MILEAGE',
    ],
  },
  { key: 'idling', label: 'Idling', conditions: ['IDLING'] },
  {
    key: 'safety',
    label: 'Safety and driving',
    conditions: ['SOS', 'OVERSPEED', 'DEVIATION', 'GEOFENCE', 'WATCHED_PLACE'],
  },
  {
    key: 'trips',
    label: 'Trips and delivery',
    conditions: ['MANAGER_STUCK_AT_PLANT', 'MANAGER_ETA_SLIPPING', 'POD_MISSING', 'RECONCILE'],
  },
  {
    key: 'papers',
    label: 'Papers and permits',
    conditions: [
      'PAPERS',
      'CHALLAN',
      'MANAGER_PAPERS_WAITING',
      'MANAGER_DOCUMENT_EXPIRING',
      'ETP_AT_RISK',
      'EWB_AT_RISK',
      'EWB_REJECT_WINDOW',
    ],
  },
  {
    key: 'upkeep',
    label: 'Tyres and service',
    conditions: ['TYRE', 'UNAPPROVED_SERVICE', 'CHARGING'],
  },
  {
    key: 'data',
    label: 'GPS and data links',
    conditions: ['VENDOR_LINK', 'VENDOR_SUBSCRIPTION', 'TRUCK_SILENT'],
  },
  {
    key: 'team',
    label: 'Drivers and support',
    conditions: ['DRIVER_ASSIGNMENT', 'MANAGER_BROADCAST_UNACKED', 'TICKET_REPLY'],
  },
  { key: 'other', label: 'Other', conditions: [] },
]);

const TYPE_BY_CONDITION = new Map(
  ALERT_TYPES.flatMap((type) => type.conditions.map((condition) => [condition, type.key])),
);

export const PRIORITIES = Object.freeze([
  { key: 'critical', label: 'Critical' },
  { key: 'caution', label: 'Needs review' },
  { key: 'info', label: 'Info' },
]);

const SEVERITY_RANK = { critical: 0, caution: 1, info: 2 };

export function alertType(item) {
  return TYPE_BY_CONDITION.get(item?.condition) || 'other';
}

/** How many items each priority and each type has, for the chip counts. */
export function quickCounts(items = []) {
  const priority = {};
  const type = {};
  for (const item of items) {
    priority[item.severity] = (priority[item.severity] || 0) + 1;
    const key = alertType(item);
    type[key] = (type[key] || 0) + 1;
  }
  return { all: items.length, priority, type };
}

/**
 * The alert kinds inside one type ("Fuel change to check", "Fuel gauge to
 * check"), for the group's own tabs: the kind with a critical item first,
 * then the bigger one. The label is the backend's own wording.
 */
export function kindsOf(items = []) {
  const kinds = new Map();
  for (const item of items) {
    const key = item.condition || item.label || 'UNKNOWN';
    if (!kinds.has(key)) {
      kinds.set(key, { key, label: item.label || 'Other alert', count: 0, critical: 0 });
    }
    const kind = kinds.get(key);
    kind.count += 1;
    if (item.severity === 'critical') kind.critical += 1;
  }
  return [...kinds.values()].sort(
    (a, b) => Number(b.critical > 0) - Number(a.critical > 0) || b.count - a.count,
  );
}

/**
 * The items as type groups, most urgent first: a group with a critical item
 * comes before one without, then the bigger group. Inside a group the items
 * keep the order they came in, critical first.
 */
export function groupByType(items = []) {
  const groups = new Map();
  for (const item of items) {
    const key = alertType(item);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  const worst = (list) => Math.min(...list.map((i) => SEVERITY_RANK[i.severity] ?? 9));
  return ALERT_TYPES.filter((type) => groups.has(type.key))
    .map((type) => {
      const list = groups.get(type.key);
      return {
        key: type.key,
        label: type.label,
        items: [...list].sort(
          (a, b) => (SEVERITY_RANK[a.severity] ?? 9) - (SEVERITY_RANK[b.severity] ?? 9),
        ),
        critical: list.filter((i) => i.severity === 'critical').length,
        kinds: kindsOf(list),
        worst: worst(list),
      };
    })
    .sort((a, b) => a.worst - b.worst || b.items.length - a.items.length);
}
