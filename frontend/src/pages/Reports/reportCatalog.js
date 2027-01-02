/**
 * Reports rendered inside the Reports hub. Fuel Management owns its standalone
 * Mileage, Fuel Integrity and DEF Ledger pages; they do not belong in this catalog.
 * Entries retain their feature flags so reports with gated APIs stay hidden
 * when the organization cannot open them.
 *
 * `label` is the English name. `labelKey` is the same name in the Reports words
 * (pages/Reports/copy), which the side list reads in the app language. An entry
 * with no `labelKey` keeps its `label` in every language.
 */

export const DEFAULT_REPORT = 'vehicle';

export const REPORT_GROUPS = [
  {
    id: 'fuel',
    label: 'FUEL & MILEAGE',
    labelKey: 'grpFuel',
    children: [
      { id: 'vehicle', label: 'Vehicle Report', labelKey: 'navVehicle' },
      // Full tank to full tank: the recorded cycle beside what the sensors
      // measured over the same cycle. No feature flag, so every org has it.
      { id: 'mileageIntervals', label: 'Fuel Cycles', labelKey: 'navCycles' },
      { id: 'dieselReport', label: 'Diesel Report', labelKey: 'navDiesel' },
      { id: 'adblueReport', label: 'AdBlue Report', labelKey: 'navAdblue', flag: 'fuelIntegrity' },
      {
        id: 'modelComparison',
        label: 'Model Comparison',
        labelKey: 'navModels',
        flag: 'vehicleActivity',
      },
    ],
  },
  {
    id: 'trips',
    label: 'TRIPS & ECONOMICS',
    labelKey: 'grpTrips',
    children: [
      { id: 'trips', label: 'Trip Report', labelKey: 'navTrips', flag: 'autoTrips' },
      // Route settings belong in Place Hub, not the Reports navigation. Keep
      // the old URL available for bookmarks and orgs using the legacy SAP view.
      { id: 'laneKm', label: 'SAP routes', labelKey: 'navSapRoutes', flag: 'sapV2', hidden: true },
    ],
  },
  {
    id: 'custom',
    label: 'CUSTOM REPORTS',
    labelKey: 'grpCustom',
    children: [
      { id: 'customReports', label: 'Custom Reports', labelKey: 'navCustom' },
      // The BD oil & DEF report (GF): one file per day per kind, built and
      // downloaded from this hub. No feature flag — the backend decides which
      // organizations may open it.
      { id: 'bdReport', label: 'BD Oil & DEF Report' },
    ],
  },
];

/**
 * Reports that were folded into another one. An old link or bookmark opens the
 * report that took the work over, so nobody lands on the default by surprise.
 *
 *   driver         the driver is a column of the Vehicle Report
 *   oilAverage     the same trips as the Trip Report, which now has its columns
 *   fuelCycles,
 *   fullTankTab    one cycle report: Fuel Cycles
 *   runningCost,
 *   nonBusiness    the Trip Report rolls the same trips up by vehicle, day or
 *                  loading place; diesel cost per truck is on the Vehicle Report
 *   registerMatch  retired; the nearest report that is still here
 */
export const REPORT_ALIASES = {
  driver: 'vehicle',
  oilAverage: 'trips',
  fuelCycles: 'mileageIntervals',
  fullTankTab: 'mileageIntervals',
  nonBusiness: 'trips',
  runningCost: 'trips',
  registerMatch: 'trips',
};

/** The catalog id a requested id stands for today. */
export const canonicalReportId = (id) => REPORT_ALIASES[id] || id;

/** Groups with only the entries this org can open; empty groups are dropped. */
export function visibleReportGroups(isEnabled, groups = REPORT_GROUPS) {
  return groups
    .map((group) => ({
      ...group,
      children: group.children.filter(
        (report) => !report.hidden && (!report.flag || isEnabled(report.flag)),
      ),
    }))
    .filter((group) => group.children.length > 0);
}

/** The route a catalog row navigates to, or null when it renders in this page. */
export function reportDestination(id, groups = REPORT_GROUPS) {
  const entry = groups.flatMap((group) => group.children).find((report) => report.id === id);
  return entry?.to || null;
}

/**
 * The report a given location is showing, so the rail highlights the right row
 * in the Reports hub (`?report=`). Standalone Fuel Management routes are not
 * report screens and have no active report.
 */
export function activeReportId(pathname, search, groups = REPORT_GROUPS) {
  if (pathname === '/reports') {
    return canonicalReportId(new URLSearchParams(search || '').get('report') || DEFAULT_REPORT);
  }
  const entry = groups
    .flatMap((group) => group.children)
    .find((report) => report.to && report.to.split('?')[0] === pathname);
  return entry?.id || null;
}

/** True when the row renders inside this page instead of linking out. */
export function isInlineReport(id, groups = REPORT_GROUPS) {
  return groups.some((group) => group.children.some((r) => r.id === id && !r.to));
}

/**
 * The report to show for a requested id — the request when the org can open
 * it, otherwise the default (always visible: it needs only `reports`). Rows
 * that link out are not answers here: they have no table on this page, so a
 * `?report=` naming one falls back rather than rendering the wrong report.
 */
export function resolveReport(requestedId, isEnabled, groups = REPORT_GROUPS) {
  // Hidden legacy entries can still resolve from an existing URL, while the
  // navigation above only offers actual reports.
  const visible = groups
    .flatMap((g) => g.children)
    .filter((report) => !report.to && (!report.flag || isEnabled(report.flag)));
  const wanted = canonicalReportId(requestedId);
  return visible.some((r) => r.id === wanted) ? wanted : DEFAULT_REPORT;
}
