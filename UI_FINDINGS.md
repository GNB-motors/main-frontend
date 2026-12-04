# Frontend UI robustness audit — preliminary findings

**Status: incomplete.** This read-only static first pass is not a completed page-by-page audit. The requested individual behavior and design scores, full endpoint reconciliation, desktop visual checks, and fully validated top 15 remain unfinished. The inventory is a source-search guide, not a pass/fail assessment. No code or production data was changed.

**Snapshot:** frontend HEAD `1efe38a1e5c0fd3c331dde072e5104d9496fca70` equals the locally recorded `origin/fix/place-hub-routes-ui`; local branch `audit/ui-robustness-1112`. No remote fetch was performed, so “latest” is not independently verified. This is static source inspection, with no browser or network fault injection. Backend `app/app.js` mounts were inspected, but method/path reconciliation is incomplete; no endpoint compatibility claim is made. Desktop scope is 1280–1920 px.

## Ranked confirmed findings

### U01 — DEF ledger hides request failure and can claim zero vehicles need review
`frontend/src/pages/DefLedger/DefLedgerPage.jsx:73` ignores `error` from `useApi`; after a failed initial load, loading ends and `totals` is an empty object (line 82). The review KPI renders `totals.flagged ?? 0` at line 197, and line 180 can say no AdBlue bills were logged. A failed request can therefore look like a clean fleet. **Fix:** show a local error with Retry, keep unknown distinct from zero, and label stale data during refresh failure.

### U02 — ERP outstanding drops all three results when one request fails
`frontend/src/pages/ErpOutstanding/OutstandingPage.jsx:33` uses one `Promise.all` for summary, party and bills; lines 41–49 show only a transient toast then clear all three datasets. One failed request erases independent results; `err.message` can expose technical text. **Fix:** load each section independently, retain last valid data with an error marker and offer section Retry.

### U03 — ERP dashboard reports a successful refresh after requests fail
`frontend/src/pages/ErpHome/ErpHomePage.jsx:64` and `:76` catch errors without rethrowing; the queue catch sets zero counts at line 82. `refreshAll` at line 97 therefore resolves even if either request fails, and line 215 announces “Command center refreshed”; line 98 updates the timestamp before confirmation. **Fix:** report per-section failures, keep unknown counts unknown, and update the timestamp and show success only after confirmed successful requests.

### U04 — Account 360 header failure has no handled error
`frontend/src/pages/ErpAccounts/Account360Page.jsx:70` catches only the balance request; the master-record request can reject the whole promise, which has a `.finally` but no `.catch` (lines 76–84). The header stops loading without a recoverable failure message and can retain an earlier account. **Fix:** isolate account and balance states, clear or label the previous account on identity change, and provide Retry.

### U05 — Office bill list is blocked by a separate badge request
`frontend/src/pages/Approvals/OfficeBillApprovals.jsx:42` waits for both the current list and opposite-tab count; either rejection shows the list error even if the actual list succeeded. Vehicle lookup failure is silently discarded at line 25. **Fix:** fetch current list, count and vehicle lookup independently, with retry or a clear degraded label for each.

### U06 — Failed employee lookup is indistinguishable from an empty lookup
`frontend/src/pages/AccessControl/AssignedEmployeesPage.jsx:39` converts any employee-list rejection to `[]` at line 41, while assignments continue rendering. Users cannot tell missing names or options from real absence. **Fix:** keep an independent employee-lookup error and Retry; distinguish unknown identities from an empty list.

### U07 — Driving DNA prints technical error text and has no Retry
`frontend/src/pages/DrivingDna/DrivingDnaPage.jsx:18` does not take `refetch`; line 38 prints `error.message`, including possible validation or transport details, and the error branch has no retry action. This legacy route may redirect depending on the performance flag. **Fix:** map failures to safe plain language and offer Retry in the panel.

### U08 — Account statement totals turn missing values into money zero
`frontend/src/pages/ErpAccounts/Account360Page.jsx:250`, `:256`, `:262`, and `:268` pass missing opening/debit/credit/closing totals through `|| 0` to money formatters. If a response omits a total, the statement presents a real zero rather than an unknown balance. **Fix:** preserve null until rendering and show “—, total unavailable”; keep real zero distinct.

### U09 — Lazy approval routes render nothing while their chunks load
`frontend/src/components/routes/dashboardRoutes.jsx:140` and `:148` explicitly use `Suspense fallback={null}`, overriding the outer loader. Navigating to either approval route can leave a blank content area while loading. **Fix:** use a stable page-shaped loading placeholder inside the shell.

### U10 — Shared error card does not meet the plain-language and access bar
`frontend/src/components/redesign/ErrorCard.jsx:12` displays `Error <status>`, has no special 403 message, and makes Retry optional. **Fix:** map 403 to an access explanation and other errors to safe words; expose request ID as secondary support detail and require Retry where retryable.

### U11 — Bulk place naming can show a success toast when none succeeded
`frontend/src/pages/AutoTrips/AutoTripsPage.jsx:264` counts individual failures, but line 275 always calls `toast.success`, even when `named` is zero; failures are mentioned in the text but styled as success. **Fix:** use success only when all succeed, warning for partial success and error with retryable failed items when none succeed.

### U12 — Finance services can discard normalized error metadata
`frontend/src/pages/ErpAccounts/FinanceHubService.js:6` reconstructs an Error from `error.response` and `error.message`, instead of preserving the incoming typed error's status and request ID directly. This can lose metadata for errors whose axios response is absent and pass raw server or transport text onward. **Fix:** retain `ApiError` and map a safe display message at the UI boundary; keep diagnostics separate.

## Shared fix candidates

- Extend existing `src/hooks/useApi.js` and `src/errors/ApiError.js` with an agreed presentation mapping for network, 403 and session-expiry outcomes, while preserving abort, scope and last-good-data semantics. Adopt first in DEF Ledger, Outstanding, Account 360, Driving DNA, Approvals and Access Control. The interceptor intentionally scopes 401 redirects (`src/utils/axiosConfig.js:122`); decide explicitly how the owner's universal-401 rule interacts with upstream-provider 401s.
- Consolidate `src/components/cluster/EmptyState.jsx` and `src/components/Erp/EmptyState.jsx` into a common state contract with a meaningful explanation and action; reuse `src/components/redesign/ErrorCard.jsx` after U10. A `PageState` / panel wrapper should distinguish initial load, empty, error, stale data and retry. Office Bill Approvals has a contextual empty state at lines 105–117 but uses its own markup; Driving DNA and DEF Ledger use their own state treatment.
- Add a numeric formatter/component that accepts only known finite values, preserves actual zero, and takes an unavailable reason. Adopt first for DEF Ledger and Account 360; inspect other `|| 0` / `?? 0` occurrences in context before changing them, since some are legitimate local counters.
- Use independent request state for independent cards and lookup dependencies; start with Outstanding, ERP Home, Office Bill Approvals, Account 360 and Assigned Employees. Extend existing `useMutation` for pending, preserved inputs, safe validation errors and confirmed success; form-wide adoption needs further review.
- Existing primitives also include `src/components/ui/skeleton.jsx`, `src/components/cluster/PanelErrorBoundary.jsx`, and `src/errors/ErrorBoundary.jsx`. A complete adoption matrix is still required.

## Older audit recheck

The earlier `F:/gnb/frontend/main-frontend/FRONTEND_AUDIT/README.md` said there was no client route guard and only a root error boundary. Those two statements no longer hold here: `src/App.jsx` uses `RequireAuth`, and `src/components/DashboardLayout.jsx:79` wraps the routed outlet in a pathname-reset boundary. Uneven use of shared request/error handling still has concrete examples above. Earlier recommendations on CI, performance, endpoint dependencies and testing were not revalidated in this pass.

## First 15 actions

The first 12 correspond to confirmed findings; the remaining three are investigation targets, not independently confirmed defects.

1. U01 DEF ledger: handle failure and unknown values.
2. U02 Outstanding: isolate three independent reads.
3. U03 ERP dashboard: correct refresh confirmation, timestamp and queue zeros.
4. U04 Account 360: recover from header failures.
5. U05 Office approvals: decouple badge, list and vehicle lookup.
6. U06 Assigned employees: expose lookup failure.
7. U08 Account 360: preserve unknown statement totals.
8. U07 Driving DNA: safe retryable errors.
9. U11 Place naming: accurate all-failed and partial outcome.
10. U09 Approval lazy loading: visible placeholder.
11. U10 ErrorCard: safe 403 and retry contract.
12. U12 FinanceHub errors: preserve structured metadata.
13. Inspect form 400 field mapping, draft preservation and double-submit protection end to end.
14. Reconcile actual frontend method/path calls against backend mounts and child routers, including feature gates and external APIs.
15. Run desktop fault-injection and screenshots at 1280 and 1920 for loading, 401/403/500, offline, partial failures, overflow and dark mode.

## Directory inventory and source leads

This inventory covers every immediate `src/pages` directory, including non-page/test and nested-feature directories. It is **not** the requested completed per-page assessment: a directory may contain many separately routed screens, nested components, or pages imported indirectly. Routes are mechanically matched to direct lazy imports only, not complete reachability; redirects, nested imports and dynamically constructed routes need manual tracing. `not found` means the chosen entry file had no literal match, not that a state is absent. Numeric and submit columns are search leads, not verdicts. Scores are withheld until behavior and desktop appearance are checked.

“In nav: not found” means no exact route string was found in `sideNavUtils.js`; it is not proof the page is unused. Nav depends on role and feature flags. Public routes, detail pages and redirects can be reachable without a sidebar item. The main file is the first direct lazy import, otherwise the first Page file; other pages and imports need individual review.

| Page directory | Direct route candidates | In nav? | Entry / fetch / loading lead | Empty lead | Error lead | Unknown-as-0 lead | False-success / submit lead | Robustness 0–5 | Design 0–5 / reason |
|---|---|---|---|---|---|---|---|---|---|
| AccessControl | /access-control, /access-control/assigned-employees | Not found | src/pages/AccessControl/AccessControlPage.jsx; fetch not found; loading not found | not found | not found | not found | not found | Not assessed | Not assessed ? no visual check |
| AlertInbox | /alert-inbox | Not found | src/pages/AlertInbox/AlertInboxPage.jsx; fetch L21; loading L38 | L316 | L39 | L506 | not found | Not assessed | Not assessed ? no visual check |
| Approvals | /approvals | Not found | src/pages/Approvals/ApprovalsPage.jsx; fetch L25; loading not found | not found | L72 | L49 | not found | Not assessed | Not assessed ? no visual check |
| AuditTrail | organizations/:orgId/audit-trail | Not found | src/pages/AuditTrail/AuditTrailPage.jsx; fetch L48; loading L48 | L5 | L48 | not found | not found | Not assessed | Not assessed ? no visual check |
| AutoTrips | /auto-trips, /auto-trips/excursions, /auto-trips/excursions/:id, /auto-trips/approvals, /auto-trips/plans, /auto-trips/:id | Not found | src/pages/AutoTrips/AutoTripsPage.jsx; fetch L156; loading L156 | L52 | L156 | L213 | L275 | Not assessed | Not assessed ? no visual check |
| BulkUpload | No direct route found | Not found | src/pages/BulkUpload/BulkUploadProgress.jsx; fetch not found; loading L16 | not found | not found | not found | not found | Not assessed | Not assessed ? no visual check |
| Compliance | /challans | Not found | src/pages/Compliance/ChallansPage.jsx; fetch not found; loading L117 | L198 | L141 | L208 | L211 | Not assessed | Not assessed ? no visual check |
| Contact | /contact | Not found | src/pages/Contact/ContactPage.jsx; fetch not found; loading not found | not found | not found | not found | not found | Not assessed | Not assessed ? no visual check |
| DailyDigest | /digest | Not found | src/pages/DailyDigest/DailyDigestPage.jsx; fetch L19; loading not found | L14 | L48 | not found | not found | Not assessed | Not assessed ? no visual check |
| DataImports | /data-imports | Not found | src/pages/DataImports/DataImportsPage.jsx; fetch L199; loading L23 | L147 | L155 | L570 | L292 | Not assessed | Not assessed ? no visual check |
| DefLedger | /def-ledger | Not found | src/pages/DefLedger/DefLedgerPage.jsx; fetch L73; loading L16 | L282 | not found | L178 | not found | Not assessed | Not assessed ? no visual check |
| Drivers | /drivers, /drivers/add, /drivers/bulk-upload | Not found | src/pages/Drivers/DriversPage.jsx; fetch L4; loading L44 | L333 | L48 | not found | not found | Not assessed | Not assessed ? no visual check |
| DrivingDna | /driving-dna | Not found | src/pages/DrivingDna/DrivingDnaPage.jsx; fetch L18; loading L18 | not found | L18 | not found | not found | Not assessed | Not assessed ? no visual check |
| ErpAccounts | /erp/accounts, /erp/billing/bill/:docId, /erp/payables/purchase-bill/:docId, /erp/payables/supplier-invoice/:docId, /erp/accounts/voucher/:docId, /erp/accounts/:accountType/:accountId | Not found | src/pages/ErpAccounts/ErpAccountsPage.jsx; fetch not found; loading not found | not found | not found | not found | not found | Not assessed | Not assessed ? no visual check |
| ErpAdvances | /erp/advance-masters | Not found | src/pages/ErpAdvances/AdvanceMastersPage.jsx; fetch L29; loading L33 | L75 | L34 | L104 | L110 | Not assessed | Not assessed ? no visual check |
| ErpApprovals | /erp/approvals | Not found | src/pages/ErpApprovals/ApprovalsPage.jsx; fetch L69; loading L54 | not found | L77 | L129 | not found | Not assessed | Not assessed ? no visual check |
| ErpBillApprovals | /erp/bill-approvals | Not found | src/pages/ErpBillApprovals/BillApprovalsPage.jsx; fetch L40; loading L28 | L139 | L52 | L19 | L35 | Not assessed | Not assessed ? no visual check |
| ErpBilling | /erp/billing | Not found | src/pages/ErpBilling/ErpBillingPage.jsx; fetch not found; loading not found | not found | not found | not found | not found | Not assessed | Not assessed ? no visual check |
| ErpCallPlanning | /erp/call-tasks, /erp/call-schedules | Not found | src/pages/ErpCallPlanning/CallTasksPage.jsx; fetch L57; loading L46 | L39 | L59 | L94 | L96 | Not assessed | Not assessed ? no visual check |
| ErpConsignments | No direct route found | Not found | src/pages/ErpConsignments/ConsignmentsPage.jsx; fetch L46; loading L20 | L17 | L48 | not found | L119 | Not assessed | Not assessed ? no visual check |
| ErpDeliveryOrders | No direct route found | Not found | src/pages/ErpDeliveryOrders/DeliveryOrdersPage.jsx; fetch L62; loading L46 | L29 | L70 | L95 | not found | Not assessed | Not assessed ? no visual check |
| ErpFinance | No direct route found | Not found | src/pages/ErpFinance/FinancePage.jsx; fetch L56; loading not found | not found | L63 | L45 | L62 | Not assessed | Not assessed ? no visual check |
| ErpHome | /erp | Not found | src/pages/ErpHome/ErpHomePage.jsx; fetch L66; loading L7 | L224 | L68 | L124 | not found | Not assessed | Not assessed ? no visual check |
| ErpInboundEwb | /erp/inbound-ewb | Not found | src/pages/ErpInboundEwb/InboundEwbPage.jsx; fetch L58; loading L41 | not found | L60 | L110 | L47 | Not assessed | Not assessed ? no visual check |
| ErpLedger | No direct route found | Not found | src/pages/ErpLedger/LedgerPage.jsx; fetch L38; loading L23 | not found | L40 | not found | L101 | Not assessed | Not assessed ? no visual check |
| ErpMasters | /erp/parties, /erp/rates, /erp/vendors, /erp/material-compatibility, /erp/settings | Not found | src/pages/ErpMasters/PartiesPage.jsx; fetch L50; loading L47 | L21 | L48 | L133 | L160 | Not assessed | Not assessed ? no visual check |
| ErpOutstanding | No direct route found | Not found | src/pages/ErpOutstanding/OutstandingPage.jsx; fetch L34; loading L27 | L191 | L41 | not found | not found | Not assessed | Not assessed ? no visual check |
| ErpPayables | /erp/payables | Not found | src/pages/ErpPayables/ErpPayablesPage.jsx; fetch not found; loading L6 | not found | not found | not found | not found | Not assessed | Not assessed ? no visual check |
| ErpPipeline | /erp/pipeline | Not found | src/pages/ErpPipeline/ErpPipelinePage.jsx; fetch not found; loading not found | not found | not found | not found | not found | Not assessed | Not assessed ? no visual check |
| ErpPlacement | No direct route found | Not found | src/pages/ErpPlacement/PlacementBoardPage.jsx; fetch L67; loading L54 | not found | L69 | L130 | not found | Not assessed | Not assessed ? no visual check |
| ErpPods | No direct route found | Not found | src/pages/ErpPods/PodsPage.jsx; fetch L45; loading L33 | L16 | L48 | not found | L123 | Not assessed | Not assessed ? no visual check |
| ErpReceipts | No direct route found | Not found | src/pages/ErpReceipts/ReceiptsPage.jsx; fetch L52; loading L27 | not found | L64 | L183 | L104 | Not assessed | Not assessed ? no visual check |
| ErpSaleBills | No direct route found | Not found | src/pages/ErpSaleBills/SaleBillsPage.jsx; fetch L48; loading L24 | not found | L50 | L218 | L129 | Not assessed | Not assessed ? no visual check |
| ErpSupplierPayments | No direct route found | Not found | src/pages/ErpSupplierPayments/SupplierPaymentsPage.jsx; fetch L61; loading L22 | not found | L63 | L251 | L130 | Not assessed | Not assessed ? no visual check |
| ErpTrips | /erp/trips/:tripId, /erp/trip-windows | Not found | src/pages/ErpTrips/TripDetailPage.jsx; fetch L58; loading L13 | not found | L59 | not found | L79 | Not assessed | Not assessed ? no visual check |
| ErpUnloading | No direct route found | Not found | src/pages/ErpUnloading/UnloadingPage.jsx; fetch L39; loading L2 | not found | L41 | L117 | L146 | Not assessed | Not assessed ? no visual check |
| ErpVendorPayments | No direct route found | Not found | src/pages/ErpVendorPayments/VendorPaymentsPage.jsx; fetch L46; loading L27 | not found | L48 | L185 | L153 | Not assessed | Not assessed ? no visual check |
| FieldAgentFuel | No direct route found | Not found | src/pages/FieldAgentFuel/FieldAgentFuelPage.jsx; fetch L52; loading L44 | not found | L45 | not found | not found | Not assessed | Not assessed ? no visual check |
| FleetAlerts | /fleet-alerts | Not found | src/pages/FleetAlerts/FleetAlertsPage.jsx; fetch L42; loading L47 | L6 | L47 | L61 | not found | Not assessed | Not assessed ? no visual check |
| FleetCoverage | /fleet-coverage | Not found | src/pages/FleetCoverage/FleetCoveragePage.jsx; fetch L7; loading L41 | L8 | L41 | L120 | L88 | Not assessed | Not assessed ? no visual check |
| ForgotPassword | /forgot-password | Not found | src/pages/ForgotPassword/ForgotPasswordPage.jsx; fetch not found; loading not found | not found | not found | not found | not found | Not assessed | Not assessed ? no visual check |
| FuelComparison | No direct route found | Not found | src/pages/FuelComparison/FuelComparisonPage.jsx; fetch L5; loading L61 | not found | L197 | L169 | L221 | Not assessed | Not assessed ? no visual check |
| FuelIntegrity | /fuel-integrity | Not found | src/pages/FuelIntegrity/FuelIntegrityPage.jsx; fetch L15; loading L64 | not found | L70 | L347 | not found | Not assessed | Not assessed ? no visual check |
| IalertFleet | /ialert/vehicles | Not found | src/pages/IalertFleet/IalertFleetPage.jsx; fetch L13; loading L90 | L285 | L90 | not found | not found | Not assessed | Not assessed ? no visual check |
| IdlingConsole | No direct route found | Not found | src/pages/IdlingConsole/IdlingConsoleService.js; fetch L15; loading not found | L10 | not found | not found | not found | Not assessed | Not assessed ? no visual check |
| Intelligence | /intelligence | Not found | src/pages/Intelligence/IntelligencePage.jsx; fetch L189; loading L4 | not found | not found | not found | not found | Not assessed | Not assessed ? no visual check |
| KhataLedger | /khata-ledger, /khata-ledger/drivers/:id, /khata-ledger/trucks/:id | Not found | src/pages/KhataLedger/KhataLedgerPage.jsx; fetch L65; loading L49 | not found | not found | not found | not found | Not assessed | Not assessed ? no visual check |
| landing-page-v2 | /, /live-fleet-map, /vehicle-tracking, /trips, /driver-management, /fuel-and-mileage, /single-owners, /contract-fleets, /enterprise, /about, /contact-us | Not found | src/pages/landing-page-v2/LandingPageV2.jsx; fetch not found; loading not found | not found | not found | not found | not found | Not assessed | Not assessed ? no visual check |
| LiveTracking | /live-tracking | Not found | src/pages/LiveTracking/LiveTrackingPage.jsx; fetch L63; loading L82 | L113 | L85 | L269 | not found | Not assessed | Not assessed ? no visual check |
| Locations | /locations, /locations/add | Not found | src/pages/Locations/LocationPage.jsx; fetch L29; loading L20 | L174 | L45 | not found | L84 | Not assessed | Not assessed ? no visual check |
| Login | /login | Not found | src/pages/Login/LoginPage.jsx; fetch L8; loading L44 | not found | L117 | not found | L102 | Not assessed | Not assessed ? no visual check |
| Maintenance | /vehicles/service-intelligence, /vehicles/service-intelligence/add-service, /vehicles/service-intelligence/add-repair | Not found | src/pages/Maintenance/ServiceIntelligencePage.jsx; fetch L4; loading L42 | L15 | L116 | not found | L151 | Not assessed | Not assessed ? no visual check |
| Mileage | /mileage | Not found | src/pages/Mileage/MileagePage.jsx; fetch L205; loading L8 | not found | L220 | not found | not found | Not assessed | Not assessed ? no visual check |
| MileageTracking | /mileage-tracking/vehicle/:vehicleId, /mileage-tracking/new, /mileage-tracking/:id | Not found | src/pages/MileageTracking/MileageTrackingVehicleDetail.jsx; fetch L46; loading L43 | L273 | L44 | L84 | not found | Not assessed | Not assessed ? no visual check |
| Onboarding | /onboarding | Not found | src/pages/Onboarding/OnboardingPage.jsx; fetch L13; loading not found | not found | L47 | not found | not found | Not assessed | Not assessed ? no visual check |
| OptimalSpeed | /optimal-speed | Not found | src/pages/OptimalSpeed/OptimalSpeedPage.jsx; fetch L21; loading L21 | not found | L21 | L30 | not found | Not assessed | Not assessed ? no visual check |
| OwnerAlerts | /owner-alerts | Not found | src/pages/OwnerAlerts/OwnerAlertsPage.jsx; fetch L5; loading L44 | not found | L45 | L65 | not found | Not assessed | Not assessed ? no visual check |
| Performance | /performance | Not found | src/pages/Performance/PerformancePage.jsx; fetch not found; loading not found | not found | not found | not found | not found | Not assessed | Not assessed ? no visual check |
| PlaceHub | /place-hub | Not found | src/pages/PlaceHub/PlaceHubPage.jsx; fetch L421; loading L43 | L497 | L529 | L108 | not found | Not assessed | Not assessed ? no visual check |
| Profile | /profile, /vehicles, /vehicles/dashboard, /vehicles/add, /vehicles/bulk-upload | Yes: /profile | src/pages/Profile/ProfilePage.jsx; fetch not found; loading L6 | not found | not found | not found | not found | Not assessed | Not assessed ? no visual check |
| PublicTracking | /track/:token | Not found | src/pages/PublicTracking/PublicTrackingPage.jsx; fetch L87; loading L74 | not found | L74 | not found | not found | Not assessed | Not assessed ? no visual check |
| RefuelAdvisory | /refuel-advisory | Not found | src/pages/RefuelAdvisory/RefuelAdvisoryPage.jsx; fetch L39; loading L39 | not found | L39 | L72 | not found | Not assessed | Not assessed ? no visual check |
| Reports | /reports | Not found | src/pages/Reports/ReportsPage.jsx; fetch L60; loading L50 | not found | L63 | not found | not found | Not assessed | Not assessed ? no visual check |
| RouteHub | /route-hub | Not found | src/pages/RouteHub/RouteHubPage.jsx; fetch L53; loading L7 | L66 | L67 | not found | not found | Not assessed | Not assessed ? no visual check |
| RouteReplay | No direct route found | Not found | src/pages/RouteReplay/routeReplay.js; fetch not found; loading not found | not found | not found | not found | not found | Not assessed | Not assessed ? no visual check |
| Sap | No direct route found | Not found | src/pages/Sap/PlacePicker.jsx; fetch L9; loading L35 | not found | L35 | not found | not found | Not assessed | Not assessed ? no visual check |
| ServiceBill | /vehicles/service-bills | Not found | src/pages/ServiceBill/ServiceBillPage.jsx; fetch L44; loading L35 | L163 | L52 | L68 | L81 | Not assessed | Not assessed ? no visual check |
| ServiceBills | No direct route found | Not found | src/pages/ServiceBills/ServiceBillsPage.jsx; fetch L38; loading L27 | L4 | L20 | not found | L169 | Not assessed | Not assessed ? no visual check |
| Settings | /settings, /settings/fleetedge-accounts, /settings/ialert-accounts | Not found | src/pages/Settings/SettingsPage.jsx; fetch L39; loading not found | not found | not found | L42 | not found | Not assessed | Not assessed ? no visual check |
| SignUp | /admin/new-user | Not found | src/pages/SignUp/SIgnUpPage.jsx; fetch L6; loading L18 | not found | L49 | not found | L40 | Not assessed | Not assessed ? no visual check |
| Superadmin | /superadmin, add-user, feature-flags, feature-flags/:orgId, learning, organizations/:id, fleetedge-health, fleetedge-health/:orgId, rbac/permissions, rbac/roles, lemu, graph, warehouse, whatsapp-audit, receipts, support-tickets, support-tickets/:id, enquiries | Not found | src/pages/Superadmin/SuperAdminLayout.jsx; fetch not found; loading not found | not found | not found | not found | not found | Not assessed | Not assessed ? no visual check |
| Support | No direct route found | Not found | src/pages/Support/NewRequestDialog.jsx; fetch L58; loading L165 | not found | L79 | not found | L17 | Not assessed | Not assessed ? no visual check |
| tests | No direct route found | Not found | none; fetch not found; loading not found | not found | not found | not found | not found | Not assessed | Not assessed ? no visual check |
| Tolls | /tolls | Not found | src/pages/Tolls/TollsPage.jsx; fetch L48; loading L39 | L3 | L41 | L225 | not found | Not assessed | Not assessed ? no visual check |
| Trip | /trip-management, /trip-management/trip/:id, /trip/:tripId | Not found | src/pages/Trip/TripManagementPage.jsx; fetch L55; loading L34 | L54 | L76 | L73 | not found | Not assessed | Not assessed ? no visual check |
| UsageAnalytics | /usage | Not found | src/pages/UsageAnalytics/UsageAnalyticsPage.jsx; fetch L14; loading L31 | L234 | L30 | not found | not found | Not assessed | Not assessed ? no visual check |
| Vehicle360 | /vehicles/:registrationNumber | Not found | src/pages/Vehicle360/Vehicle360Page.jsx; fetch L35; loading L1 | not found | L35 | not found | not found | Not assessed | Not assessed ? no visual check |
