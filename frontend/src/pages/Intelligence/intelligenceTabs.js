import {
  AlertTriangle,
  ArrowLeftRight,
  Droplets,
  Fingerprint,
  Fuel,
  Gauge,
  MapPin,
  ListChecks,
  Route,
  Timer,
  Trophy,
  Truck,
  Users,
  Zap,
} from 'lucide-react';

/**
 * The Intelligence page's tabs.
 *
 * The tab ids are also the `tab` query parameter, so every link from a
 * digest card, a chip or an issue row lands on a real tab. The hints are
 * the hover help the owner asked for: every tab says what it does before
 * you click it.
 */
export const INTELLIGENCE_TABS = [
  {
    id: 'issues',
    label: 'Issues',
    hint: 'Problems with trucks, sensors or accounts, and what to do.',
    icon: AlertTriangle,
  },
  {
    id: 'coverage',
    label: 'What we know',
    hint: 'Feature coverage, missing records and where to find each feature.',
    icon: ListChecks,
  },
  {
    id: 'vehicles',
    label: 'Truck scorecards',
    hint: 'Which trucks are doing well or slipping, and why.',
    icon: Truck,
  },
  {
    id: 'drivers',
    // "Driver scorecards" once a driver can be scored: see `viewLabel`.
    label: 'Driver records',
    hint: 'Assignments, deliveries, idling and distance of each driver.',
    icon: Users,
  },
  {
    id: 'drivingDna',
    label: 'Driving DNA',
    hint: 'Like-for-like driving on the same roads, plus each truck’s coarse score.',
    icon: Fingerprint,
  },
  {
    id: 'runs',
    label: 'Loaded & empty runs',
    hint: 'How much of the driving carried load.',
    icon: ArrowLeftRight,
  },
  {
    id: 'idling',
    label: 'Idling',
    hint: 'Every long idle with the engine on.',
    icon: Timer,
  },
  {
    id: 'cruise',
    label: 'Cruise & gears',
    hint: 'Steady highway driving and gear use.',
    icon: Gauge,
  },
  {
    id: 'overspeed',
    label: 'Overspeed',
    hint: 'Every time a truck stayed over the limit.',
    icon: Zap,
  },
  {
    id: 'mileage',
    label: 'Mileage & DEF',
    hint: 'Best and worst km/L and DEF use.',
    icon: Fuel,
  },
  {
    id: 'fuel',
    label: 'Fuel checks',
    hint: 'Fuel that went down while parked.',
    icon: Droplets,
  },
  {
    id: 'detours',
    label: 'Detours',
    hint: 'Runs that left the usual road and came back.',
    icon: Route,
  },
  {
    id: 'places',
    label: 'Places',
    hint: 'Places waiting for your answer, and the busiest places.',
    icon: MapPin,
  },
  // Performance — the source-aware tables folded in from the old Performance
  // page (Wave 5). Every number says where it came from, and anything that
  // cannot be compared says so instead of showing a zero.
  {
    id: 'perfVehicles',
    label: 'Truck measurements',
    hint: 'Per-truck km/L, idling and gear use, each number with its source.',
    icon: Gauge,
  },
  {
    id: 'perfDrivers',
    label: 'Driver measurements',
    hint: 'Driver DNA and road pace, each number with its source.',
    icon: Users,
  },
  {
    id: 'leaderboards',
    label: 'Leaderboards',
    hint: 'Drivers ranked against the expected value for their duty group.',
    icon: Trophy,
  },
];

/**
 * The sections the tabs sit in.
 *
 * All the tabs in one row overflowed the page, so the page shows the
 * sections first and the tabs of the open section underneath. Every tab is
 * in exactly one section, so every tab stays two clicks away at most.
 *
 * The sections are by subject, so the three views of a truck (scorecards,
 * measurements, driving DNA) sit together under Trucks instead of scattering
 * across "Trucks & drivers", "Performance" and their own tab, and the same
 * for drivers. Each section holds at most four tabs, so the view switch stays
 * a readable segmented control rather than overflowing.
 */
export const INTELLIGENCE_SECTIONS = [
  { id: 'needs', label: 'Needs attention', tabs: ['issues'] },
  { id: 'trucks', label: 'Trucks', tabs: ['vehicles', 'perfVehicles', 'drivingDna'] },
  { id: 'drivers', label: 'Drivers', tabs: ['drivers', 'perfDrivers', 'leaderboards'] },
  { id: 'driving', label: 'Driving', tabs: ['overspeed', 'cruise', 'detours', 'mileage'] },
  { id: 'trips', label: 'Trips & data', tabs: ['runs', 'places', 'coverage'] },
];

/**
 * Tabs that moved to their own pages under Fuel Management. Old links
 * (digest chips, truck page, report cards, bookmarks) still say
 * `/intelligence?tab=idling`; the page sends them on with every filter kept.
 */
export const MOVED_TABS = {
  idling: '/idling',
  fuel: '/fuel-checks',
};

/** Where an `/intelligence?…` link for a moved tab now opens, or null. */
export function movedTabDestination(searchParams) {
  const path = MOVED_TABS[searchParams.get('tab')];
  if (!path) return null;
  const next = new URLSearchParams(searchParams);
  next.delete('tab');
  const query = next.toString();
  return query ? `${path}?${query}` : path;
}

/** The section a tab belongs to. */
export function sectionOfTab(tabId) {
  return (
    INTELLIGENCE_SECTIONS.find((section) => section.tabs.includes(tabId)) ??
    INTELLIGENCE_SECTIONS[0]
  );
}

/** The tab definition for an id. */
export function tabById(tabId) {
  return INTELLIGENCE_TABS.find((tab) => tab.id === tabId) ?? null;
}

/**
 * The name of a view. No two views share one, and the driver view only promises
 * scores when the API says that a driver has one (`driverScores`).
 */
export function viewLabel(tabId, views = null) {
  if (tabId === 'drivers' && views?.driverScores) return 'Driver scorecards';
  return tabById(tabId)?.label ?? null;
}

/** Why a view has nothing to show for this fleet, in one line; null when it has. */
export function hiddenReason(tabId, views = null) {
  return views?.hidden?.find((entry) => entry?.id === tabId)?.why ?? null;
}

/**
 * The views of a section to offer. One that has nothing for this fleet is left
 * out, never the one that is open: a link to it still says where it landed.
 */
export function visibleViews(section, active, views = null) {
  return section.tabs.filter((id) => id === active || !hiddenReason(id, views));
}

/** The tab that opens when the URL does not name one. */
export const DEFAULT_INTELLIGENCE_TAB = 'issues';

/** The tab whose content lists instances from /api/intelligence/instances. */
export const INSTANCE_TABS = {
  idling: 'idle',
  cruise: 'cruise',
  overspeed: 'overspeed',
  fuel: 'fuel_unexplained',
  detours: 'detour',
};

/**
 * The tab to show for a URL.
 *
 * An unknown or missing tab falls back to Needs attention, so the landing
 * view is the same every visit (not one that flips with the issue count) and
 * a stale link never lands on a blank page.
 */
export function resolveIntelligenceTab(requested) {
  const found = INTELLIGENCE_TABS.find((tab) => tab.id === requested);
  return found ? found.id : DEFAULT_INTELLIGENCE_TAB;
}
