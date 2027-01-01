import {
  Boxes,
  ChartNoAxesCombined,
  CircleCheck,
  Fuel,
  Gauge,
  ListChecks,
  MapPin,
  ReceiptText,
  Scale,
  Truck,
} from 'lucide-react';

/**
 * Which hub surfaces a viewer gets: each view follows the gate of the
 * endpoint it reads, so it is never shown just to 404/403. Most fuel reads are
 * OWNER/MANAGER only; the fill list is open to any signed-in user.
 */
export function hubAccess(canAccess, role) {
  const manages = ['OWNER', 'MANAGER'].includes(role);
  const integrity = canAccess('fuelIntegrity') && manages; // pump-ledger
  const ecu = canAccess('fuelComparison') && manages; // /api/extension comparisons
  const mileage = canAccess('vehicleActivity'); // model-comparison
  return {
    tabs: {
      live: true,
      mileage: mileage,
    },
    views: {
      live: ['stream', integrity && 'pumps', ecu && 'ecu', !mileage && 'completed'].filter(Boolean),
      mileage: [
        'vehicles',
        'completed',
        // Hidden for now (2026-12-19): Reconciled cycles + Fleet breakdown read thin,
        // badly covered data; By model is already in By truck's chart view.
        // Old ?view= links fall back to By truck. Restore by uncommenting here
        // and in SUBVIEWS below.
        // 'fleet',
        // 'cycles',
        // 'models',
        canAccess('fuelModel') && manages && 'expected',
      ].filter(Boolean),
    },
    fleetMileage: mileage,
    manages, // the owner and manager reads, such as /api/fleet-view/mileage/telematics
    fuelCycles: canAccess('autoTrips') && manages, // /api/reports/fuel-cycles
    editBills: mileage && manages, // PUT/DELETE /api/mileage/fuel-log/:id
  };
}

// URL keys stay as they were so old links and redirects keep landing here.
export const TABS = [
  { key: 'mileage', label: 'Mileage', icon: Gauge },
  { key: 'live', label: 'Fills', icon: Fuel },
];

export const VIEW_ICONS = {
  stream: ReceiptText,
  pumps: MapPin,
  ecu: Scale,
  vehicles: Truck,
  completed: CircleCheck,
  cycles: ListChecks,
  fleet: ChartNoAxesCombined,
  models: Boxes,
  expected: Gauge,
};

const COMPLETED = { key: 'completed', label: 'Full tank to full tank', search: 'Truck number' };

const SUBVIEWS = {
  live: {
    param: 'subtab',
    options: [
      { key: 'stream', label: 'Fill records', search: 'Truck, driver, phone or pump' },
      { key: 'pumps', label: 'Pump ledger', search: 'Pump or highway' },
      { key: 'ecu', label: 'Bill vs engine' },
    ],
  },
  mileage: {
    param: 'view',
    options: [
      { key: 'vehicles', label: 'By truck', search: 'Truck number' },
      COMPLETED,
      // Hidden for now, see hubAccess above.
      // { key: 'cycles', label: 'Reconciled cycles', search: 'Truck number' },
      // { key: 'fleet', label: 'Fleet breakdown' },
      // { key: 'models', label: 'By model' },
      { key: 'expected', label: 'Used vs expected' },
    ],
  },
};

/** These views fill the summary cards from their own request. */
export const VIEWS_WITH_OWN_KPIS = ['pumps', 'ecu', 'fleet', 'models'];

/** Addresses from before the hub: which ones are old, and where they point now. */
export function oldLinks(params, requestedTab) {
  const view = params.get('view');
  return {
    // `?subtab=completed`, with or without `tab=live` (Fills used to be the default).
    completed: (params.get('tab') || 'live') === 'live' && params.get('subtab') === 'completed',
    performance: requestedTab === 'performance',
    checks: requestedTab === 'reconciliation',
    checkView: view,
    fillView: ['pumps', 'ecu'].includes(view) ? view : 'stream',
  };
}

/** The address and the viewer's rights, turned into the tab and view to show. */
export function hubView(params, access) {
  // The hub opens on Mileage; viewers without Mileage access get Fills.
  const defaultTab = access.tabs.mileage ? 'mileage' : 'live';
  const requestedTab = params.get('tab') || defaultTab;
  const old = oldLinks(params, requestedTab);
  const target = old.checks ? 'live' : old.completed || old.performance ? 'mileage' : requestedTab;
  const activeTab = access.tabs[target] ? target : defaultTab;
  const { param, options } = SUBVIEWS[activeTab];
  const all = activeTab === 'live' && !access.tabs.mileage ? [...options, COMPLETED] : options;
  const allowed = all.filter((option) => access.views[activeTab].includes(option.key));
  const requested = old.checks
    ? old.fillView
    : old.completed && activeTab === 'mileage'
      ? 'completed'
      : params.get(param);
  const active = allowed.find((option) => option.key === requested) || allowed[0];
  return { activeTab, views: allowed, view: active.key, searchHint: active.search, old };
}
