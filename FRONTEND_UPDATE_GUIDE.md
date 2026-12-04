# Frontend update guide — backend PR `feat/wave-2-integrated-2026-11-08`

Written 2026-11-09. Backend branch: `feat/wave-2-integrated-2026-11-08` (40 commits over `origin/main`, ~320 files).
This guide lists only what the **API responses** changed. Everything else in the PR is internal.

## 1. Summary

The backend stopped pretending that a missing measurement is a zero. Distances, fuel, rupees and load
state that could not be measured are now sent as `null` ("not measured"). Two new ideas travel with
that: a measurement can be **partial** (some of it is known, some is not), and a response can be
**truncated** (the server read a limited number of rows and says so). Trip identity also changed: a
trip is now keyed by the vehicle, not by how the plate happens to be spelled, so trip keys and some
counts move. Empty-running share now has one definition everywhere: empty legs (approach + return)
over the whole run (approach + laden + return). Nothing in this PR changes a URL or a query parameter.

Per-day km values also move (shape unchanged): a trip that crosses midnight now has its km split
between the days by when the truck actually moved (movement segments), not by clock time. A truck
parked overnight inside a trip no longer shows km on the parked day. Day totals in the digest, owner
value, owner report trend and Intelligence → Runs will differ from before for such trucks; the trip's
own total km do not change.

> ### The one rule: unknown is never 0
>
> A `null` means **not measured**. It does not mean zero, and it does not mean "empty".
> - Show an em dash "—" (or "not measured"), never `0`.
> - Never add a `null` into a sum or an average as `0`. Sum only the known values, and say how many
>   items were measured (for example "over 42 of 51 trucks").
> - A percentage whose denominator is not known is `null`, not `0 %`.
> - If a number is missing, the card/row/column is *unknown*, not *empty*.

Good news for the frontend: every response schema in `frontend/src/schemas/` is `.passthrough()` and
uses `num` / `str` (`schemas/primitives.js:21`, `:24`), which accept `null`. **No schema will crash.**
The work is to stop rendering a null as a zero and to surface the new flags.

---

## 2. P0 — the UI shows a wrong number today, or turns an unknown into a 0

| Endpoint | Field | Before → After | What the UI must do | Backend evidence | Frontend places |
|---|---|---|---|---|---|
| GET `/api/intelligence/summary` | `runs.byTruck`, `runs.totalKm` | **Sent** → **removed**. `runs` is now built by the backend from the digest: `{ loadedKm, emptyKm, repositionKm, loadedTrips, plantToPlant, unknownKm, coverage, emptySharePct, why }`.<br>before: `{"runs":{"totalKm":420,"byTruck":[{"registrationNumber":"WB 11 A 1234","loadedKm":300,"emptyKm":120,"totalKm":420}]}}`<br>after: `{"runs":{"loadedKm":300,"emptyKm":120,"repositionKm":null,"unknownKm":null,"coverage":"partial","emptySharePct":28.6}}` | The per-truck bars now come from a **client-side fallback** (`runBarsByTruck(trips.items)`), and that fallback turns an unknown km into `0` (`num()` at `intelligenceModel.js:607`). Change `num()` to return `null` for `null`/`undefined`, keep such a truck out of the "measured" list, and show "—" for its km. | `app/modules/intelligence/intelligence.service.js:284` (the new `runs` object); `app/modules/fleetView/digestSource.runs.js:88` | `pages/Intelligence/RunsTab.jsx:38`, `:40`, `:48`; `pages/Intelligence/intelligenceModel.js:607`, `:618`, `:643` |
| GET `/api/intelligence/summary` | `runs.emptySharePct` | Was `(emptyKm + repositionKm) / totalKm` → **now** `(approach + return) / (approach + laden + return)`, and `null` when any leg is unknown. Reposition km is no longer counted as empty.<br>before: `"emptySharePct": 28.6` (of total km)<br>after: `"emptySharePct": null` (laden km not measured) | The "Empty %" number means something different now, and it is often `null`. `formatPct` already prints "—" for `null` — keep that. Update the column help text: "empty legs over the whole run". Never show `0 %` for a null. | `app/modules/autoTrip/emptyShare.js:20`, `:24`, `:30`; `app/modules/fleetView/digestSource.runs.js:99`; `app/modules/intelligence/intelligence.service.js:289` | `pages/Intelligence/RunsTab.jsx:105`; `pages/Reports/reports/OilAverageReport.jsx:118` |
| GET `/api/owner-value/utilization` | `fleet.totalKm`, `fleet.loadedKm`, `fleet.emptyKm` | Were numeric sums with `0` fill → **now** `sumKnown`: `null` when nothing is known, and the sum covers **only the trucks whose value is known** (unknown trucks are dropped, not counted as 0). New `fleet.unknownKm`.<br>before: `{"fleet":{"totalKm":420,"loadedKm":300,"emptyKm":120}}`<br>after: `{"fleet":{"totalKm":420,"loadedKm":300,"emptyKm":120,"unknownKm":80,"kmPartial":true}}` | "—" when `null`. When a number is shown, say how many trucks it covers: use the new `fleet.trucksAttributed` and `fleet.kmPartial`. Never add a null truck as 0 km. | `app/modules/ownerValue/ownerValue.service.js:731`, `:735`, `:737`, `:747`, `:752` | `pages/RouteHub/views/OverviewView.jsx:81`, `:84`; `pages/DailyDigest/fleetOverviewModel.js:59`, `:65` |
| GET `/api/owner-value/utilization` | `vehicles[].emptyKmPct`, `fleet.emptyKmPct` | Was `emptyKm / totalKm` (a number, `0` when nothing was known) → **now** `null` when the empty or the loaded km is unknown, and the denominator is the **attributed** km (loaded + empty) of trucks with both legs known.<br>before: `"emptyKmPct": 25`<br>after: `"emptyKmPct": null` | Show "—", never 0 %. If you show it, label it "empty share of attributed km" and show `fleet.kmPartial` next to it. Not read by the frontend yet — so nothing breaks, but do not add it back with a 0 fallback. | `app/modules/ownerValue/ownerValue.service.js:723`, `:748`, `:749` | not used by the frontend yet (no `emptyKmPct` in `frontend/src`) |
| GET `/api/owner-value/utilization` | `vehicles[].emptyKmWasteInr`, `fleet.emptyKmWasteInr` | Per vehicle: was a number for every truck with loaded km > 0 (the empty km was invented as `totalKm − loadedKm`) and `null` only when the loaded km was 0 → **now** `null` unless **both** the loaded km and the empty km are known. Fleet: the sum now covers only the trucks with a known empty-km cost, so the number is smaller than before with no other sign.<br>before: `{"fleet":{"emptyKmWasteInr":4800}}`<br>after: `{"fleet":{"emptyKmWasteInr":3200,"kmPartial":true}}` | This is a silent number change. Show "—" when null, and show the number together with `fleet.trucksAttributed` / `fleet.kmPartial` so the reader knows it is a partial fleet figure. | `app/modules/ownerValue/ownerValue.service.js:728`, `:753`, `:752` | `pages/DailyDigest/sections/NdImpactCard.jsx:56` |
| GET `/api/owner-report/` | `numbers.km`, `numbers.loadedKm`, `numbers.emptyKm`, `numbers.kmPartial` | The three km numbers were `0` when nothing was measured → **now** `null`. `kmPartial` changed meaning: it used to mean "some trip had no loaded km", now it means "the day's coverage is not complete".<br>before: `{"km":0,"loadedKm":0,"emptyKm":0,"kmPartial":false}`<br>after: `{"km":null,"loadedKm":null,"emptyKm":null,"kmPartial":true}` | "—" for the three km numbers. The "partial" note must now be shown whenever `kmPartial` is true, because it means the day is incomplete, not that one trip is short. | `app/modules/autoTrip/autoTrip.summary.js:58`, `:61`; `app/modules/ownerReport/ownerReport.sections.js:216`, `:228`, `:241`, `:811` | `pages/DailyDigest/ownerReportModel.js:305`; `pages/DailyDigest/briefingModel.js:127`; `pages/DailyDigest/fleetOverviewModel.js:158` |
| GET `/api/auto-trips`, GET `/api/auto-trips/{id}` | trip `km.approach`, `km.laden`, `km.return`, `km.fuelDetour`, `roleEconomics.<role>.fuelL`, `.fuelInr`, `.totalInr`, `totalCostInr` | A leg that was not measured used to be `0` → **now** `null`. `totalCostInr` is `null` when any leg's cost is unknown.<br>before: `{"roleEconomics":{"laden":{"fuelL":0,"fuelInr":0,"totalInr":120}},"totalCostInr":120}`<br>after: `{"roleEconomics":{"laden":{"fuelL":null,"fuelInr":null,"totalInr":null}},"totalCostInr":null}` | Show "—" for an unknown leg, "not measured" for the cost. The trip detail page already checks `!= null` for `totalCostInr` — keep that. The reports pages must not add a null to a sum as 0. | `app/modules/autoTrip/autoTripDetectorV5.js:160`, `:164`, `:168`, `:178`; `app/modules/tripEconomics/tripMachine.js:202`, `:210`, `:211`, `:212` | `pages/AutoTrips/AutoTripDetailPage.jsx:188`, `:394`; `pages/Reports/reports/OilAverageReport.jsx:94`, `:100`, `:122`, `:178`; `pages/Reports/reports/useRunningCostColumns.jsx:82`, `:87`, `:92` |
| GET `/api/reports/trips` (Oil Average, Running Cost) | `emptySharePct`, `roleFuelL`, `roleFuelInr`, `totalCostInr` | `roleFuelL` / `roleFuelInr` were `0` when the litres were unknown → **now** `null`. `totalCostInr` is `null` when a role's cost is unknown. `emptySharePct` follows the new one-definition rule (see the row above).<br>before: `{"roleFuelL":0,"roleFuelInr":0,"totalCostInr":480,"emptySharePct":22}`<br>after: `{"roleFuelL":null,"roleFuelInr":null,"totalCostInr":null,"emptySharePct":null}` | "—" for a null cell, never ₹0 or 0 L. A column total must be the sum of the known rows **and** say how many rows were unknown. The running-cost table has `totalCostInr` in 4 cost columns — treat a null as "not costed", not as ₹0. | `app/modules/autoTrip/autoTrip.report.service.js:103`; `app/modules/tripEconomics/tripMachine.js:202`, `:212` | `pages/Reports/reports/OilAverageReport.jsx:94`, `:100`, `:118`, `:122`; `pages/Reports/reports/RunningCostReport.jsx:44`, `:48`, `:56`, `:124`; `pages/Reports/reports/useRunningCostColumns.jsx:82`, `:92` |
| GET `/api/reports/fuel-cycles`, GET `/api/reports/fuel-cycles/{id}/trips` | `tripSummary.ladenKm`, `tripSummary.otherKm`, `tripSummary.kmPartial` | `ladenKm` was `0` when nothing was measured → **now** `null`. `otherKm` was always `span.km − ladenKm` (a number, possibly negative) → **now** `null` when the cycle is partial. `kmPartial` is new on the summary.<br>before: `{"ladenKm":0,"otherKm":180,"kmPartial":false}`<br>after: `{"ladenKm":null,"otherKm":null,"kmPartial":true}` | "—" for a null km. A negative `otherKm` is no longer possible, so drop any "negative other km" guard you may have added. Show the "partial" badge when `kmPartial` is true. | `app/modules/tripEconomics/reports/cycleTrips.service.js:200`, `:201`, `:211`, `:212` | `pages/Mileage/cycleRows.js:33`; `pages/Mileage/mileageApi.js:36`; `pages/Reports/reports/useFuelCyclesColumns.jsx:9` |

---

## 3. P1 — new information to surface

| Endpoint | Field | Before → After | What the UI must do | Backend evidence | Frontend places |
|---|---|---|---|---|---|
| GET `/api/auto-trips`, `/api/auto-trips/{id}` | trip `staleReason` + flags `STALE_OPEN`, `OPEN_AT_DATA_END`, `DROP_UNKNOWN` | A trip that stayed open with no drop was left open forever, silently. A nightly sweep now compares its age with the longest trip on record (the truck's own, else the org's — no fixed hours) and writes **why** in `staleReason`: `{ code, detail, limitMs, limitFrom, ageMs, since, noticedAt }`. Two outcomes:<br>• `TRUCK_MOVED_ON` (the truck reported a later trip): `status` becomes `"NEEDS_REVIEW"`, flags `OPEN_AT_DATA_END` + `DROP_UNKNOWN`.<br>• `NO_DROP_AFTER_LIMIT` (the truck went quiet): `status` **stays `"OPEN"`**, flag `STALE_OPEN`.<br>`UNKNOWN_LIMIT` (nothing to learn a limit from) writes nothing to the trip; it is only logged.<br>before: `{"status":"OPEN","flags":[]}`<br>after (moved on): `{"status":"NEEDS_REVIEW","flags":["OPEN_AT_DATA_END","DROP_UNKNOWN"],"staleReason":{"code":"TRUCK_MOVED_ON","detail":"Open for 26 h while the longest trip on record is 20 h; the truck reported a later trip, so this one is closed for review with an unknown drop.","limitFrom":"VEHICLE"}}`<br>after (quiet): `{"status":"OPEN","flags":["STALE_OPEN"],"staleReason":{"code":"NO_DROP_AFTER_LIMIT", …}}` | The "Needs your answer" tab will get `NEEDS_REVIEW` rows the user never created — expected, not a bug. Show `staleReason.detail` as the reason. For an `OPEN` trip with `STALE_OPEN`, show a "stale — no data since …" badge (use `staleReason.since`), not "in progress". | `app/modules/autoTrip/autoTrip.staleOpen.service.js:33`, `:35`, `:37`, `:232`, `:234`, `:247`, `:264`, `:277`; `app/modules/autoTrip/autoTrip.model.js:261`; `app/modules/autoTrip/autoTrip.constants.js:35`, `:37`, `:38` | `pages/AutoTrips/AutoTripsPage.jsx:44`, `:197`; `pages/AutoTrips/autoTripFormat.js:9`, `:12`, `:20`; `pages/Approvals/FieldAgentApprovals.jsx:116` |
| GET `/api/auto-trips`, `/api/auto-trips/{id}` | trip `unknownDriveReason`, trip `km.unattributed` | A pickup → pickup drive with no drop used to be counted as the next trip's approach. Now it is booked on the closing trip as **unattributed** km with `unknownDriveReason: "DROP_UNKNOWN"`.<br>before: `{"km":{"laden":120,"unattributed":0}}`<br>after: `{"km":{"laden":120,"unattributed":38},"unknownDriveReason":"DROP_UNKNOWN"}` | Show the unattributed km on the trip (it is real distance). If a trip has `unknownDriveReason`, say why the drive could not be attributed. Do not add `km.unattributed` into the loaded or empty share. | `app/modules/tripEconomics/tripMachine.js:311`; `app/modules/tripEconomics/autoTripV2.service.js:108`; `app/modules/autoTrip/autoTrip.model.js:182`, `:200` | `pages/AutoTrips/tripLegModel.js:62`; `pages/AutoTrips/AutoTripDetailPage.jsx:188` |
| GET `/api/auto-trips`, `/api/auto-trips/{id}` | trip `kmPartial`, `fuelPartial` | **New** booleans. `kmPartial` = some km segments of the trip were not measured (the known km are still given). `fuelPartial` = the same for fuel.<br>before: `{"kmPartial":false}` (field absent)<br>after: `{"kmPartial":true,"fuelPartial":true}` | Show a "partial" badge on the trip row and in the trip detail. The km number stays visible — it is the sum of the known parts — but say "of a partly measured drive". | `app/modules/tripEconomics/tripMachine.js:441`, `:442`; `app/modules/tripEconomics/autoTripV2.service.js:106`, `:107`; `app/modules/autoTrip/autoTrip.model.js:198`, `:199` | `pages/AutoTrips/tripListModel.js:69`; `pages/AutoTrips/tripColumns.jsx:29` |
| GET `/api/auto-trips`, `/api/auto-trips/{id}` | `roleEconomics.<role>.fuelBasis` | **New**: `AVAILABLE` \| `PARTIAL` \| `UNKNOWN`. Tells you whether the litres are real, partly real, or unknown.<br>before: absent<br>after: `"fuelBasis":"UNKNOWN"` | Use it next to a "—" fuel cell: `UNKNOWN` → "not measured", `PARTIAL` → "partial". It is per role (approach / laden / return). | `app/modules/autoTrip/autoTripDetectorV5.js:165`; `app/modules/tripEconomics/autoTripV2.service.js:647`; `app/modules/autoTrip/autoTrip.model.js:32` | `pages/AutoTrips/AutoTripDetailPage.jsx:227`; `pages/Reports/reports/OilAverageReport.jsx:94`, `:100` |
| GET `/api/auto-trips`, `/api/auto-trips/{id}` | trip `pickup.siteType`, trip `drop.siteType` | **New** on the trip's pickup and drop points: the site kind, e.g. `PLANT`, `CUSTOMER`, `DEPOT`, `YARD`.<br>before: `{"pickup":{"name":"Plant 1"}}`<br>after: `{"pickup":{"name":"Plant 1","siteType":"PLANT"}}` | Use it instead of guessing a place from its name. It also lets you badge "plant → plant" runs. | `app/modules/tripEconomics/autoTripV2.service.js:663`, `:693`; `app/modules/autoTrip/autoTrip.model.js:97`, `:160` | not used by the frontend yet (the `siteType` the frontend reads today belongs to a place object, `pages/AutoTrips/autoTripPlaces.js:79`) |
| GET `/api/auto-trips`, `/api/auto-trips/{id}` | trip `key`, trip `status` = `SUPERSEDED`, `supersededReason`, `supersededBy`, `needsReview`, flag `KEY_BY_PLATE` | A trip is now keyed by **vehicle id**, not by the plate spelling, so the trip `key` (and the trip id a user sees) can change. Old plate-keyed rows are re-keyed in place; duplicates are set to `status:"SUPERSEDED"` with `supersededReason:"REKEY_DUPLICATE"` or `"LINEAGE_MOVED"`. A recompute that splits, merges or orphans a trip sets `needsReview` to `LINEAGE_SPLIT` / `LINEAGE_MERGE` / `LINEAGE_ORPHAN`. A trip whose plate could not be resolved to a vehicle gets the flag `KEY_BY_PLATE`.<br>before: `{"key":"WB11A1234\|2026-11-08T04:00:00.000Z"}`<br>after: `{"key":"6f2c…\|2026-11-08T04:00:00.000Z","flags":["KEY_BY_PLATE"]}` | Do not build a trip URL from the plate. Fetch by `_id`. Treat `SUPERSEDED` as "this trip was replaced" and route the user to `supersededBy` instead of showing an empty trip. `needsReview` is a reason string, not a boolean. | `app/modules/autoTrip/autoTripDetector.js:396`; `app/modules/autoTrip/autoTrip.service.js:804`; `app/modules/tripEconomics/autoTripV2.service.js:733`, `:787`, `:801`, `:823`, `:854`; `app/modules/autoTrip/autoTrip.model.js:301`, `:303`; `app/modules/autoTrip/autoTrip.constants.js:33` | `pages/AutoTrips/AutoTripsPage.jsx:197`; `pages/AutoTrips/autoTripFormat.js:9` (status list — add `SUPERSEDED`) |
| GET `/api/leaderboards/boards` | `meta.tripsWithUnknownKm`, `sample.kmPartial` | **New**. `meta.tripsWithUnknownKm` counts the trips in the board whose km were not measured. A trip with unknown km no longer adds its rupees to the ₹/km rate (it used to add `0` km and its rupees).<br>before: absent<br>after: `{"meta":{"tripsWithUnknownKm":7},"sample":{"kmPartial":true}}` | Show "N trips not measured" on the board so a leaderboard is not read as complete. A `null` ₹/km must render "—", not ₹0. | `app/modules/leaderboard/leaderboard.service.js:371`, `:405`, `:755`; `app/modules/leaderboard/leaderboard.math.js:365` | `pages/Performance/LeaderboardsTab.jsx:171`; `api/performance.js:60` |
| GET `/api/fleet-view/digest` | `runs.unknownKm`, `runs.coverage`, `runs.kmPartial`, `runs.kmMissingParts`, `runs.tripSummary`, `runs.why.reason` | **New**: `unknownKm` (odometer residual that is not loaded or empty), `coverage` = `"complete"` \| `"partial"`, `kmPartial`, `kmMissingParts` (`["loaded","empty"]`), a `tripSummary` block, and `why.reason = "NO_TRIPS"` when the day has no legs. The digest also has a new "Unknown distance" card.<br>before: `{"runs":{"loadedKm":300,"emptyKm":120}}`<br>after: `{"runs":{"loadedKm":300,"emptyKm":120,"unknownKm":80,"coverage":"partial","kmPartial":true,"kmMissingParts":["loaded","empty"],"why":{"reason":"NO_TRIPS","text":"…"}}}` | Show the "Unknown distance" card the backend already sends. Add a "partial" badge from `coverage`. When `why.reason` is `NO_TRIPS`, say "no trip legs for this day", not "0 km". | `app/modules/fleetView/digestSource.runs.js:94`, `:95`, `:97`, `:107`, `:108`; `app/modules/fleetView/digest.service.js:110`, `:403`; `app/modules/fleetView/loadedEmptyKm.js:224`, `:225` | `services/fleetViewService.js:149`; `schemas/digestV2.schema.js:2` |
| GET `/api/place-intelligence/sites/suggestions`, GET `/api/place-intelligence/sites/nearby` | `lowConfidence` | Was judged against a **fixed default cut** from config when the org had no learned cut → **now** judged only against the org's **learned** cut, and `null` (not judged) when there is none. `true` still means "below the cut".<br>before: `"lowConfidence":true` or `false` (fixed default cut)<br>after: `"lowConfidence":null` (no learned cut yet) | `null` means the server cannot judge — do not show the site as "confident". Either hide the confidence chip, or show "not judged yet". The existing code `site?.lowConfidence === true` already maps null to false, so nothing breaks — but the badge is then wrong. | `app/modules/places/placeConfidence.service.js:56`, `:57`, `:68`; `app/modules/places/orgSite.model.js:342` | `pages/AutoTrips/placeSuggestions.js:32`, `:50`, `:109`; `pages/AutoTrips/PlacePick.jsx:30`, `:39`; `schemas/placeIntelligence.schema.js:156`, `:210`, `:240` |
| GET `/api/intelligence/instances` | `truncated: [{ what, limit }]` | **New**, on the response root. Each entry names a list the server had to cut and the limit it used: idle events (5000), detour events (5000), fuel windows (5000), mileage rollup rows (100000), night CAN rows (20000), CAN rows (5000).<br>before: absent<br>after: `"truncated":[{"what":"fuel windows","limit":5000}]` | The page currently hard-codes "Only the first 500 history records are loaded". Read `truncated` and build the message from `what` and `limit` instead, so the number is right for every list. Show a "partial list — limit N" banner. | `app/modules/intelligence/instances/readers.js:85`, `:190`, `:240`, `:307`, `:379`; `app/modules/intelligence/instances.service.js:110` | `pages/Intelligence/IdlingPeriodRead.jsx:65`, `:81`; `lib/congestion.js:164` |
| GET `/api/auto-trips/{id}/tolls` | `basis`, `unmatchedKm`, `total.notes`, `total.complete` | **New**: `basis` = `ROAD` \| `ROAD_PARTIAL` \| `FALLBACK` \| `NO_DATA`, and `unmatchedKm` (the road km the server could not match, `null` when unknown). `total.notes` may now contain `"ROAD_PARTIAL"`. `total.complete` can be `false`.<br>before: `{"total":{"inr":320,"complete":true}}`<br>after: `{"basis":"ROAD_PARTIAL","unmatchedKm":12.4,"total":{"inr":320,"complete":false,"notes":["ROAD_PARTIAL"]}}` | Show the toll as a partial figure when `basis` is `ROAD_PARTIAL` and print `unmatchedKm` ("12 km of the road was not matched"). `total.complete === false` means the toll is not final. `unmatchedKm: null` → "unknown", not 0 km. | `app/modules/routeToll/tripToll.service.js:371`, `:376`, `:427`, `:441`, `:534`, `:535`; `app/modules/routeToll/tripToll.model.js:39` | `pages/AutoTrips/AutoTripDetailPage.jsx:117`, `:145`; `pages/AutoTrips/tripTolls.js` |
| GET `/api/fleet-view/vehicles/{reg}/tolls` | `coverage[].basis`, `coverage[].reason`, `status` | A vehicle whose road was not matched now keeps `basis: "FALLBACK"` and `reason: "ROAD_NOT_MATCHED"`, and the whole response can be `status: "PARTIAL"`. It used to report `READY` with a `ROAD` basis.<br>before: `{"status":"READY","coverage":[{"basis":"ROAD"}]}`<br>after: `{"status":"PARTIAL","coverage":[{"basis":"FALLBACK","reason":"ROAD_NOT_MATCHED"}]}` | Show "partial" and the reason. Do not render a partial toll set as a complete one. | `app/modules/routeToll/trackTolls.service.js:98`, `:131`, `:182` | `services/fleetViewService.js:244` |
| GET `/api/intelligence/summary` | `runs.repositionKm`, `runs.plantToPlant` | `repositionKm` is **always `null`** now (kept only so old clients do not break) — the approach km is inside `emptyKm`. `plantToPlant` now counts only plant → plant runs; a reposition run is no longer counted.<br>before: `"repositionKm":40, "plantToPlant":5`<br>after: `"repositionKm":null, "plantToPlant":3` | The "Reposition km" tile will always be "—": remove it, or relabel it. The plant-to-plant number will drop. | `app/modules/intelligence/intelligence.service.js:281`, `:288` | `pages/Intelligence/RunsTab.jsx:34`, `:99` |
| GET `/api/owner-value/health-score` | `components.utilization.penalty`, `components.utilization.detail` | The utilisation penalty used to be a number (0 when empty km was unknown) → **now** `null` when the empty-km share is unknown, and `detail` says "empty-km not measured — component skipped".<br>before: `{"penalty":0}`<br>after: `{"penalty":null,"detail":"empty-km not measured — component skipped"}` | A `null` penalty means the component was skipped, not that the truck scored well. Mark the component as skipped in the health-score breakdown. | `app/modules/ownerValue/ownerValue.service.js:922`, `:958` | `services/OwnerValueService.js:22`; `pages/RouteHub/views/OverviewView.jsx:45` |

---

## 4. P2 — nice to have

| Endpoint | Field | Before → After | What the UI may do | Backend evidence | Frontend places |
|---|---|---|---|---|---|
| GET `/api/owner-value/utilization` | `vehicles[].loadedKmSource`, `vehicles[].unknownKm`, `vehicles[].overOdometerKm`, `vehicles[].attributedShare`, `fleet.trucksAttributed`, `fleet.attributedShare` | **New**. `loadedKmSource` = `ERP_JOURNEY` \| `AUTOTRIP` \| `null`; `unknownKm` = odometer minus attributed; `overOdometerKm` = the excess when loaded + empty is bigger than the odometer; `attributedShare` = attributed ÷ total. | Show where the loaded km came from ("from ERP journeys" / "from trips"), and show the unmeasured km instead of hiding it. | `app/modules/ownerValue/ownerValue.service.js:710`, `:721`, `:722`, `:724`, `:750`, `:751` | not used by the frontend yet |
| GET `/api/road/engine-status` | `data.sweep.detail.corridors` | **New**: `{ resigned, vanishedEdges, unmappedEdges, remaining }` — how many learned corridors were re-signed for the new map tileset and how many road edges vanished. | An admin note: "N corridors re-signed, M edges gone". | `app/modules/roadNetwork/corridorLineage.service.js:65`, `:70`; `app/modules/valhalla/valhalla.health.js:98` | not used by the frontend yet |
| GET `/api/road/trail/{registrationNumber}` | trail points | The live tail of the trail was cut at 500 points → **now** the whole window is returned, and the tail is clamped to the requested window. | Nothing to change; the map may show more points than before. | `app/modules/roadMatch/roadTrail.service.js:211`, `:215` | `lib/roadTrail.js:4`; `services/RoadService.js:31` |
| GET `/api/fleet-view/vehicles/{reg}/track` | `segments[].km`, `segments[].kind` | `segments[].km` is now **time-prorated** (a part of a leg shows the km for that part). `kind` is only `REPOSITION` \| `LADEN` \| `EMPTY`; the old `UNKNOWN` segments are gone except the single whole-path fallback. | The segment km can be smaller than the trip km now. Do not sum the segments and compare with the trip km. | `app/modules/fleetView/trackSegments.js:27`, `:28`, `:30` | `schemas/track.schema.js:2`; `services/fleetViewService.js:54` |
| GET `/api/auto-trips`, `/api/auto-trips/{id}` | `extraDrops[].siteType` | **New**, same as `pickup.siteType` / `drop.siteType` but for the extra drops of a multi-drop trip. | Use it for the multi-drop list. | `app/modules/tripEconomics/autoTripV2.service.js:693`; `app/modules/autoTrip/autoTrip.model.js:97` | not used by the frontend yet |

---

## 5. Per-page checklist

Grouped by the frontend page or component that shows the number.

### Daily Digest — `pages/DailyDigest/`
- [ ] `fleetOverviewModel.js:59`, `:65` — `loadedKm` / `emptyKm` can be `null`. `numeric()` already returns `null`; make sure the card shows "—" and does not fall back to `0`.
- [ ] `fleetOverviewModel.js:158` — `runningPartial` now comes from `work.kmPartial`, whose meaning changed (day coverage, not one short trip). The label must say the day is incomplete.
- [ ] `briefingModel.js:127` — the "Loaded trip distance — partial" note. Keep the dash, but base it on the new `kmPartial`.
- [ ] `ownerReportModel.js:305` — `kmPartial` / `emptyKmPartial` are filtered out of the number rows; check they are not silently dropped from the card list.
- [ ] `sections/NdImpactCard.jsx:56` — `utilization.fleet.emptyKmWasteInr` now covers only the trucks with a known empty-km cost. Show `fleet.trucksAttributed` and `fleet.kmPartial` with it, or say "partial fleet figure".
- [ ] `pages/DailyDigest/components/FleetAnalytics.jsx:72`–`:138` — already handles a null `loadedKm`/`emptyKm`; verify the bar width uses the *measured* total only (it does: `complete` is required for the percentage).

### Intelligence → Runs tab — `pages/Intelligence/`
- [ ] `RunsTab.jsx:38` — `runs.byTruck` no longer exists. The bars come from the client fallback. Confirm the fallback still shows the right trucks.
- [ ] `intelligenceModel.js:607` — `num()` maps a null km to `0`. **Fix this first**: an unknown km must stay unknown, or the bar chart shows a wrong 0 km.
- [ ] `RunsTab.jsx:34`, `:47` — `repositionKm` is always `null` now; remove it from the "known km" list and from the loaded-share denominator.
- [ ] `RunsTab.jsx:99` — the "Reposition km" tile will always be "—". Remove or relabel it.
- [ ] `RunsTab.jsx:105` — "Empty %" is the new definition and is often `null`. Keep the em dash, update the help text.
- [ ] `RunsTab.jsx:43`, `:169` — the per-truck `emptyKm / totalKm` ratio: guard against a `null` `totalKm` (do not divide).
- [ ] `IdlingPeriodRead.jsx:65`, `:81` — read `truncated` from the response (`[{what, limit}]`) instead of the hard-coded "first 500 records".

### Reports (Oil Average, Running Cost, Fuel Cycles) — `pages/Reports/`
- [ ] `OilAverageReport.jsx:94`, `:100` — `roleFuelL` / `roleFuelInr` can be `null`. Show "—", never `0 L` / `₹0`.
- [ ] `OilAverageReport.jsx:118`, `:122` — `emptySharePct` and `totalCostInr` can be `null`.
- [ ] `OilAverageReport.jsx:178` — the total row sums `totalCostInr`; `sumOf` already skips nulls but returns `null` when every row is null. Show "—" and the number of rows that were not costed.
- [ ] `useRunningCostColumns.jsx:82`, `:87`, `:92` — same three fields in the running-cost table; the four cost columns (`totalCostInr`, `businessCostInr`, `nonBusinessCostInr`, `deviationCostInr`) must all treat `null` as "not costed".
- [ ] `RunningCostReport.jsx:44`, `:48`, `:56`, `:124` — the same in the CSV-style table and its total row.
- [ ] `useFuelCyclesColumns.jsx:9` — the fuel-cycle trip summary now has `ladenKm` / `otherKm` = `null` and a new `kmPartial`. Show "—" and a "partial" badge.

### Auto Trips (list, detail, place pick) — `pages/AutoTrips/`
- [ ] `AutoTripsPage.jsx:44`, `:197` — the "Needs your answer" count now includes trips the backend closed for review by itself (`staleReason.code = TRUCK_MOVED_ON`). The banner will grow; that is expected. Do not suppress it. Open trips flagged `STALE_OPEN` stay `OPEN` — badge them "stale", not "in progress".
- [ ] `autoTripFormat.js:9` — add `SUPERSEDED` to the status list and give it a label (e.g. "Replaced by a newer trip").
- [ ] `AutoTripDetailPage.jsx:188` — `trip.km.laden` can be `null`; `?? trip.km?.ladenOdo` already handles it, but the "not measured" case must show "—".
- [ ] `AutoTripDetailPage.jsx:394` — `totalCostInr` can be `null`; the page already checks `!= null`.
- [ ] `AutoTripDetailPage.jsx:117`, `:145` — the toll block: show the new `basis` (`ROAD_PARTIAL`), the `unmatchedKm` and honour `total.complete === false`.
- [ ] `tripListModel.js:69`, `tripColumns.jsx:29` — the km column must hide itself when every trip's km is unknown (`allUnknown`). It already can — keep it, and add the `kmPartial` badge next to a partly measured km.
- [ ] `placeSuggestions.js:32`, `:50`, `:109` — `lowConfidence` can be `null` (unknown). Do not show "confident" for a null; show "not judged yet".
- [ ] `PlacePick.jsx:30`, `:39` — the "include low confidence" toggle still works; a `null` site is not low-confidence, it is unjudged.

### Mileage / Fuel cycles — `pages/Mileage/`
- [ ] `cycleRows.js:33`, `mileageApi.js:36` — `ladenKm` / `otherKm` can be `null`; `otherKm` is never negative any more.

### Route Hub — `pages/RouteHub/`
- [ ] `views/OverviewView.jsx:81`, `:84` — `utilization.fleet.totalKm` can be `null` (the `?? null` is already there) and now covers only trucks with a known odometer. Show how many trucks it covers.
- [ ] `views/profitability/tripPnlModel.js:68` — already treats a non-numeric `totalCostInr` as unknown. Keep it.
- [ ] `views/OverviewView.jsx:45` — the health score: `components.utilization.penalty` can be `null` → show "component skipped", not a good/bad score.

### Place Hub — `pages/PlaceHub/`
- [ ] `intelligence/PlaceIntelligenceService.js:213` — `includeLowConfidence` still filters `lowConfidence: true`. A `null` site is now "unjudged"; decide whether unjudged sites are shown at all.

### Performance → Leaderboards — `pages/Performance/`
- [ ] `LeaderboardsTab.jsx:171` — show `meta.tripsWithUnknownKm` ("N trips not measured") and treat a `null` ₹/km as "—".

### Fleet View / Vehicle 360 — `services/fleetViewService.js`, `pages/Vehicle360/`
- [ ] `fleetViewService.js:149` — the digest now carries `runs.unknownKm`, `runs.coverage`, `runs.kmPartial`, `runs.tripSummary` and `why.reason`. Show the "Unknown distance" card.
- [ ] `fleetViewService.js:54` — the track segments' km is time-prorated now; do not compare a segment sum with the trip km.

### Tolls — `pages/Tolls/`
- [ ] `fleetViewService.js:244` — a vehicle whose road was not matched now answers `status: "PARTIAL"` with `reason: "ROAD_NOT_MATCHED"`. Show it as partial.

---

## 6. No frontend change needed

These parts of the PR were checked and change nothing the browser can see. You do not have to do anything for them.

| Change | Why it is internal | Backend evidence |
|---|---|---|
| Road-matching cron now rotates orgs and uses time slices | The cron does less work per night; the API answers the same way | `app/modules/roadMatch/roadMatch.cron.js:62`, `:134` |
| Road matching counts **owned** trucks only (`OWNED` / `OTHER_ORG` / `UNLISTED`) | It changes which GPS traces are matched, not what an endpoint returns | `app/modules/vehicle/vehicleOwnership.service.js:43`, `:44`, `:45` |
| Site discovery and road-edge stats skip other org's trucks | Same: fewer places and edges are created | `app/modules/roadNetwork/edgeStats.service.js:511`; `app/modules/routeIntelligence/routeIntelligence.service.js:358` |
| Valhalla errors: known "no match" codes are unmatchable, other 4xx now count as failures | The router used to swallow them | `app/modules/valhalla/valhallaErrors.js:1` |
| Road-edge lineage across map rebuilds, corridors re-signed for a new tileset | Only the internal road graph changes | `app/modules/roadNetwork/edgeLineage.service.js:1`; `app/modules/roadNetwork/corridorLineage.service.js:70` |
| The road matcher now uses the truck costing profile | Internal routing choice | `app/modules/roadMatch/matchCascade.service.js:20` |
| One IST time helper replaces private copies | Same instants, one place | `app/utils/istTime.js:49` |
| A lint rule bans `?? 0` on measured quantities | Build-time only | `eslint-rules/no-unknown-as-zero.js:1` |
| Learned-parameter registry (truck → org → pooled → prior) | Same answers, better estimates | `app/modules/tripEconomics/learning/learnedParam.js:1` |
| Ledger default-role allocation fixed (no duplicate shares) | Fixes the ledger rows, not the API shape | `app/modules/ledger/ledger.service.js:326` |
| Track speed limits fitted per truck | Internal limit source | `app/modules/roadMatch/trackLimits.service.js:175` |
| Superseded rows are never read again | Internal filter | `app/utils/activeRows.js:1` |
| Job report (failed / skipped / truncated counts) on every cron | Only the cron log reads it | `app/utils/jobReport.js:5` |
| Trip lineage keeps an owner confirmation when a recompute moves a trip | Keeps the old rows linked to the new one | `app/modules/tripEconomics/autoTripV2.service.js:823` |
| Loading tests and audit scripts | No runtime effect | `scripts/audit-laden-km.js:1` |

---

## 7. How to check this guide against the code

Every backend reference above is a `path:line` in the branch `feat/wave-2-integrated-2026-11-08`:

```
git show HEAD:app/modules/ownerValue/ownerValue.service.js | sed -n '723p'
```

Every frontend reference is a `path:line` in the reference tree `frontend/src` of the frontend repo
(frontend `origin/main` as of 2026-11-09). Paths that are marked "not used by the frontend yet"
mean the grep over `frontend/src` returned nothing for that field.

**The three questions to ask when you review a card:**

1. Does the card print a number where the API sent `null`? → It must print "—".
2. Does the card add a `null` into a sum, a mean or a percentage? → It must not.
3. Does the card claim completeness it does not have? → Show `kmPartial`, `coverage`,
   `tripsWithUnknownKm` or `truncated` next to it.
