# Desktop screen review — partial

**Status: incomplete.** This is a preliminary review, not the requested review of every page. I opened 32 of the 275 PNGs with the image viewer: `place-hub.png`, `place-hub__all.png`, `erp.png`, `erp-accounts.png`, `driving-dna.png`, `def-ledger.png`, `live-tracking.png`, `auto-trips.png`, `fuel-and-mileage.png`, `alert-inbox.png`, `daily-brief.png`, `root.png`, `erp-outstanding.png`, `erp-finance.png`, `erp-billing.png`, `erp-pipeline.png`, `erp-payables.png`, `approvals__owner-manager.png`, `mileage-tracking-new.png`, `mileage-tracking.png`, `performance__drivers.png`, `performance__leaderboards.png`, `fuel-integrity.png`, `fuel-comparison.png`, `route-hub.png`, `route-replay.png`, `intelligence.png`, `idling-console.png`, `overspeed.png`, `vehicles-service-intelligence__upcoming-service.png`, `vehicles.png`, and `reports.png`. The remaining 243 screenshots still need individual inspection; the ranking and top 15 may change. Long full-page captures are reduced by the viewer, so individual text and clipping in their lower sections require another full-resolution pass.

These are snapshots at 1440 px, not interaction or accessibility tests. `index.json` has 300 records, some without a screenshot or separate load time. Captures use a local frontend and a particular account; a disabled module or failed endpoint here does not establish its production state. Effort is a rough frontend estimate: S = up to a day, M = several days, L = larger change or cross-team dependency. Report references: U = `UI_FINDINGS.md`; D = numbered findings in `UI_DESIGN_REPORT.md`. “Supports” means visible evidence for part of the earlier finding, not proof of every proposed behavior.

## Ranked findings

### S01 — Failed ERP dashboard looks like a clean business

**Screenshot:** `erp.png`. Two “Not Found” toasts appear, but the page says “Updated just now”, shows 0 active trips, ₹0 receivables/payables, “On time” across the pipeline and “Queue is clear”. The capture records 404s for `/api/erp/dashboard/summary` and `/api/erp/dashboard/queue`. The owner cannot trust the main answer. A transient toast does not correct the reassuring dashboard after it disappears.

**Fix:** In `frontend/src/pages/ErpHome/ErpHomePage.jsx`, track the summary and queue independently. Put a persistent “Could not load the dashboard” or module-unavailable message in the affected section with Retry; show `—` and “Not checked” for unknown values, never “clear” or “on time”. Keep any last successful data only with its actual timestamp and a stale label. Update “refreshed” only after the corresponding request succeeds. Investigate endpoint availability and module entitlement with the backend owner; a frontend message cannot repair a missing endpoint. **Effort:** M plus backend investigation. **Impact:** very high. **Earlier reports:** directly supports U03; adds visual evidence to D8 and D9.

### S02 — Unavailable finance presents “nothing owed”

**Screenshots:** `erp-accounts.png`, `erp-payables.png`, `erp-outstanding.png`, `erp-billing.png`, `erp-pipeline.png`. Accounts shows dashes in the top cards but ₹0 ageing and “Nothing outstanding”/“Nothing owed” underneath an “Accounts module is not enabled” toast. Payables shows ₹0 and “No outstanding vendor bills” under two “Not Found” toasts. Outstanding says “No bills in this view” while its three outstanding requests returned 404. Billing and Pipeline similarly display empty statements under disabled-module toasts. These are not evidence that balances or queues are zero.

**Fix:** In `ErpAccounts/FinancialCommandCenterPage.jsx`, `ErpVendorPayments/VendorPaymentsPage.jsx`, `ErpVendorPayments/sections/VendorOutstandingTab.jsx`, `ErpOutstanding/OutstandingPage.jsx`, `ErpSaleBills` and `ErpDeliveryOrders`, give each result an explicit loading, available-empty, unavailable and failed state. Replace affected totals with `—`; replace empty affirmations with a persistent explanation and a safe retry or “Contact your administrator to enable this module”. Leave independent successful sections usable. Do not offer an export that implies a complete result when its source failed. **Effort:** L across pages and entitlement contract. **Impact:** very high. **Earlier reports:** supports U02 and U12's concern about failure handling; D8's task labels alone do not solve this more serious state problem.

### S03 — Comparison says four records and no records at once

**Screenshot:** `fuel-comparison.png`. “All 4”, “Flagged 2” and “Verified clean 2” sit directly above “No comparison intervals found”; the totals also show 0.00 L. The header says no bills uploaded. The screenshot alone cannot tell whether counts, filters, a different data window or loading caused the mismatch, but the owner sees mutually incompatible answers.

**Fix:** Trace the count and table query, filters, selected period and loading state in `FuelComparison/FuelComparisonPage.jsx`, `ComparisonKpiStrip.jsx`, `ComparisonToolbar.jsx` and `ComparisonTable.jsx`. Show the same scoped result count as the table, or label different sources and windows beside each count. Show `—` for unavailable totals and a loading or failed state when appropriate; reserve “No comparison intervals” for a completed empty query. **Effort:** M, potentially API contract work. **Impact:** high. **Earlier reports:** supports D5; this specific contradiction was not established in U.

### S04 — Places workspace buries the list and clips navigation

**Screenshots:** `place-hub.png`, `place-hub__all.png`. The map is working and the places list is already on the left, so it is not literally a tiny floating corner panel. But the narrow list has nine filter chips in multiple rows before the first result; long location text is cut off, the top navigation cuts off “Driver ho…”, and the bottom map legend covers map area. The list mixes repeated names such as Bathnaha and Bhojpur with little visible distinction. “All 66” appears beside “Low evidence 1,504” and “To review 315” without explaining that these can be different sets.

**Fix:** In `PlaceHub/PlaceHubPage.jsx`, `panels/PlacesPanel.jsx`, `page/PlaceHubHeader.jsx`, `page/Legend.jsx` and `PlaceHub.css`, make the places list a deliberate 360–420 px resizable column, keep search and a compact type/status filter above it, and show result count and enough locality/type text to distinguish rows. Give the map the remaining width and open selection details in a right panel, collapsing it on narrower desktops. Move infrequent top tabs into an explicit overflow menu rather than clipping; use a compact expandable legend. Clarify the scope of review counts. Keep list and map selection synchronized and preserve the existing Add place action.

```text
Places    [Search]                                [+ Add place]
[List + filters, 360–420] |       Map        | Selected place
```

**Effort:** M–L. **Impact:** high. **Earlier reports:** confirms the core placement concern in D2 and supports D6; qualifies its implied starting layout because a persistent left list and Add place already exist. U11 is a separate bulk-naming failure, not demonstrated here.

### S05 — Bill approval is long and the suggested-truck failure is invisible

**Screenshot:** `approvals__owner-manager.png`. Six large rows require much scrolling; bill photo, amount and truck chooser are far apart, many fields show dashes, and one row says “Reading the bill…”. The capture records a 400 for one bill's `/suggestion` request; it does not prove which visible row corresponds to that failure. “These might be the truck” appears above an empty generic selector, without explaining whether suggestions failed or none were found. The bottom action reads “Confirm 0 bills”.

**Fix:** In `Approvals/OfficeBillApprovals.jsx`, `OfficeBillDetails.jsx` and `Approvals.css`, use compact rows with amount, date, truck status and an expandable evidence panel; place photo and truck selection together. Give each bill its own “Suggestions unavailable — choose a truck or retry” state on failure, distinguish no suggestions from loading, and keep manual choice available. Keep confirmation tied only to selected valid bills and explain why it is disabled. **Effort:** M. **Impact:** high. **Earlier reports:** supports D7; U05 concerns a different coupled request and is not proven by this image.

### S06 — Driver performance gives a wall of insufficient data

**Screenshots:** `performance__drivers.png`, `driving-dna.png`. The populated drivers capture repeats “insufficient data” across a long table and selected driver's many bars; the owner must scan a great deal to learn that coaching is unavailable. The other screenshot simultaneously shows “Showing 0 of 0” and skeleton rows, with “No driver selected” while loading. Its recorded load time is 15,660 ms; the image is a point-in-time loading state, not proof it stayed stuck.

**Fix:** In `Performance/DriversTab.jsx`, `PerformancePage.css` and the table loading component, show “Loading drivers…” instead of an empty count while loading. When data is insufficient, replace repeated empty bars with one compact explanation, date/coverage and the next step to improve coverage; list drivers with their availability and allow opening detailed evidence. Investigate the slow request separately. **Effort:** M. **Impact:** high. **Earlier reports:** supports D1 and D3's need for actionable coaching, while confirming that the screen does explicitly label insufficient data. U07 concerns a legacy error branch and is not visually confirmed here.

### S07 — Route Hub turns unmeasured detours into ₹0

**Screenshot:** `route-hub.png`. It shows 36 open deviations and “₹0 est. detour cost”, while the same card says extra km for 36 of 36 detours is not measured and shows a dash for extra km. The screenshot does not establish whether cost is independently known, but the displayed zero invites an unsupported conclusion.

**Fix:** Trace the cost and distance contracts in `RouteHub/views/overview/DeviationModule.jsx` and `OverviewView.jsx`. If cost needs missing distance or rate, show `—` and “Cost not estimated”; if it is independently measured, name the source and coverage beside it. Place the unmeasured count beside the amount rather than below the headline. **Effort:** S–M after contract verification. **Impact:** high. **Earlier reports:** supports D6/D9's visible scope and unknown-value principle; specific zero requires data-contract verification.

### S08 — Idling page mixes incomplete totals with a confident cost

**Screenshot:** `idling-console.png`. Its briefing says only the first 500 history records are loaded and period totals are incomplete, with “Excess idling —” in the briefing. The map panel below nevertheless shows “Excess · selected period ₹15.8k” without the same incomplete qualifier. The two figures may use different calculations, but that distinction is not clear at a glance.

**Fix:** In `Intelligence/IdlingPeriodRead.jsx` and `Intelligence/IdlingTab.jsx`, attach the same window, coverage and estimate basis to both areas. If the map figure covers only loaded events, label it “₹15.8k for loaded events — incomplete” rather than a period total; if it has a separate complete source, explain that difference. Provide a route to load or inspect more if supported. **Effort:** M. **Impact:** high. **Earlier reports:** supports D1/D3 and D9; no calculation correctness is asserted from the image.

### S09 — Digest has conflicting “dark” counts and an unqualified zero

**Screenshot:** `daily-brief.png`. Top card and attention panel show 45 dark trucks; “Fleet at 1:27 pm” and “Data health” show 43 dark plus 2 never reported/no data. The split may explain 45, but it is not stated beside the headline. “Fuel to explain 0” appears beside “fuel billed for this day is not recorded yet”, which makes zero easy to read as no issue rather than no comparison.

**Fix:** In `DailyDigest/OwnerReportPanel.jsx` and its fleet/data-health components, label the headline “45 unavailable: 43 no signal + 2 never reported” only if that matches the data contract, otherwise identify the different definitions and timestamps. For unrecorded billed fuel show `—` and “Cannot compare until bills are recorded”; preserve true measured zero. **Effort:** M including data-contract check. **Impact:** high. **Earlier reports:** supports D9's source and coverage treatment; these exact values need verification.

### S10 — Intelligence repeats trucks and reports duplicate React keys

**Screenshot:** `intelligence.png`. The “No data” list repeats the same truck on several lines with different dates although the section says each truck appears once per issue. The console records duplicate child keys on the Intelligence capture. The screenshot does not establish whether every repeated row is wrong, but the explanation and visible table disagree and duplicate keys can disrupt list identity.

**Fix:** Inspect issue grouping and stable row keys in `Intelligence/InstancesTab.jsx`, the issue grouping components, and `IntelligencePage.jsx`. Present one truck/issue row with an expandable dated history, or explicitly label each row as an occurrence; derive unique stable keys from the actual record identity. Show distinct-truck counts and occurrence counts separately. **Effort:** M. **Impact:** high. **Earlier reports:** supports D1/D3's need for traceable evidence; new capture diagnostic.

### S11 — Replay is mostly blank for a stationary truck, with a failed trip lookup

**Screenshot:** `route-replay.png`. A very large grey map contains a small vehicle and sparse road line; the trip log says a 12 h 52 m halt and first/last fixes, while the metrics say 0 km and 0 km/h. That can be a real stationary vehicle, so this image alone does not prove broken map tiles. The capture also records a 404 for the ERP trips lookup; its relationship to the displayed telemetry is unproven.

**Fix:** In `RouteHub/views/ReplayView.jsx`, `views/replay/TripLog.jsx`, `ReplayStatsHead.jsx` and the map component, state “No movement in this period” when supported, fit the available points and retain usable location context. If map tiles fail, show a local retry and retain the log. Separately label ERP trip context unavailable when its lookup fails; do not convert that failure into no trip. **Effort:** M. **Impact:** medium–high. **Earlier reports:** supports D6's independent map/list states. It does not establish a broken map.

### S12 — Trips makes a risky bulk action prominent amid an enormous queue

**Screenshot:** `auto-trips.png`. The main answer is visible: 2,702 need an answer, and the screen explains that naming 459 places could settle 603 trips. But “Close all in bulk” is the prominent blue button beside that explanation, while the table contains many mixed statuses and 50 rows before pagination. The capture does not show the subsequent confirmation or what the action actually changes.

**Fix:** In `AutoTrips/AutoTripsPage.jsx`, make “Review place questions” the primary action; show the proposed scope, affected trips and exceptions before any bulk decision, with a separate explicit confirmation and individual outcomes. Keep human-owned decisions intact. Give the queue a clear default sort and concise filters, with a smaller first page or a sticky table header. Verify existing confirmation before changing it. **Effort:** M–L. **Impact:** high. **Earlier reports:** supports D4; U11's success-toast defect is code-based and not shown in this capture.

### S13 — Fuel Integrity hides the incident list below repeated summaries

**Screenshot:** `fuel-integrity.png`. “966.7 L … needs review” is clear at top, but the flow cards repeat the same amounts in another KPI row, followed by large refuel and pump panels before the incident table. The page states only 100 of 154 fills are loaded and that events/charts/exports omit the rest, while the summary covers the whole window. The distinction exists but is easy to miss when comparing counts.

**Fix:** In `FuelIntegrity/FuelIntegrityPage.jsx` and its dashboard components, keep one compact source-labelled summary, place the “Needs review” incident list directly below it, and move refuel and pump detail into secondary collapsible panels. Pin a concise “100 of 154 fills loaded; event list and export incomplete” message next to those controls, including a load-more action. Preserve the difference between unexplained loss and confirmed theft. **Effort:** M. **Impact:** medium–high. **Earlier reports:** supports D5; existing incomplete-data warning is a useful safeguard to retain.

### S14 — Overspeed and idling bury the selected task below a second dashboard

**Screenshots:** `overspeed.png`, `idling-console.png`. Both repeat Intelligence's five fleet KPIs, tabs, a large period briefing and then another set of task controls and KPIs. The actual ranked speed table or map starts well below the page heading. In Overspeed the outer window is seven days while the audit controls say last 24 hours; both are labelled, but the difference requires careful reading.

**Fix:** In `Intelligence/IntelligencePage.jsx`, `DrivingPeriodRead.jsx`, `IdlingPeriodRead.jsx` and `IntelligenceDesign.css`, collapse the fleet-wide strip to a compact breadcrumb/summary after selecting a driving task. Put task title, period and primary evidence table/map in the first screen. Place “Audit: last 24 hours” directly above the audit counts and explain that it differs from the parent seven-day window. **Effort:** M. **Impact:** medium. **Earlier reports:** supports D3 and D9; does not prove the periods are computed incorrectly.

### S15 — Long queues and rankings lack an at-a-glance stopping point

**Screenshots:** `alert-inbox.png`, `performance__leaderboards.png`, `vehicles-service-intelligence__upcoming-service.png`. Each full-page capture contains a very long repeated list; the viewer reduces the full image to a thin strip, so row-level wording needs a full-resolution follow-up. Even allowing for full-page capture, the lists make it difficult to find the most urgent next item and return to filters.

**Fix:** In `AlertInbox/AlertInboxPage.jsx`, `Performance/LeaderboardsTab.jsx`, and `Maintenance/Component/UpcomingServiceTab.jsx`, use a compact priority summary, visible sort/filter controls and pagination or incremental loading. Keep the selected filter and scroll position when returning from detail; show total and loaded counts. Validate actual page behavior and row density at normal zoom before choosing page size. **Effort:** M. **Impact:** medium. **Earlier reports:** supports D7, D11 and D9 provisionally; lower-page details are not visually verified at readable scale.

## Top 15 visual fixes

1. Replace ERP dashboard false zeroes and “clear” messages with persistent unavailable states (S01).
2. Give each finance section a trustworthy failed/disabled state and `—` for unknown money (S02).
3. Reconcile the four comparison records with the empty table and its totals (S03).
4. Give Places a wider, persistent list and unclipped navigation (S04).
5. Put a failed truck suggestion and its retry beside the affected bill (S05).
6. Collapse repeated unavailable driver metrics into one useful coverage explanation (S06).
7. Show unestimated detour cost as unavailable after verifying its basis (S07).
8. Label incomplete idling cost consistently in both summary and map panel (S08).
9. Explain the digest's 45 versus 43 + 2 and unavailable fuel comparison (S09).
10. Group Intelligence occurrences by truck and fix duplicate row identity (S10).
11. Explain stationary replay and isolate unavailable ERP trip context (S11).
12. Put trip evidence and review ahead of bulk closure (S12).
13. Bring fuel incidents above secondary summaries and keep partial coverage visible (S13).
14. Move the selected driving task and its period above repeated fleet KPIs (S14).
15. Add manageable priority lists and persistent filters to long queues (S15).

## Capture diagnostics and limits

- The index records many `net::ERR_BLOCKED_BY_CLIENT.Inspector` requests, especially `/api/usage/view` and `/api/live/ticket`, and a `blockedByPolicy` count. These are capture-policy blocks, not proof of an application or server outage. Some requests are `ERR_ABORTED`; navigation or cancellation can cause that, so they also need context.
- HTTP failures are separate: besides S01–S02, the index records many ERP 404s across master data, trips, delivery orders, placement, bills and payments; `khata-ledger` states have `/api/erp/trips` 404s, and `superadmin.png` has connection-refused requests to `127.0.0.1:8000`. Review each associated screenshot and entitlement/API configuration before assigning a production cause. The owner-manager approval aliases each record a bill-suggestion 400.
- Slow recorded base captures include `daily-brief.png` 15,664 ms, `driving-dna.png` 15,660 ms, `digest.png` 13,086 ms, `mileage-tracking.png` 11,627 ms, `route-profitability.png` 10,543 ms and `model-comparison.png` 8,376 ms. These are capture load measurements, not proven interactive wait or production performance; tab records often have no `loadMs`.
- `place-hub.png` and `live-tracking.png` visibly show map tiles; do not call every map broken. `def-ledger.png` shows `—` for missing logs and no-telemetry values in this successful-looking capture; it does not exercise or disprove U01's failed-request path. `reports.png` visibly warns that the latest fuel bill is 84 days old. `mileage-tracking-new.png` clearly explains the full-tank cycle. These strengths should survive a redesign.
- No code was edited and no live interaction, backend test, contrast measurement, production verification or mobile review was performed. Finish opening the other 243 PNGs individually and reconcile every page with its index record before treating this as the complete requested review.
