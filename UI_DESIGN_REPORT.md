# Desktop design and UX report

Reviewed 12 November 2026 against the supplied frontend and backend checkouts. This is a source-code design review, not a live, authenticated desktop walkthrough: actual visual balance, real data, permissions, keyboard use and first-time comprehension still need observation with users. Scores below are provisional, not measurements. No production state was inspected. The separate robustness review covers loading, errors, empty results and unknown values in depth; this report mentions them where they affect a proposed design.

## Executive summary: ten problems to fix first

1. Driver intelligence still requires the owner to translate scores and event counts into a coaching conversation and a likely outcome.
2. Places gives too much of the working area to the map and too little to finding and managing a place; creating one needs an explicit lesson.
3. The same driver story is split across Intelligence, Driving DNA, Performance, Idling and Optimal Speed, with different names and routes.
4. A grade without its ingredients, coverage and time window can be mistaken for a complete judgement of a driver.
5. Estimated fuel or mileage improvement can be mistaken for a measured loss or a promise unless assumptions and missing inputs are visible.
6. Trips, planned trips, deviations and approvals ask related operational questions in different workspaces; the next action needs to follow the trip.
7. Fuel and mileage screens use several concepts and drill-downs; an owner needs one clear answer about consumption, unexplained differences and the next check.
8. Map-heavy workspaces need a persistent, usable list and a clear selected item, rather than making users hunt for controls or markers.
9. ERP hubs consolidate many workflows but the names and tabs still require users to know internal process terminology before acting.
10. Headers, action placement, filters, score presentation and information density vary across pages, increasing the cost of learning each screen.

## Ranked findings and proposed solutions

Effort is indicative frontend effort including design and integration; backend dependencies are called out separately. Impact is the likely effect on daily work, not a measured result. Paths below are relative to `frontend/`, unless prefixed `backend/` (the supplied backend checkout).

### 1. Turn driver events into a coaching outcome — L, high impact

**Now.** Intelligence has period event counts and recorded fuel estimates (`src/pages/Intelligence/DrivingPeriodRead.jsx:47`, `:67`); Performance lists DNA score, harsh events per 100 km and idle share (`src/pages/Performance/DriversTab.jsx`, columns near the top); driver briefing already handles unavailable scores (`src/pages/Intelligence/DriverCardsBriefing.jsx:5`). These are useful pieces, but a user must assemble them into a specific action. Driving DNA is an existing vehicle behaviour score, not automatically a driver verdict (`backend/app/modules/drivingDna/drivingDna.routes.js:26`). The older URL may redirect to Performance when its flag is enabled (`src/components/routes/dashboardRoutes.jsx:106`). IdlingConsole has a service but no separate page component; its URL redirects to Intelligence (`dashboardRoutes.jsx:96`). Optimal Speed exists separately (`src/pages/OptimalSpeed/OptimalSpeedPage.jsx:35`).

**Design.** Make Performance → Drivers the coaching home, with links from Intelligence, idling and Optimal Speed that carry the selected dates and driver. Above the list, say “Who needs coaching and why?” and show coverage, then rank by a selectable concern, not a punitive default. Each row: driver, assigned truck(s), grade and coverage, top two observations, estimated avoidable litres/₹ only when supportable, and **Open coaching**. Clicking opens a right-hand detail drawer:

```text
Driver X   Truck WB…   1–30 Nov   Grade B  74/100   [How calculated]
Focus: smoother acceleration        Next: discuss three recorded examples
Harsh acceleration   5 per 100 km   Fuel saving —   [See events]
Clutch riding        Not established; sensor evidence unavailable
Idling               12.4 L estimated burn, ₹1,100 in this window
Possible reduction   — L/month       [What is needed to estimate?]
Mileage              4.1 km/L observed → — projected
[Open vehicle]  [Review evidence]  [Record coaching note, if supported]
```

This is an illustrative layout, not real data or a claim that these inputs exist for a particular driver. Group events as observations, explain a practical action, and preserve evidence links. Do not turn an association into an accusation. A driver can change trucks and trucks can change drivers: only attribute a time interval when assignment is unambiguous and overlapping. Show unassigned or shared intervals separately; never split a whole event arbitrarily. The backend explicitly guards this issue (`backend/app/modules/intelligence/instances.service.js:73`).

**Data and honest calculations.**

| Need | What the checked code provides | Gap / design rule |
|---|---|---|
| Events and score | `GET /api/intelligence/instances`, `/api/intelligence/report-cards` (`IntelligenceService.js:103`); `/api/performance/drivers`, `/drivers/:driverId`, `/vehicles/:vehicleId` (`backend/app/modules/performance/performance.routes.js:271`); `/api/driving-dna` (`DrivingDnaService.js:15`). Performance exposes harsh rate and idle share, and DNA contains score ingredients. | Check returned coverage and driver-to-vehicle assignment for the exact window. Existing vehicle scores are not automatically a valid driver grade. |
| Idle litres and ₹ | `/api/idling-console/live`, `/history`, `/summary`; `IdleEvent` stores litres, rupees and the rate (`backend/app/modules/idlingConsole/idlingConsole.model.js:71`); summary prices known segments using each truck's measured idle rate (`idlingConsole.routes.js:102`, `idlingConsole.service.js:73`). | Estimated burn, not necessarily avoidable fuel. Unknown rate stays `—`; do not use the optional fleet peer upper-bound as this driver's estimate. Segment and price provenance and attribution need to be retained. |
| Vehicle mileage baseline | `/api/performance/vehicles/:vehicleId` describes efficiency drift against the truck's own 12-week baseline (`performance.routes.js:124`); period truck mileage is read from `/api/fleet-view/mileage` (`IntelligenceService.js:124`). | A baseline is not a demonstrated behaviour-specific counterfactual. Verify dates, quality, load, route and sufficient comparable windows before use. |
| Per-event fuel | Intelligence's period read can display a recorded fuel estimate (`DrivingPeriodRead.jsx:74`). | The reviewed paths do not establish validated **incremental avoidable litres per harsh acceleration/brake or clutch event**. Event-associated fuel is not necessarily fuel caused by the event. Confirm raw field semantics and a validated causal or calibrated model before showing a saving. Clutch-riding detection was not established in the checked paths; show `—`, not an inferred diagnosis. |
| Speed scenario | `/api/optimal-speed` returns each vehicle's own history-based speed profile and potential savings (`backend/app/modules/optimalSpeed/optimalSpeed.model.js:49`; calculation `optimalSpeed.service.js:140–169`). | Observational scenario, not proof that speed caused the difference, and not necessarily the driver's saving. Do not recommend unsafe speeds or override speed limits, traffic or road conditions. |

For idling, report observed-window estimated burn = attributable eligible idle hours × that **vehicle's** measured idle L/hour; ₹ = litres × disclosed applicable price. A scenario of avoidable fuel additionally requires a realistic, documented reducible share and should be labelled “if reduced by X%”; absent a defensible share show `—`. Monthly projection requires a representative observed period and explicit scaling, not an automatic extrapolation from a partial window. For projected mileage use the same matched distance and fuel window: `projected km/L = distance / (actual fuel − estimated avoidable fuel)` only when both are known, positive and the saving is valid and less than fuel. Combine only non-overlapping, independently supported effects; otherwise show individual scenarios, not an additive total. Provide baseline, dates, distance, sample count, assumptions, confidence and why a value is unavailable. A worked example, labelled hypothetical: 4,000 km / 1,000 L = 4.0 km/L; a defensible scenario of 50 L saved gives 4,000 / 950 = 4.21 km/L. This example does not justify a 50 L claim.

**Grade.** Reuse `GradePill` and the existing score breakdown where its meaning matches. Propose a versioned 0–100 score with A–E bands shown alongside the number, based on explicitly weighted, normalised components such as safe driving, excess idling and speed, each with observed distance/time and data coverage. Backend/product owners must validate thresholds, weights, minimum exposure and route/load fairness before release. Show each available component and its contribution, the scoring version and missing signals; do not silently treat missing as perfect or zero. Below the minimum coverage show “Not enough data” and no grade. Avoid a single fleet-wide comparison that penalises a driver for difficult routes or vehicle condition.

**Future parts.** Add stable issue metadata: issue type, part category, evidence, vehicle, interval, and optional later 3D anchor ID. Suggested associations: acceleration/idling → engine; confirmed clutch signal → clutch; harsh braking → brakes; verified tyre issue → tyres. An association means “relevant to”, not proof of damage. Leave space in the drawer for a future interactive part view; do not build a 3D model now.

**States.** Keep identity and selected dates visible while loading; explain no assigned driver versus no detected events; retain known results with a retry on partial failure; `—` and a reason for unsupported components or savings. Backend work: scoped, interval-aware attribution; validated event/part signals, model provenance, exposure and score contract. No backend endpoint was exercised live.

### 2. Make Places a workspace with a teachable creation flow — L, high impact

**Now.** The Add place menu already offers types (`src/pages/PlaceHub/page/AddMenu.jsx:20`), the place search exists (`panels/PlacesPanel.jsx:171`), and the stylesheet includes a 300px panel (`PlaceHub.css:311`). The existing type definitions explain warehouse, zone and fuel hotspot (`model/placeDraft.js:3`). This is not a missing button; the owner reports that the corner list/controls are irritating, and the code makes the choices dependent on knowing the distinction. The exact visual severity needs live desktop confirmation.

**Design.** Use the full content width: header and primary **Add place** at top; below, a 360–420px resizable, persistent list on the left with search, type/status filters and result count; map fills the centre. Clicking a list item or marker selects the same row, fits the area without obscuring it and opens a 360–420px detail panel on the right. On narrower desktop widths replace the detail panel with an overlay, retaining the list and a clearly visible close button. List rows show name, type and review status; details expose edit, visits and relevant links. Keep map controls and legend in one labelled strip, not over list content. Keyboard focus follows selected item; Escape closes the detail.

```text
Places  | Search address…                       [How to add] [ + Add place ]
[Places | Review | Routes]  Filters: type, status
+-------------------------+-----------------------------+--------------------+
| Search places           |                             | Selected place     |
| Yard A          Yard    |         MAP + outline       | Name, type, area   |
| Depot B         Zone    |                             | [Edit] [Visits]    |
| ...                     |   zoom, layers, legend      |                    |
+-------------------------+-----------------------------+--------------------+
```

**First-run steps:** (1) Click **Add place**. (2) Choose **Warehouse / yard** for trip start/end, **Geofence zone** for entry/exit, or **Fuel risk hotspot** where enabled; show one sentence and example for each. (3) Search an address or click the map to place the centre. (4) Name it and choose a circle radius; for a zone optionally draw and close a boundary. (5) Review the outlined area, address and type-specific alert switches; explain that a zone may affect idling classification. (6) Click **Save place**, confirm success and select the new place in the list. Offer **Cancel** and warn before discarding an unsaved draft. Show the same short guide on first empty visit and via **How to add** thereafter. Explicitly distinguish a manually created place from a proposed place that needs review. Do not create or merge anything as part of this report.

**Data/components.** Reuse `PlaceHubMap`, `PlacesPanel`, `PlaceHubDrawer`, AddMenu and draft validation; `PlaceHubService.js:42` reads warehouse/zone/site stores and existing writes should stay with their respective APIs. Preserve permissions, feature gates and geometry limits from `placeDraft.js`; validate duplicates and show existing nearby places before save without automatically merging. Loading: keep map/list geometry stable. Empty: show creation guide. Error: preserve draft and allow retry. Unknown address: allow a verified coordinate and label address unavailable. A failed map must not destroy the list or draft.

### 3. Unify driver journeys and explain the available sections — M, high impact

**Now.** Routes include Intelligence, Optimal Speed, Driving DNA and feature-gated Performance, with conditional redirects (`src/components/routes/dashboardRoutes.jsx:100–130`); the idling URL redirects to an Intelligence tab. These cross-links make a common mental model necessary. **Solution:** give Performance the driver and vehicle coaching task; Intelligence answers “what needs attention now?”, while an event log is evidence behind a coaching card. Add a consistent “Driver coaching” link from idle and speed views, carrying period and selected entity. Put a short explanation under each title and mark feature-gated/unavailable sections with a reason. Reuse existing routing and filters; never imply all views cover the same period. On load preserve selection; on no matching assignments explain what to connect; on error keep the current page and provide retry; unknown grades stay `—`. No new endpoint is required for navigation, but shared scoped links and attribution depend on finding 1.

### 4. Make trip decisions follow the trip — L, high impact

**Now.** Trips, planned trips, deviations and movement approvals have separate page entries (`src/pages/AutoTrips/AutoTripsPage.jsx:438`, `TripPlansPage.jsx:59`, `ExcursionsPage.jsx:97`, `MovementApprovalsPage.jsx:169`). **Solution:** a Trips header should answer “what needs my attention?” with distinct counts for active, needs answer and planned, and a primary **Create trip**. In a selected trip, a compact timeline contains stops, deviations, questions and approvals, each with its next safe action and evidence; preserve deep links and manual decisions. Reuse trip timeline, status and existing services (`AutoTripsService.js`), with clear labels for planned versus observed. Loading shows the chosen trip shell; empty queues explain how a trip enters; failures keep reviewed evidence visible with retry; unknown arrival/time displays `—`. Do not silently alter or close trips. Shared component work should be scheduled before the independent page batches below.

### 5. Explain diesel and mileage as a decision, not a set of numbers — L, high impact

**Now.** The main page calls itself “Diesel & Mileage” (`src/pages/Mileage/MileagePage.jsx:255`), while separate vehicle and interval audit pages exist (`src/pages/MileageTracking/MileageIntervalDetailPage.jsx:72`). **Solution:** lead with window, truck coverage, measured consumption and “needs review”; give each discrepancy a single sentence and a **Review evidence** action to the relevant vehicle/interval. Follow with bills, tank/ECU evidence and mileage, labelling their sources and time windows. Reuse existing mileage services and interval detail; distinguish observed consumption, reconciliation difference and estimate, and do not call an unexplained difference theft. Loading retains filters; empty explains which data is needed; failure names the affected source and retry; unsupported values show `—`. Build on the separate robustness review for numeric handling.

### 6. Make map/list selections consistent — M, high impact

**Now.** Fuel risk has its own map sidebar, source controls and selected card (`src/pages/Intelligence/FuelRiskTab.jsx:216`, `:220`, `:326`); Places and Live Tracking are separate map workspaces (`src/pages/PlaceHub/PlaceHubPage.jsx`, `src/pages/LiveTracking/LiveTrackingPage.jsx`). **Solution:** adopt the shared map/list pattern from finding 2, with persistent search, legend, selected-row highlight and a detail panel that never hides its selection. Offer list-only mode for dense locations, fit selected item and an explicit back-to-fleet control. Reuse each page's existing map and data services, not a forced shared map implementation. Per-layer loading/error messages belong by the layer toggle; an empty filtered list offers clear filters; missing coordinates show in the list with “location unavailable”.

### 7. Give the inbox and approvals a clear next action — M, high impact

**Now.** Alert Inbox and Approvals have separate page headers (`src/pages/AlertInbox/AlertInboxPage.jsx:170`, `src/pages/Approvals/ApprovalsPage.jsx:104`); legacy approvals route into tabs (`src/components/routes/dashboardRoutes.jsx:156`). **Solution:** start each with “Needs your decision”, filter chips for type and age, then a table with what happened, entity, amount if applicable, time, status and **Review**. Detail shows evidence and an explicit approve/reject or investigate action, confirmation for consequential decisions, and a visible record of the outcome. Keep alert acknowledgement distinct from financial approval. Use the existing inbox and approvals services; no new endpoint assumed. Loading retains queue structure; empty says all caught up or no results for filters; errors allow retry; an unknown amount is `—` and does not become an approval recommendation.

### 8. Teach ERP workflows in the user's words — L, high impact

**Now.** Operations Pipeline, Billing, Payables and Accounts aggregate many older routes (`src/components/routes/erpRoutes.jsx`, routes near `/erp/pipeline`); each has its own broad title (`src/pages/ErpPipeline/ErpPipelinePage.jsx:26`, `ErpBilling/ErpBillingPage.jsx:26`, `ErpPayables/ErpPayablesPage.jsx:26`, `ErpAccounts/ErpAccountsPage.jsx:32`). **Solution:** add a one-line purpose and a prominent task-oriented entry for each: “Move an order through placement and trip”, “Create or follow a customer bill”, “Review supplier bills and payments”, “Find an account or voucher”. Within each, expose stages with counts and a “next step” on each row; put glossary expansions next to first use of abbreviations such as POD (proof of delivery) and EWB (electronic waybill). Reuse `PageShell` and existing hub services/tabs; do not invent account totals or write actions. Show stage-specific loading, an example-led empty state, retry for a failed source and `—` where status or amount is unknown. Test with an operator who has never used the ERP before.

### 9. Establish a shared desktop visual language — M, high impact

**Now.** Page header implementations vary: shared `PageHeader` in Access Control (`src/pages/AccessControl/AccessControlPage.jsx:29`), custom `h1` in Intelligence (`src/pages/Intelligence/IntelligencePage.jsx:209`) and Trips (`src/pages/AutoTrips/AutoTripsPage.jsx:438`), and `PageShell` in ERP. **Solution:** one header anatomy: breadcrumb, plain title and one-line question, right-aligned primary action, then date/entity filters. Establish consistent 8px spacing steps, readable body type, clear 24–28px titles, restrained status colours with text and icons, tabular numerals and a predictable table density switch. Provide visible focus, adequate contrast and do not encode severity by colour alone. Shared components consume existing data; no endpoint required. Loading/empty/error treatments must preserve the same header and primary action where safe; unknown values remain `—`. Apply incrementally, not a disruptive all-page reskin.

### 10. Make speed advice explain its basis and safe next step — M, medium impact

**Now.** Optimal Speed is a separate page (`src/pages/OptimalSpeed/OptimalSpeedPage.jsx:35`) backed by a vehicle-history model (`src/pages/OptimalSpeed/OptimalSpeedService.js:14`). **Solution:** per truck, show observed window, sample count, observed efficient average-speed band, current km/L, scenario litres and assumptions; link to vehicle and driver coaching only for confirmed assignments. Explain that this is a historical correlation affected by route, traffic and load, not an instruction to maintain a particular speed. Review alongside posted limits and road conditions. Use `/api/optimal-speed`; show `—` when model inputs are insufficient, no claim when no profile exists, retry if the request fails, and a stable loading card. Do not aggregate it with other savings without overlap analysis.

### 11. Make fleet and vehicle detail answer “what should I do?” — M, medium impact

**Now.** Vehicles, vehicle documents, service intelligence and Vehicle 360 have separate entries (`src/pages/Profile/VehiclesPage.jsx:235`, `VehicleDashboardPage.jsx:225`, `src/pages/Maintenance/ServiceIntelligencePage.jsx:287`, `dashboardRoutes.jsx:130`). **Solution:** a vehicle overview starts with registration, current state and last update, then ranked next actions (service, documents, fuel, trip), followed by evidence tabs. Each card links to the existing specialist page and carries the vehicle and window. Use existing vehicle/maintenance APIs; no fabricated next action from missing dates. Skeleton preserves vehicle identity; empty explains prerequisites; a failed source is isolated; unknown status is `—`.

### 12. Reduce setup and administration uncertainty — M, medium impact

**Now.** Employees, access control and data imports have separate surfaces (`src/pages/Drivers/DriversPage.jsx:241`, `src/pages/AccessControl/AccessControlPage.jsx:29`, `src/pages/DataImports/DataImportsPage.jsx:333`); onboarding calls itself setup progress (`src/pages/Onboarding/OnboardingPage.jsx:155`). **Solution:** make setup a checklist with owner, status, why it matters and an action: connect fleet source, add vehicles, add employees and assign access, check data coverage. Link each item directly to its existing page; explain permission changes before save. Existing setup/employee/import services supply status; avoid presenting unverified setup as complete. Loading keeps steps visible; empty offers first action; errors keep entered form data and retry; unknown connection health says “Not checked”.

## Provisional per-page design scorecard

Scale: 0 unusable, 1 major barriers, 2 significant uncertainty, 3 workable with friction, 4 clear, 5 exemplary. These are **source-based hypotheses**, not visual acceptance or tested user scores. Rows are page families and their named subpages; unlisted routed or legacy pages are **not individually reviewed or scored**. A complete “every page” desktop judgement requires a live walkthrough with representative roles and data.

| Page / family | Score | Reason and proposed finding |
|---|---:|---|
| Intelligence (issues, events, idling, report cards) | 2.5 | Useful evidence and briefings, but turning them into a specific coaching outcome takes work; 1, 3, 6. |
| Driving DNA | 2.5 | Grade exists but vehicle versus driver meaning and next step need explanation; 1, 3. |
| Performance (drivers, vehicles, leaderboard) | 3 | Exposes score, harsh rate and idle share; make component coverage and action prominent; 1, 3. |
| Idling | 2.5 | Has cost evidence but needs attributable, actionable coaching with honest unknowns; 1, 3. |
| Optimal Speed | 2.5 | Has per-truck opportunity but model and safety context need to travel with it; 1, 10. |
| Place Hub | 2 | Owner reports awkward corner controls and unclear creation; source shows existing add menu and narrow panel; 2, 6. |
| Trips / detail / plans / deviations / movement approvals | 3 | Separate specialised pages need one clear thread and next action; 4. |
| Diesel & Mileage / interval / vehicle detail | 3 | Deep evidence is useful but cross-source interpretation and next check need a clearer lead; 5. |
| Fuel Integrity | 3 | Dedicated investigation surface; align source, decision and evidence hierarchy; 5. |
| Live Tracking | 3 | Rich map needs consistent list selection and detail context; 6. |
| Alert Inbox / Approvals | 3 | Consolidation exists; surface decision and evidence consistently; 7. |
| ERP Pipeline / Billing / Payables / Accounts | 3 | Hubs group work but broad names and specialist terms need task guidance; 8. |
| Vehicles / vehicle documents / Vehicle 360 / service intelligence | 3 | Rich, distributed details need a common next-action summary; 11. |
| Employees / Access Control / Data Imports / Onboarding | 3 | Separate setup surfaces need a shared progress journey; 12. |
| Settings / connected accounts | 3 | Needs the same purpose, action and connection-health language; 9, 12. |
| Reports / custom reports | 3 | Use common question-led header, scope and source labels; 9. |
| Route Hub / route replay | 3 | Apply common map, selected route and evidence context; 6, 9. |
| DEF ledger / Refuel Advisory / Tolls | 3 | Specialist names need a plain-language purpose and source/window beside decisions; 9. |
| Fleet Coverage / App Usage | 3 | Clarify what coverage or usage measures, its window and the next useful action; 9, 12. |
| Challans / service bills | 3 | Put due/review action ahead of the record list and link evidence; 7, 9. |
| Khata ledger / driver and vehicle detail | 3 | Lead with whose balance and period, then transactions and evidence; 8, 9. |

## Shared building blocks

- **Page header:** title phrased in user language, one-line purpose, breadcrumb, one primary action and explicit date/entity scope. Shared keyboard focus and alignment.
- **KPI tile:** value plus unit, period, source and coverage, optional evidence link. Reserve `—` for unknown, label estimates and avoid colour-only meaning.
- **Grade badge:** numeric score plus A–E where valid, coverage, “How calculated” and version; insufficient evidence has no grade.
- **Coaching card:** observation → evidence → practical action → supported outcome or `—`; include driver, vehicle, time, attribution and future part category.
- **Map + list:** persistent searchable list, common selection, map, detail, legend and an explicit create/review entry. Keep map failure independent of the list.
- **Detail drawer:** consistent close, heading, selected context, evidence and next action; preserve scroll/filter and deep links.

## Build order for MiniMax

These are non-overlapping **file ownership batches**, not a claim that a dependent batch can ship independently. Land the shared contracts first, then individual page integrations. Each batch owns only the files named in its scope; if a change crosses a boundary, create a follow-up after the other batch lands. Backend dependencies are separate and require their own work and verification.

1. **Shared design contract** (finding 9 and shared blocks; `src/components` shared design files and tokens only). Specify header, KPI, badge, drawer and map/list interfaces; document states and accessibility. No page edits here.
2. **Coaching** (findings 1, 3, 10; `src/pages/Intelligence`, `DrivingDna`, `Performance`, `IdlingConsole`, `OptimalSpeed` only). Coordinate with backend for attribution and score/estimate contracts; integration of existing shared components only. Existing route changes, if necessary, assigned to this batch alone.
3. **Places and maps** (findings 2, 6; `src/pages/PlaceHub`, `src/pages/LiveTracking` only). Intelligence map adoption belongs to batch 2 so no files overlap. Include first-run flow and geometry validation.
4. **Operations and fuel** (findings 4, 5; `src/pages/AutoTrips`, `Mileage`, `MileageTracking`, `FuelIntegrity` only). Preserve trip decisions and source distinctions.
5. **Queues, ERP and administration** (findings 7, 8, 11, 12; `src/pages/AlertInbox`, `Approvals`, `Erp*`, `Profile`, `Vehicle360`, `Maintenance`, `Drivers`, `AccessControl`, `DataImports`, `Onboarding`, `Settings` only). Split into smaller sequential reviews if needed; ownership remains within this batch.

Before implementation, inspect the parallel `UI_FINDINGS.md` robustness report and reconcile its fixes with these page owners. Validate desktop designs with first-time users, keyboard navigation, representative permissions and real-data coverage. Source review alone cannot certify visual quality or actual backend availability.
