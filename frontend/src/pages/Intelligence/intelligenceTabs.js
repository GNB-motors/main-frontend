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
    label: 'Truck scores',
    hint: 'Which trucks are doing well or slipping, and why.',
    icon: Truck,
  },
  {
    id: 'drivers',
    label: 'Driver scores',
    hint: 'Which drivers are doing well or slipping, and why.',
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
 * Eleven tabs in one row overflowed the page, so the page shows the
 * sections first and the tabs of the open section underneath. Every tab is
 * in exactly one section, so every tab stays two clicks away at most.
 */
export const INTELLIGENCE_SECTIONS = [
  { id: 'issues', label: 'Issues', tabs: ['issues'] },
  { id: 'coverage', label: 'What we know', tabs: ['coverage'] },
  { id: 'people', label: 'Trucks & drivers', tabs: ['vehicles', 'drivers', 'drivingDna'] },
  { id: 'driving', label: 'Driving', tabs: ['overspeed', 'cruise', 'detours'] },
  { id: 'fuel', label: 'Fuel & DEF', tabs: ['mileage'] },
  { id: 'runs', label: 'Runs & places', tabs: ['runs', 'places'] },
  {
    id: 'performance',
    label: 'Performance',
    tabs: ['perfVehicles', 'perfDrivers', 'leaderboards'],
  },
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

/** The tab that opens when the URL does not name one and nothing needs you. */
export const DEFAULT_INTELLIGENCE_TAB = 'issues';

/** The tab that opens when the URL does not name one and no issue needs you. */
export const DEFAULT_INTELLIGENCE_TAB_WHEN_CLEAR = 'vehicles';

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
 * An unknown or missing tab falls back to the first one, so a stale link
 * never lands on a blank page. `actCount` is the number of open issues that
 * need the owner; when it is not known yet (null) the Issues tab is shown,
 * and when it is known the page opens on the problems if there are any.
 */
export function resolveIntelligenceTab(requested, actCount = null) {
  const found = INTELLIGENCE_TABS.find((tab) => tab.id === requested);
  if (found) return found.id;
  if (actCount === null || actCount === undefined) return DEFAULT_INTELLIGENCE_TAB;
  return actCount > 0 ? DEFAULT_INTELLIGENCE_TAB : DEFAULT_INTELLIGENCE_TAB_WHEN_CLEAR;
}
