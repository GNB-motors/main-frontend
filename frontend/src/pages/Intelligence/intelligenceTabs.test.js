import { describe, it, expect } from 'vitest';
import {
  INTELLIGENCE_SECTIONS,
  INTELLIGENCE_TABS,
  INSTANCE_TABS,
  MOVED_TABS,
  hiddenReason,
  movedTabDestination,
  resolveIntelligenceTab,
  sectionOfTab,
  viewLabel,
  visibleViews,
} from './intelligenceTabs';

describe('the Intelligence tabs', () => {
  it('has the tabs the spec asks for, in order', () => {
    expect(INTELLIGENCE_TABS.map((tab) => tab.id)).toEqual([
      'issues',
      'coverage',
      'vehicles',
      'drivers',
      'drivingDna',
      'runs',
      'idling',
      'cruise',
      'overspeed',
      'mileage',
      'fuel',
      'detours',
      'places',
      'perfVehicles',
      'perfDrivers',
      'leaderboards',
    ]);
  });

  it('gives every tab an icon and a hint', () => {
    INTELLIGENCE_TABS.forEach((tab) => {
      expect(tab.icon).toBeTruthy();
      expect(tab.hint).toBeTruthy();
    });
  });

  it('gives no two views the same name', () => {
    const labels = INTELLIGENCE_TABS.map((tab) => viewLabel(tab.id));
    expect(new Set(labels).size).toBe(labels.length);
    expect(viewLabel('vehicles')).toBe('Truck scorecards');
    expect(viewLabel('perfVehicles')).toBe('Truck measurements');
    expect(viewLabel('perfDrivers')).toBe('Driver measurements');
  });

  it('promises driver scores only when a driver has one', () => {
    expect(viewLabel('drivers')).toBe('Driver records');
    expect(viewLabel('drivers', { driverScores: false })).toBe('Driver records');
    expect(viewLabel('drivers', { driverScores: true })).toBe('Driver scorecards');
  });

  it('leaves out a view that has nothing for the fleet, but never the open one', () => {
    const driving = sectionOfTab('overspeed');
    const views = { hidden: [{ id: 'cruise', why: 'No truck sends engine data.' }] };
    expect(visibleViews(driving, 'overspeed', views)).toEqual(['overspeed', 'detours', 'mileage']);
    expect(visibleViews(driving, 'cruise', views)).toEqual(driving.tabs);
    expect(hiddenReason('cruise', views)).toBe('No truck sends engine data.');
    // An older API that does not say: everything stays.
    expect(visibleViews(driving, 'overspeed', null)).toEqual(driving.tabs);
  });

  it('puts every tab in exactly one section or on its own page, so none is dropped', () => {
    const placed = [
      ...INTELLIGENCE_SECTIONS.flatMap((section) => section.tabs),
      ...Object.keys(MOVED_TABS),
    ];
    expect([...placed].sort()).toEqual(INTELLIGENCE_TABS.map((tab) => tab.id).sort());
    expect(new Set(placed).size).toBe(placed.length);
    expect(sectionOfTab('overspeed').id).toBe('driving');
    expect(sectionOfTab('mileage').id).toBe('driving');
    expect(sectionOfTab('perfVehicles').id).toBe('trucks');
    expect(sectionOfTab('leaderboards').id).toBe('drivers');
    expect(sectionOfTab('nope').id).toBe('needs');
  });

  it('sends links to the moved tabs to their Fuel Management pages with every filter', () => {
    const at = (query) => movedTabDestination(new URLSearchParams(query));
    expect(
      at('tab=idling&vehicle=WB11S6162&from=2026-11-23&to=2026-11-23&idleSubview=instances'),
    ).toBe('/idling?vehicle=WB11S6162&from=2026-11-23&to=2026-11-23&idleSubview=instances');
    expect(at('tab=fuel&fuelView=drain')).toBe('/fuel-checks?fuelView=drain');
    expect(at('tab=mileage')).toBeNull();
    expect(at('tab=overspeed')).toBeNull();
  });

  it('maps the instance tabs to the kinds the API knows', () => {
    expect(INSTANCE_TABS).toEqual({
      idling: 'idle',
      cruise: 'cruise',
      overspeed: 'overspeed',
      fuel: 'fuel_unexplained',
      detours: 'detour',
    });
  });
});

describe('resolveIntelligenceTab', () => {
  it('keeps a tab the URL asked for', () => {
    expect(resolveIntelligenceTab('mileage')).toBe('mileage');
  });

  it('always lands on Needs attention when the URL names no tab', () => {
    // A fixed landing, so the first screen is the same every visit instead of
    // flipping between Issues and the trucks with the open-issue count.
    expect(resolveIntelligenceTab(null)).toBe('issues');
    expect(resolveIntelligenceTab(undefined)).toBe('issues');
  });

  it('never lands on a tab that does not exist', () => {
    expect(INTELLIGENCE_TABS.some((tab) => tab.id === resolveIntelligenceTab('nope'))).toBe(true);
  });
});
