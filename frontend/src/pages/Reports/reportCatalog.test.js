import { describe, it, expect } from 'vitest';
import {
  DEFAULT_REPORT,
  REPORT_ALIASES,
  REPORT_GROUPS,
  activeReportId,
  canonicalReportId,
  isInlineReport,
  reportDestination,
  resolveReport,
  visibleReportGroups,
} from './reportCatalog';

const ALL_FLAGS = ['vehicleActivity', 'fuelIntegrity', 'autoTrips', 'sapV2'];
const flags = (on) => (key) => on.includes(key);
const ids = (groups) => groups.flatMap((g) => g.children.map((c) => c.id));

describe('DEFAULT_REPORT', () => {
  it('defaults to vehicle report as the first report feature', () => {
    expect(DEFAULT_REPORT).toBe('vehicle');
    expect(REPORT_GROUPS[0].children[0].id).toBe(DEFAULT_REPORT);
  });
});

describe('visibleReportGroups', () => {
  it('lists the fuel reports first, in order', () => {
    const visible = ids(visibleReportGroups(flags(ALL_FLAGS)));
    expect(visible.slice(0, 5)).toEqual([
      'vehicle',
      'mileageIntervals',
      'dieselReport',
      'adblueReport',
      'modelComparison',
    ]);
  });

  it('keeps the whole list to the eight reports that are left', () => {
    expect(ids(visibleReportGroups(flags(ALL_FLAGS)))).toEqual([
      'vehicle',
      'mileageIntervals',
      'dieselReport',
      'adblueReport',
      'modelComparison',
      'trips',
      'customReports',
      'bdReport',
    ]);
  });

  it('no longer lists a report that was folded into another', () => {
    const visible = ids(visibleReportGroups(flags(ALL_FLAGS)));
    Object.keys(REPORT_ALIASES).forEach((id) => expect(visible).not.toContain(id));
  });

  it('no longer carries the empty Tolls group', () => {
    expect(REPORT_GROUPS.map((g) => g.id)).not.toContain('tolls');
    expect(visibleReportGroups(flags(ALL_FLAGS)).map((g) => g.id)).not.toContain('tolls');
  });

  it('keeps only the genuine-report groups (module deep-links removed)', () => {
    expect(visibleReportGroups(flags(ALL_FLAGS)).map((g) => g.id)).toEqual([
      'fuel',
      'trips',
      'custom',
    ]);
  });

  it('exposes Custom Reports under the custom group', () => {
    const visible = ids(visibleReportGroups(flags(ALL_FLAGS)));
    expect(visible).toContain('customReports');
  });

  it('keeps SAP routes out of Reports navigation while preserving existing authorized URLs', () => {
    const visible = ids(visibleReportGroups(flags(['vehicleActivity', 'fuelIntegrity', 'sapV2'])));
    expect(visible).not.toContain('trips');
    expect(visible).not.toContain('laneKm');
    expect(ids(visibleReportGroups(flags(ALL_FLAGS)))).not.toContain('laneKm');
    expect(resolveReport('laneKm', flags(['sapV2']))).toBe('laneKm');
    expect(ids(visibleReportGroups(flags(['autoTrips'])))).not.toContain('laneKm');
    expect(resolveReport('laneKm', flags([]))).toBe(DEFAULT_REPORT);
  });

  it('hides the Trip Report without autoTrips (its API router is gated)', () => {
    expect(ids(visibleReportGroups(flags([])))).not.toContain('trips');
    expect(resolveReport('trips', flags([]))).toBe(DEFAULT_REPORT);
    expect(resolveReport('trips', flags(['autoTrips']))).toBe('trips');
  });

  it('hides AdBlue for an org without fuelIntegrity (its API would 404)', () => {
    const visible = ids(visibleReportGroups(flags(['vehicleActivity'])));
    expect(visible).not.toContain('adblueReport');
    expect(visible).toContain('modelComparison');
  });

  it('hides Model Comparison without vehicleActivity', () => {
    expect(ids(visibleReportGroups(flags([])))).not.toContain('modelComparison');
  });
});

describe('reportDestination', () => {
  it('returns null for a report this page renders', () => {
    expect(reportDestination('vehicle')).toBeNull();
    expect(isInlineReport('vehicle')).toBe(true);
  });

  it.each(['fuelIntegrity', 'fuelComparison', 'defLedger'])(
    'excludes the standalone Fuel Management page %s from Reports',
    (id) => {
      expect(ids(visibleReportGroups(flags(ALL_FLAGS)))).not.toContain(id);
      expect(reportDestination(id)).toBeNull();
      expect(isInlineReport(id)).toBe(false);
      expect(resolveReport(id, flags(ALL_FLAGS))).toBe(DEFAULT_REPORT);
    },
  );

  it('is null for a removed module link or a row not in the catalog', () => {
    expect(reportDestination('erpDayBook')).toBeNull();
    expect(reportDestination('routeDeviation')).toBeNull();
    expect(reportDestination('nope')).toBeNull();
  });
});

describe('activeReportId', () => {
  it('reads ?report= on the Reports hub, defaulting when absent', () => {
    expect(activeReportId('/reports', '?report=vehicle')).toBe('vehicle');
    expect(activeReportId('/reports', '')).toBe(DEFAULT_REPORT);
  });

  it.each(['/fuel-integrity', '/def-ledger', '/mileage'])(
    'does not treat %s as a report screen',
    (pathname) => {
      expect(activeReportId(pathname, '?tab=reconciliation&view=ecu')).toBeNull();
    },
  );

  it('is null away from any report screen', () => {
    expect(activeReportId('/vehicles', '')).toBeNull();
    expect(activeReportId('/erp', '')).toBeNull();
  });
});

describe('BD oil & DEF report (GF, D1)', () => {
  it('sits in the Reports catalog after the first six entries', () => {
    const visible = ids(visibleReportGroups(flags(ALL_FLAGS)));
    expect(visible).toContain('bdReport');
    expect(visible.indexOf('bdReport')).toBe(visible.indexOf('customReports') + 1);
  });

  it('renders inside the Reports hub and needs no feature flag', () => {
    expect(reportDestination('bdReport')).toBeNull();
    expect(isInlineReport('bdReport')).toBe(true);
    expect(resolveReport('bdReport', flags([]))).toBe('bdReport');
  });
});

describe('reports folded into another one', () => {
  it('an old link opens the report that took the work over', () => {
    expect(canonicalReportId('driver')).toBe('vehicle');
    expect(canonicalReportId('vehicle')).toBe('vehicle');
    expect(resolveReport('driver', flags([]))).toBe('vehicle');
    expect(resolveReport('fuelCycles', flags([]))).toBe('mileageIntervals');
    expect(resolveReport('fullTankTab', flags(ALL_FLAGS))).toBe('mileageIntervals');
    expect(resolveReport('oilAverage', flags(['autoTrips']))).toBe('trips');
    expect(resolveReport('registerMatch', flags(['autoTrips']))).toBe('trips');
    expect(resolveReport('nonBusiness', flags(['autoTrips']))).toBe('trips');
    expect(resolveReport('runningCost', flags(['autoTrips']))).toBe('trips');
  });

  it('still respects the flag of the report it lands on', () => {
    expect(resolveReport('oilAverage', flags([]))).toBe(DEFAULT_REPORT);
    expect(resolveReport('nonBusiness', flags([]))).toBe(DEFAULT_REPORT);
  });

  it('every alias points at a report that is in the catalog', () => {
    const known = REPORT_GROUPS.flatMap((g) => g.children.map((c) => c.id));
    Object.values(REPORT_ALIASES).forEach((id) => expect(known).toContain(id));
  });

  it('the rail highlights the successor for an old link', () => {
    expect(activeReportId('/reports', '?report=driver')).toBe('vehicle');
    expect(activeReportId('/reports', '?report=oilAverage')).toBe('trips');
  });
});

describe('resolveReport', () => {
  it('keeps a requested report the org can open', () => {
    expect(resolveReport('vehicle', flags([]))).toBe('vehicle');
  });

  it('falls back to the default for a hidden or unknown report', () => {
    expect(resolveReport('adblueReport', flags([]))).toBe(DEFAULT_REPORT);
    expect(resolveReport('outliers', flags([]))).toBe(DEFAULT_REPORT);
    expect(resolveReport(null, flags([]))).toBe(DEFAULT_REPORT);
  });

  it('falls back for a standalone module removed from Reports', () => {
    expect(resolveReport('fuelComparison', flags(ALL_FLAGS))).toBe(DEFAULT_REPORT);
    expect(resolveReport('defLedger', flags([]))).toBe(DEFAULT_REPORT);
  });
});
