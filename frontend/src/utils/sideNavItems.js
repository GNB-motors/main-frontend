import {
  FileText,
  Users,
  User,
  Truck,
  Fuel,
  BookOpen,
  Navigation,
  PhoneCall,
  ClipboardList,
  Landmark,
  Settings,
  LayoutDashboard,
  FileCheck,
  ShieldAlert,
  CalendarClock,
  ReceiptText,
  Radar,
  Warehouse,
  Route,
  Bell,
  Sparkles,
  Gauge,
  MapPinned,
  Receipt,
  FileUp,
  ScrollText,
} from 'lucide-react';

/**
 * Single source of truth for the dashboard sidebar.
 *
 * Har item ke saath uski feature-flag `key` yahin define hoti hai. Sidebar.jsx
 * sirf is list ko map karke render karta hai — naya link add karna ho to bas
 * yahan ek entry add karo (aur `key` do). Sidebar code chedne ki zarurat nahi.
 *
 * `key`      -> feature-flag key. Sidebar isEnabled(key) === true hone par hi item
 *               dikhata hai. `key: null` ka matlab "hamesha dikhao" (no gating).
 * `groupId`  -> collapsible group open/close state (defaults to `key` when set).
 *
 * type 'link'    -> single NavLink.
 *                   fields: { key, to, label, icon, end? }
 * type 'group'   -> collapsible dropdown.
 *                   fields: { key?, groupId?, label, icon, children[], matchRoutes[] }
 *                   children:    [{ to, label, end?, key?, anyKey? }]
 *                   child `key` array = saare flags chahiye (AND); `anyKey` array =
 *                   koi ek flag kaafi hai (OR) — jab ek page kai purane pages ko
 *                   merge karta hai, har purane page ka flag usse khol de.
 *                   matchRoutes: routes jinpe hone par group apne aap expand rahe
 *                                (chhupe/deep routes bhi include karo).
 * type 'section' -> non-clickable heading jo neeche wale items ko group karta hai.
 *                   fields: { label }
 *                   Agar uske neeche ka koi bhi item visible nahi hai to heading
 *                   apne aap hat jaati hai (getVisibleNavItems dekho).
 *
 * `access`   -> module gate: 'erp' | 'fleet' | 'both'. Item's apna feature-flag
 *               `key` iske upar bhi lagta hai. moduleAccess.js dekho.
 *
 * `hint`     -> one plain sentence saying what the item does. The sidebar shows
 *               it as a tooltip on hover (F0.6a), so an owner never has to
 *               open a page to find out what it was for. Items with no hint
 *               are listed in frontend/REDESIGN_QUESTIONS.md.
 *
 * `hoistWhenSole` -> 'erp' | 'fleet'. Agar org ke paas sirf yahi ek module hai,
 *               to ye item apne section se nikal kar sabse upar chala jaata hai
 *               (shared Vehicles/Employees ke bhi upar) — kyunki tab wahi is
 *               org ka landing page hai. Dono module hone par ye hilta nahi.
 *
 * Order matters: ERP/CRM sabse upar hai kyunki wahi ab primary workflow hai.
 */
export const SIDE_NAV_ITEMS = [
  // Fleet-wide daily digest (added by live-map-refresh branch).
  {
    type: 'link',
    key: 'fleetIntelligence',
    access: 'fleet',
    to: '/digest',
    label: 'Daily Digest',
    icon: CalendarClock,
    hint: "Today's story: loaded and empty runs, who drove well, and what needs you.",
  },

  // Papers — every eTP, e-way bill and POD on the road, with the time left on
  // it. Koi module gate nahi: paper ka kaam dono modules me hai (ERP ke
  // consignment bhi, Fleet ke truck bhi), isliye ye har org ko dikhta hai.
  {
    type: 'link',
    key: null,
    to: '/papers',
    label: 'Papers',
    icon: ScrollText,
    hint: 'Every eTP, e-way bill and POD on the road, with the time left on it.',
  },

  // ─── Shared master data ────────────────────────────────────────────────────
  // Vehicles aur Employees dono module use karte hain, isliye ye kisi ek section
  // ke andar nahi hain — top par rehte hain aur module gate nahi lagta (sirf
  // apni feature-flag key). moduleAccess.js ka SHARED_FLAG_KEYS dekho.
  {
    type: 'group',
    key: 'vehicles',
    label: 'Vehicles',
    icon: Truck,
    hint: 'Your trucks, their papers and service.',
    children: [
      { to: '/vehicles', label: 'All Vehicles', end: true },
      { to: '/vehicles/service-intelligence', label: 'Service Intelligence' },
    ],
    matchRoutes: [
      '/vehicles',
      '/vehicles/dashboard',
      '/vehicles/add',
      '/vehicles/bulk-upload',
      '/vehicles/service-intelligence',
      '/vehicles/service-intelligence/add-service',
      '/vehicles/service-intelligence/add-repair',
    ],
  },
  // Workforce mirrors the Vehicles group: the employee directory and the RBAC
  // (User Management) screen live under one collapsible parent. Whole group is
  // gated by the `drivers` feature flag (same as both children were).
  {
    type: 'group',
    key: 'drivers',
    label: 'Workforce',
    icon: Users,
    hint: 'Drivers and staff, and who drives which truck.',
    children: [
      { to: '/drivers', label: 'Employee', end: true },
      { to: '/access-control', label: 'User Management' },
    ],
    matchRoutes: ['/drivers', '/drivers/add', '/drivers/bulk-upload', '/access-control'],
  },
  // ─── ISOCL ERP / CRM — five workspaces ─────────────────────────────────────
  // Ye list ab role ke hisaab se bani hai, feature ke hisaab se nahi: ERP ko
  // chaar log chalate hain (planning, operations, accounts, approve karne wala
  // owner) aur unme se har ek sirf apne workspace me rehta hai. Pehle yahan 11
  // top-level entries thi, jinme se har user ke liye 8 shor thi.
  //
  // Ye sirf navigation ka regroup hai — na koi route badla hai, na koi page.
  { type: 'section', label: 'ERP & CRM', access: 'erp' },
  // `end` so ERP Home is active only on exactly /erp — without it the NavLink
  // matches every /erp/* route and stays highlighted alongside the open group.
  {
    type: 'link',
    key: 'erpOperations',
    access: 'erp',
    hoistWhenSole: 'erp',
    to: '/erp',
    label: 'ERP Home',
    icon: LayoutDashboard,
    end: true,
  },
  // CRM — the customer-facing workspace. "Accounts" used to mean both customer
  // accounts AND accounting, which was the core sidebar confusion; the customer
  // side now lives here (Customers = the party master) and the money side lives
  // under "Finance" below.
  {
    type: 'group',
    groupId: 'erpCrm',
    access: 'erp',
    label: 'CRM',
    icon: PhoneCall,
    children: [
      { to: '/erp/parties', label: 'Customers', key: 'erpMasters' },
      { to: '/erp/call-tasks', label: 'Call Tasks', key: 'erpCallPlanning' },
      { to: '/erp/call-schedules', label: 'Call Schedules', key: 'erpCallPlanning' },
    ],
    matchRoutes: ['/erp/parties', '/erp/call-tasks', '/erp/call-schedules'],
  },
  // Operations — the trip pipeline (Delivery Orders / Placement / Trips are its
  // tabs) plus inbound e-Way bills, which is a CN-updation / operations task.
  {
    type: 'group',
    groupId: 'erpOperations',
    access: 'erp',
    label: 'Operations',
    icon: ClipboardList,
    children: [
      { to: '/erp/pipeline', label: 'Trip Pipeline', key: 'erpOperations' },
      { to: '/erp/inbound-ewb', label: 'Inbound e-Way Bills', key: 'erpCnUpdation' },
      { to: '/erp/trip-windows', label: 'Trip Windows', key: ['erpOperations', 'erpTripClose'] },
    ],
    matchRoutes: ['/erp/pipeline', '/erp/inbound-ewb', '/erp/trip-windows'],
  },
  // Finance — the accounting side. Renamed from the ambiguous "Accounts".
  {
    type: 'group',
    groupId: 'erpAccounts',
    access: 'erp',
    label: 'Finance',
    icon: Landmark,
    children: [
      { to: '/erp/billing', label: 'Billing & Receivables', key: 'erpBilling' },
      { to: '/erp/payables', label: 'Payables', key: 'erpAccounts' },
      { to: '/erp/accounts', label: 'Ledger', key: 'erpAccounts' },
      // GST position — the month's GST, the credit, and the cash to pay. No
      // feature flag: it ships on.
      { to: '/gst', label: 'GST Position', key: null },
    ],
    // `/erp/accounts` bina slash ke Account 360 aur voucher detail dono ko cover
    // kar leta hai (isGroupActive prefix match karta hai).
    matchRoutes: ['/erp/billing', '/erp/payables', '/erp/accounts', '/gst'],
  },
  {
    type: 'group',
    groupId: 'erpApprovals',
    access: 'erp',
    label: 'Approval Center',
    icon: FileCheck,
    // Group parent par combined badge — pehle dono queues alag links thi aur
    // dono apna count dikhati thi; collapse hone par wo count gayab na ho.
    badgeKey: 'approvalsTotal',
    children: [
      { to: '/erp/approvals', label: 'Approvals', key: 'erpApprovals' },
      { to: '/erp/bill-approvals', label: 'Bill Approvals', key: 'erpApprovals' },
    ],
    matchRoutes: ['/erp/approvals', '/erp/bill-approvals'],
  },
  {
    type: 'group',
    groupId: 'erpMasters',
    access: 'erp',
    label: 'Master Setting',
    icon: Settings,
    children: [
      { to: '/erp/rates', label: 'Rate Master', key: 'erpMasters' },
      { to: '/erp/vendors', label: 'Vendor Master', key: 'erpMasters' },
      { to: '/erp/material-compatibility', label: 'Material Compatibility', key: 'erpMasters' },
      { to: '/erp/advance-masters', label: 'Advance Masters', key: 'erpAdvances' },
      { to: '/erp/settings', label: 'ERP Settings', key: 'erpMasters' },
    ],
    matchRoutes: [
      '/erp/rates',
      '/erp/vendors',
      '/erp/material-compatibility',
      '/erp/advance-masters',
      '/erp/settings',
    ],
  },

  // ─── Fleet operations ───────────────────────────────────────────────────────
  { type: 'section', label: 'Fleet', access: 'fleet' },
  {
    type: 'link',
    access: 'fleet',
    hoistWhenSole: 'fleet',
    to: '/live-tracking',
    label: 'Track',
    icon: Radar,
    hint: 'Live map of every truck, with places, landmarks and each truck’s history.',
  },
  // Trip Operations (handoff 2026-11-29, decision A5): trips and their paperwork,
  // trucks that are down, costs and setup — the Fleet side of operations,
  // distinct from the ERP Operations group. Replaces the single "Trip" link.
  // Loads, parties, gate, documents and a trip's own P&L live inside Trip
  // details (A6); tags get no sidebar item (A10), they are managed under Setup.
  // Access follows Trips (owner, 29 Nov): whoever sees Trips sees every child,
  // so no child carries a feature-flag key (pages/TripOps/shared/tripOpsAccess.js).
  {
    type: 'group',
    groupId: 'tripOperations',
    access: 'fleet',
    label: 'Trip Operations',
    icon: Navigation,
    hint: 'Trips with their loads and papers, e-way bills, trucks that are down, and trip costs.',
    children: [
      {
        to: '/auto-trips',
        label: 'Trips',
        hint: 'Every trip: loaded runs, empty runs, plant-to-plant runs, and history.',
      },
      {
        to: '/trip-ops/eway-bills',
        label: 'E-way Bills',
        hint: 'E-way bills received for your branches, loads with no trip, and transit passes.',
      },
      {
        to: '/trip-ops/downtime',
        label: 'Vehicle Downtime',
        hint: 'Which trucks are down, why, where, and for how long.',
      },
      {
        to: '/trip-ops/costs',
        label: 'Costs',
        hint: 'Spend by trip, truck, cost head and month.',
      },
      {
        to: '/trip-ops/setup',
        label: 'Setup',
        hint: 'Rate cards, document packs and the tags your forms use.',
      },
    ],
    matchRoutes: ['/auto-trips', '/trip-ops'],
  },
  {
    type: 'link',
    key: null,
    access: 'fleet',
    to: '/alert-inbox',
    label: 'Alert Inbox',
    icon: Bell,
    hint: 'Things that need an action, in one list.',
  },
  // Intelligence — what we worked out about the fleet, good and bad, with the
  // reason for every claim. The badge counts the issues that need the owner
  // now; it disappears when there are none.
  {
    type: 'link',
    key: null,
    access: 'fleet',
    to: '/intelligence',
    label: 'Intelligence',
    icon: Sparkles,
    hint: 'Everything we worked out about your trucks and drivers, good and bad, with the reasons.',
    badgeKey: 'intelligenceActIssues',
  },
  // Built and routed but missing from the nav until now. Every built feature is
  // visible to every org (plan P7.1); a page with thin data says why.
  {
    type: 'group',
    groupId: 'drivingIntelligence',
    access: 'fleet',
    label: 'Driving & Routes',
    icon: Gauge,
    hint: 'How each driver drives, the best speed on each road and when to refuel.',
    children: [
      // Driving DNA now lives inside Intelligence (?tab=drivingDna), reachable
      // per-entity from the truck Driving tab and the driver profile too.
      {
        to: '/optimal-speed',
        label: 'Optimal Speed',
        hint: 'The speed that burns the least fuel on each road.',
      },
      {
        to: '/refuel-advisory',
        label: 'Refuel Advisory',
        hint: 'Where and when each truck should refuel.',
      },
    ],
    matchRoutes: ['/optimal-speed', '/refuel-advisory'],
  },
  {
    type: 'group',
    groupId: 'fuelManagement',
    access: 'fleet',
    label: 'Fuel Management',
    icon: Fuel,
    hint: 'Fuel, DEF and mileage for every truck.',
    children: [
      // Merges Refuel Logs, Mileage Tracking and Fuel Comparison, so any of their
      // flags opens it; the hub hides the views an org isn't entitled to.
      {
        to: '/mileage',
        label: 'Mileage',
        anyKey: ['fuelIntegrity', 'vehicleActivity', 'fuelComparison'],
        hint: 'km/L and DEF for every truck and every fill-to-fill cycle.',
      },
      /* Temporarily hidden; keep the entry to restore Fuel Integrity later.
      {
        to: '/fuel-integrity',
        label: 'Fuel Integrity',
        key: 'fuelIntegrity',
        hint: 'Checks that every litre is explained by driving.',
      },
      */
      {
        to: '/def-ledger',
        label: 'DEF Ledger',
        key: 'fuelIntegrity',
        hint: 'DEF filled and used per truck.',
      },
      // Moved from Intelligence; ungated there, so ungated here.
      { to: '/idling', label: 'Idling', hint: 'Every long idle with the engine on.' },
      { to: '/fuel-checks', label: 'Fuel checks', hint: 'Fuel that went down while parked.' },
    ],
    matchRoutes: [
      '/mileage',
      '/refuel-logs',
      '/mileage-tracking',
      '/fuel-comparison',
      // '/fuel-integrity', // Temporarily hidden.
      '/def-ledger',
      '/idling',
      '/fuel-checks',
      '/trip-management',
    ],
  },
  // Route Hub — direct link (replaces the Fleet Intelligence dropdown)
  {
    type: 'link',
    key: null,
    access: 'fleet',
    to: '/route-hub',
    label: 'Route Hub',
    icon: Route,
    hint: 'Detours, overspeed and route profit.',
  },
  // Places & Routes — the two questions a fleet owner asks about a trip:
  // "where did it go" and "what did it cost to get there". One entry, because
  // the answers live on the same tabs of the same page.
  {
    type: 'link',
    key: null,
    access: 'fleet',
    to: '/place-hub',
    label: 'Places & Routes',
    icon: MapPinned,
    hint: 'Your plants, yards and zones, with idling, fuel and route questions.',
  },
  // Performance (wave 5) was folded into the Intelligence page's Performance
  // section (Vehicles / Drivers / Leaderboards tabs); there is no separate
  // Performance entry any more.
  // ─── Compliance / Docs ──────────────────────────────────────────────────────
  // Tolls — the spend that nobody planned for. Gated on the org's `tolls`
  // flag (same gate as the page itself), and fleet-only like the other
  // fleet-money entries.
  {
    type: 'link',
    key: 'tolls',
    access: 'fleet',
    to: '/tolls',
    label: 'Tolls',
    icon: Receipt,
    hint: 'Toll crossings, what was estimated and what was billed.',
  },
  // Challans stays reachable at /challans — the page is the manual-entry
  // fallback when no provider is configured — but it is no longer an item
  // in the sidebar.
  {
    type: 'link',
    access: 'fleet',
    to: '/approvals',
    label: 'Approvals',
    icon: ReceiptText,
    hint: 'Requests waiting for your approval.',
  },
  // Yards trips start and end at. Hidden from sidebar per request.
  /*
  {
    type: 'link',
    key: null,
    access: 'fleet',
    to: '/warehouses',
    label: 'Warehouses',
    icon: Warehouse,
    hint: 'Where each truck is based.',
  },
  */
  /*
  // Fleet Intelligence surfaces (commented out: Idling Console and Hotspots removed; Route Hub displayed directly)
  {
    type: 'group',
    groupId: 'fleetIntelligence',
    key: null,
    access: 'fleet',
    label: 'Fleet Intelligence',
    icon: ShieldAlert,
    children: [
      // Dark-launch: gated on its own key, not fleetIntelligence, so it can be
      // toggled on per org independently of the rest of this group.
      { to: '/idling-console', label: 'Idling Console', key: 'idlingConsole' },
      { to: '/optimal-speed', label: 'Optimal Speed', key: 'optimalSpeed' },
      { to: '/refuel-advisory', label: 'Refuel Advisory', key: 'refuelAdvisory' },
      { to: '/driving-dna', label: 'Driving DNA', key: 'drivingDna' },
      // Route Intelligence, Deviation, Replay, Profitability and Overspeed
      // used to be five separate entries — now one card-based hub page.
      { to: '/route-hub', label: 'Route Hub', key: 'fleetIntelligence' },
    ],
    matchRoutes: [
      '/idling-console',
      '/optimal-speed',
      '/refuel-advisory',
      '/driving-dna',
      '/route-hub',
      '/route-intelligence',
      '/route-deviation',
      '/route-replay',
      '/route-profitability',
      '/overspeed',
    ],
  },
  */

  // ─── Reporting / account (low-frequency, so it sits at the bottom) ──────────
  { type: 'section', label: 'Insights' },
  {
    type: 'link',
    key: 'khataLedger',
    to: '/khata-ledger',
    label: 'Khata Ledger',
    icon: BookOpen,
    hint: 'Money in and out per party.',
  },
  {
    type: 'link',
    key: 'reports',
    to: '/reports',
    label: 'Reports',
    icon: FileText,
    hint: 'Downloadable reports.',
  },

  { type: 'section', label: 'Account' },
  // App Usage moved to the superadmin page (organization by organization).
  // Data Imports — bulk CSV upload of drivers, driver↔vehicle assignments and
  // vehicle master fields (always preview first, then apply). The backend
  // route is authorize('OWNER','MANAGER'), so the menu entry carries the same
  // gate: only an owner or a manager is shown this link.
  {
    type: 'link',
    key: null,
    roles: ['OWNER', 'MANAGER'],
    to: '/data-imports',
    label: 'Data imports',
    icon: FileUp,
    hint: 'Upload a CSV of drivers, assignments or vehicle master data — preview first, then apply.',
  },
  // Settings hub for fleet and vehicle configs
  { type: 'link', key: null, to: '/settings', label: 'Settings', icon: Settings },
  // Always visible (no feature flag) — guaranteed fallback page. Profile must
  // stay reachable for every authenticated user regardless of plan; gating it
  // can lock users out with no recovery path, so `key` stays null on purpose.
  { type: 'link', key: null, to: '/profile', label: 'Profile', icon: User },
];
