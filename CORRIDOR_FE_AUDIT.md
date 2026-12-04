# CORRIDOR_FE_AUDIT.md — frontend audit for the corridor rebuild

Scope: `frontend/src` only. Audit date: 2026-11-11. Branch `fix/corridor-hold-and-imports-nav`.
**No code change was made for this audit** — findings only (Part 1 of the brief was separate).

## 1. The backend changes this audit assumes

| Id | Backend change |
|----|----------------|
| (a) | `RouteCorridors` are rebuilt from root places: old corridors get `supersededAt` set and `usableForDeviation:false`; **new** corridor `_id`s appear. |
| (b) | New corridor fields: `tooWindingForDeviation`, `renderPathKm`, `routeBaseKm`, `routeRatio`, `routeRatioBasis`, `routeRatioLimit`, `p90PathHoleKm`. |
| (c) | Some `CORRIDOR` detours are saved with `hidden:true`, `hiddenReason:'EXTRA_KM_UNMEASURABLE'` and `extraKmEstimate:null` (was `0`). |

## 2. Verdict up front

* **No crash anywhere.** Every `extraKmEstimate` read in the UI is guarded by `extraKnown()`/`!= null`, so `null` renders as `—`, never `NaN` and never a thrown `toFixed`. No `toFixed`/arithmetic on a nullable `extraKmEstimate` is unguarded.
* **No stale corridor id in a URL, a cache or `localStorage`.** `corridorId` is never read by the frontend (it exists only in the Zod schema), corridors are cached in memory per page mount only, and no corridor/deviation id is persisted anywhere.
* **No site-key coupling.** `originKey`, `destinationKey` and `site_<lat>_<lng>` have **zero** occurrences in `frontend/src`; the `site:<id>` strings that do appear (`pages/LiveTracking/placePanelModel.js:8`, `pages/PlaceHub`, `pages/Mileage`) are *place* ids and are unrelated to `RouteCorridors`.
* The real damage is: **hidden detours are still shown and counted (c)**, **superseded corridor geometry is still drawn as "Usual route" (a)**, and **the new (b) fields are invisible, so the UI cannot explain a missing/odd detour**.

## 3. Every consumer, file:line

### 3.1 Transport / service layer

| file:line | reads | broken by |
|---|---|---|
| `frontend/src/services/RouteHubService.js:182-207` | `GET /api/route-deviation/events` → `records[]`, `summary` | (c) the request sends **no** "exclude hidden" filter (`params` = vehicle/q/from/to/status/leg/linked/autoTripId/minExtraKm/page/limit). Hidden detours come back and are rendered. |
| `frontend/src/services/RouteHubService.js:214-219` | `GET /api/route-deviation/events/:id` → `event`, `corridor{line,band,sampleCount}` | (a) the detail embeds the **event's own corridor**; for an event that references a superseded corridor the old geometry is returned and drawn. (c) a hidden event still opens and shows "Estimate unavailable". |
| `frontend/src/services/RouteHubService.js:222-229` | `PUT /api/route-deviation/events/:id/review` | (c) a hidden detour can still be "reviewed" from the UI — the backend saved it as unusable, the frontend offers it as actionable. |
| `frontend/src/services/RouteHubService.js:231-233` | `GET /api/route-intelligence/corridors` (raw, unparsed — no Zod) | (a) superseded corridors come back unfiltered; (b) the new fields arrive but are never read. |
| `frontend/src/services/RouteHubService.js:239-246` | `GET /api/route-profitability/routes` | not corridor-bound. |
| `frontend/src/pages/ErpTrips/TripDashboardService.js:58` | `GET /api/corridor-eta/stats` (min/p25/median/p75/max per lane) | (a)/(b) *indirectly*: if the rebuild changes which lane rows exist, the "Usual on this lane" line goes blank/stale. Note `p90PathHoleKm` (b) is **not** the lane p90 — do not wire them together. |
| `frontend/src/pages/ErpMasters/ErpMasterService.js:119`, `frontend/src/pages/Trip/services/TripService.js:144` | `GET /api/routes` (route **master**, not `RouteCorridor`) | unaffected, but verify the route master still lists every root place after the rebuild, or the trip/rate pickers lose options. |
| `frontend/src/utils/axiosConfig.js:34` | slow-read prefix `/api/route-intelligence` | unaffected. |

### 3.2 Schema

| file:line | reads | broken by |
|---|---|---|
| `frontend/src/schemas/routeDeviation.schema.js:29` | `corridorId` (typed, never used) | (a) typed but unread — the frontend cannot tell that an event points at a superseded corridor. |
| `frontend/src/schemas/routeDeviation.schema.js:51` | `extraKmEstimate` (nullable `num`) | (c) `null` is accepted → passes through as `null`. Schema is `.passthrough()`, so `hidden`/`hiddenReason` also survive parsing **without** a schema change. |
| `frontend/src/schemas/routeDeviation.schema.js:103-113` | `corridor{label,bufferKm,sampleCount,band,bandTruncated,line}` | (a) no `supersededAt`/`usableForDeviation` on the embedded corridor → the frontend cannot mark the band as stale. |

### 3.3 Route Hub — corridor surfaces

| file:line | reads | broken by |
|---|---|---|
| `frontend/src/pages/RouteHub/RouteHubPage.jsx:69-83` | `getCorridors()` → `c._id`, `c.name`, `c.origin?.city`, `c.destination?.city`, `c.distanceKm \|\| c.routeDistanceKm` (mapped at `:73-78`) | (a) **no filter** on `supersededAt` / `usableForDeviation` → superseded corridors keep appearing in the corridor search; their old `_id` is used as the suggestion key (`:74`, `:158`). (b) if the rebuilt record drops `distanceKm`/`routeDistanceKm` in favour of `renderPathKm`/`routeBaseKm`, the suggestion sub-label silently becomes the string "Authorized Route" (`:160`) — a **blank km**. |
| `frontend/src/pages/RouteHub/RouteHubPage.jsx:154-170` | corridor suggestions; navigates by **name** (`go('deviation', { q: name })`), never by id | (a) not a stale-id bug (the id never reaches a URL), but the entry itself is stale. (b) same blank-km problem. |

### 3.4 Route Hub — deviation surfaces

| file:line | reads | broken by |
|---|---|---|
| `frontend/src/pages/RouteHub/views/DeviationView.jsx:50-67` | fetch + `data.summary?.open ?? data.openCount` (badge `:62`) | (c) the badge counts hidden detours → **wrong number** on the Route Hub tab badge. |
| `frontend/src/pages/RouteHub/views/DeviationView.jsx:69-74` | `summary`, `records` → `groupByTrip(rows)` | (c) hidden detours become rows and groups; the group's first event can be a hidden one, so the group title/number comes from a hidden detour. |
| `frontend/src/pages/RouteHub/views/DeviationView.jsx:109-117` | KPI "Open — please review" = `summary?.open` | (c) wrong number (hidden included). |
| `frontend/src/pages/RouteHub/views/DeviationView.jsx:175-185` | CSV export writes `d.extraKmEstimate` (`:179`) | (c) `null` → empty cell (good, no `0`); but hidden detours are exported as rows — the export and the screen disagree once hidden rows are filtered out of the screen. |
| `frontend/src/pages/RouteHub/views/deviation/deviationRules.js:45-50` | `extraKnown(d)`: `source==='ROAD_ENGINE'`, `enrichment.status==='UNAVAILABLE'`, `extraKmEstimate == null`, and the "measured zero" rule `extraKmEstimate===0 && maxOffKm>=1` | (c) `null` → **not known** → correct. The `===0` clause becomes dead for hidden detours (they are `null` now) — harmless, but the *meaning* of "0 measured" is lost. (b) no use of `routeRatio`/`routeRatioLimit` → an over-limit detour cannot be labelled "uncertain". |
| `frontend/src/pages/RouteHub/views/deviation/deviationRules.js:56-59` | `costKnown(d)` | (c) `null` extra → cost unknown → `—` (correct). |
| `frontend/src/pages/RouteHub/views/deviation/deviationRules.js:68-81` | `groupTotals()` → `sumKnown(...)` over **all** events | (c) hidden detours enter the denominator `total` and the `extraUnknown` count → "N of M detours not measured" is **wrong** (M includes detours the backend hid). |
| `frontend/src/pages/RouteHub/views/deviation/deviationRules.js:87-89` | `notMeasuredNote(unknown, total)` | (c) same wrong denominator. |
| `frontend/src/pages/RouteHub/views/deviation/deviationRules.js:156-174` | group title: `corridorLabel` (`:159`) → `extraKm`/`extraKmEstimate` (`:160-163`) → `offRouteKm` → `maxOffKm` | (a) `corridorLabel` is the **old** corridor's label — after a rebuild the label can name a corridor that no longer exists. (c) `extra` is `null` → `extra != null` guard → falls through to "Unscheduled Fleet Transit" (no NaN, no crash). |
| `frontend/src/pages/RouteHub/views/deviation/DeviationFeed.jsx:118-125` | `extraKnown(d) ? '+'+Number(d.extraKmEstimate).toFixed(1)+' km' : '—'` | (c) safe: `null` → `—`. But a **hidden** row is still printed here. |
| `frontend/src/pages/RouteHub/views/deviation/DeviationFeed.jsx:138-142` | `{d.source === 'ROAD_ENGINE' ? 'Off-route distance only' : 'Estimate unavailable'}` | (c) this is the string the brief calls out: a hidden detour shows exactly "Estimate unavailable", i.e. the UI says "we could not measure it" for a row the backend decided to hide. |
| `frontend/src/pages/RouteHub/views/deviation/DeviationDetail.jsx:27` | `km(n, digits)` → `n == null ? '—' : Number(n).toFixed(digits)` | (c) safe on `null`. |
| `frontend/src/pages/RouteHub/views/deviation/DeviationDetail.jsx:175-179` | `extraKnown(event) ? '+'+km(event.extraKmEstimate) : '—'` | (c) safe; a hidden event still opens and shows `—`. |
| `frontend/src/pages/RouteHub/views/deviation/DeviationDetail.jsx:144-150` | legend "Usual route (from `corridor.sampleCount` trips) · band sampled" | (a) the corridor behind the event is superseded but the legend still says "Usual route" as if current. |
| `frontend/src/pages/RouteHub/views/deviation/deviationDetailModel.js:86` | `usualRoute` = `roadEngine.usualRoute` ?? `usualRoute` ?? `corridor.line` | (a) falls back to the **old corridor's** line → the map draws the superseded route as the usual route. |
| `frontend/src/pages/RouteHub/views/deviation/deviationDetailModel.js:104-110` | `cost`, `extraKnown`, `extraKmEstimate: event.extraKmEstimate ?? null` | (c) safe (`?? null`). |
| `frontend/src/pages/RouteHub/views/deviation/deviationMapModel.js:98-100` | `corridor.band` → `corridor.line` → `detail.usualRoute`; slices the usual line to exit/rejoin | (a) **main (a) impact**: the superseded corridor's geometry is drawn as "the usual route" for old events → the map is wrong (the exit/rejoin are computed against a route the fleet no longer uses). |
| `frontend/src/pages/RouteHub/views/deviation/deviationMapModel.js:109-112` | `roadEngine.geometry.offRoute` → `detour.path` | unaffected. |
| `frontend/src/pages/RouteHub/views/overview/DeviationModule.jsx:14-25` | `openDev[]`, `summary` → `groupTotals(openDev)` (`:18`), `summary.open` (`:15`), `notMeasuredNote(totals.extraUnknown, totals.total)` (`:24-25`) | (c) the open-detour count and the "not measured" note both include hidden detours → **wrong numbers**. |
| `frontend/src/pages/RouteHub/views/overview/DeviationModule.jsx:66-76` | `extraKmIsKnown ? '+'+extraKm.toFixed(1) : '—'` (`:70`) | (c) safe: `extraKm` is `null` only when `extraKnown===0`, and the branch is guarded by `extraKmIsKnown`. No NaN. |
| `frontend/src/pages/RouteHub/views/overview/DeviationModule.jsx:116-120` | `d.offRouteKm` → `extraKnown(d) ? '+'+d.extraKmEstimate+' km' : '—'` | (c) safe; hidden rows still listed. |
| `frontend/src/pages/RouteHub/views/OverviewView.jsx:41` | `GET /api/route-deviation/events?status=OPEN&limit=100` | (c) the 100 most recent open detours can now be **all hidden** → the overview card is empty/blank while the owner still has real open detours further down. |
| `frontend/src/pages/RouteHub/views/ReplayView.jsx:147` | `getDeviationEvents({vehicle, window, limit:50})` | (c) hidden detours can be drawn on the replay trail (`pages/AutoTrips/tripDeviations.js:31-45` builds the red segments from `d.geometry`/`d.startedAt`) — a hidden detour is still drawn as a detour on the map. |
| `frontend/src/pages/Intelligence/DetoursTab.jsx:19-35` | only builds a link into the replay/deviation screens | (c) inherits everything above; no field read of its own. |

### 3.5 Auto-trip surfaces

| file:line | reads | broken by |
|---|---|---|
| `frontend/src/pages/AutoTrips/AutoTripDetailPage.jsx:113-119` | `getDeviationEvents({autoTripId, ...devWindow, limit:100})` → `records` | (c) hidden detours are listed on the trip card. |
| `frontend/src/pages/AutoTrips/TripDeviationsCard.jsx:54-61` | `maxOffKm` (`:55`), `extraKnown(d) ? '+'+Number(d.extraKmEstimate).toFixed(1)+' km' : '—'` (`:56-58`), `costKnown(d)` (`:59-61`) | (c) safe on `null` (no NaN/throw) — but the card shows a hidden, unmeasurable detour with a dash and no reason. |
| `frontend/src/pages/AutoTrips/TripDeviationsCard.jsx:73` | `deviationHref(d._id)` → `/route-hub?tab=deviation&d=<eventId>` | (a) **event** id, not corridor id — unaffected by the corridor rebuild. |
| `frontend/src/pages/AutoTrips/tripDeviations.js:31-45` | `d.geometry.exitPoint/rejoinPoint`, `d.startedAt/endedAt` | (c) hidden detours still produce red segments on the trip map. |

### 3.6 ERP / other corridor-ish surfaces

| file:line | reads | broken by |
|---|---|---|
| `frontend/src/pages/ErpTrips/detail/laneFactsModel.js:47-53` | lane ETA percentiles `row.p50/median`, `row.p75`, `row.p90` from `/api/corridor-eta/stats` | (a)/(b) *indirectly*: rebuilt corridors can change the lane rows → blank/stale "Usual on this lane". `p90PathHoleKm` (b) is a different quantity — must not be substituted here. |
| `frontend/src/pages/ErpTrips/detail/TelematicsPanel.jsx:68-70` | `v.extraKm`, `v.extraKmPct` (telematics facts, **not** a deviation) | not affected by (c); `null` already renders `—`. |
| `frontend/src/pages/DailyDigest/ownerReportModel.js:150-151` | column labels `corridor`, `extraKm` (SAP/daily-digest table) | not affected; unrelated source. |

## 4. Ranked minimum frontend fixes

1. **Stop showing hidden detours** (c) — the single biggest wrong-number bug.
   * `frontend/src/pages/RouteHub/views/DeviationView.jsx:70` — filter `records` before `groupByTrip` (and before the badge at `:62` / KPIs `:109-117`).
   * `frontend/src/pages/RouteHub/views/OverviewView.jsx:41` — filter `records` (or pass `status=OPEN` **and** exclude hidden) before it reaches `DeviationModule`.
   * `frontend/src/pages/AutoTrips/AutoTripDetailPage.jsx:119` — filter `records`.
   * `frontend/src/pages/RouteHub/views/deviation/deviationRules.js:45` — add one shared `isHidden(d) => d?.hidden === true` helper next to `extraKnown`, so all four places agree.
2. **Exclude hidden detours from the totals and the note** (c) — `frontend/src/pages/RouteHub/views/deviation/deviationRules.js:68-81` (`groupTotals`: drop hidden from `total`/`extraUnknown`) and `frontend/src/pages/RouteHub/views/overview/DeviationModule.jsx:18-25`.
3. **Say *why* a number is missing** (c) — `frontend/src/pages/RouteHub/views/deviation/DeviationFeed.jsx:138-142`: use `d.hiddenReason` (`EXTRA_KM_UNMEASURABLE` → "Extra km not measurable") instead of the generic "Estimate unavailable"; same at `frontend/src/pages/RouteHub/views/deviation/DeviationDetail.jsx:175-179`.
4. **Filter superseded corridors out of the search** (a) — `frontend/src/pages/RouteHub/RouteHubPage.jsx:72-79`: skip `c.supersededAt` or `c.usableForDeviation === false`.
5. **Do not draw a superseded corridor as "Usual route"** (a) — `frontend/src/pages/RouteHub/views/deviation/deviationMapModel.js:98-100` (skip `corridor.line`/`band` when the corridor is superseded) and `frontend/src/pages/RouteHub/views/deviation/DeviationDetail.jsx:144-150` (label it "usual route rebuilt").
6. **Read the new corridor fields** (b) — `frontend/src/pages/RouteHub/RouteHubPage.jsx:76` (`distanceKm || routeDistanceKm || renderPathKm || routeBaseKm`) and `:160` (sub-label); surface `routeRatio`/`routeRatioLimit`/`routeRatioBasis` next to the extra-km figure at `frontend/src/pages/RouteHub/views/deviation/DeviationFeed.jsx:118-125` and `frontend/src/pages/RouteHub/views/deviation/DeviationDetail.jsx:175-179`; mark `tooWindingForDeviation` corridors in the same place. Without this the owner sees "—" with no reason whenever (b)'s limits bite.
7. **Document the new fields in the schema** (a)/(b)/(c) — `frontend/src/schemas/routeDeviation.schema.js:29-51` and `:103-113`: add `hidden`, `hiddenReason`, `supersededAt`, `usableForDeviation`, `renderPathKm`, `routeBaseKm`, `routeRatio`, `routeRatioLimit`, `tooWindingForDeviation`. Not strictly required (`.passthrough()` keeps them), but it makes the contract explicit and gives the fix in items 1/4/5 typed fields.
8. **Keep the lane p90 apart from `p90PathHoleKm`** (b) — `frontend/src/pages/ErpTrips/detail/laneFactsModel.js:47-53`; blank-safe the "Usual on this lane" line when a rebuilt corridor removes the lane row.
9. **Low: hide the review action for hidden detours** (c) — `frontend/src/pages/RouteHub/views/DeviationView.jsx:89` (the `reviewDeviationEvent` mutation and the row/feed review buttons) and `frontend/src/pages/RouteHub/views/deviation/DeviationDetail.jsx`, so an unusable detour cannot be "reviewed" against the hidden flag.

## 5. Explicitly *not* broken (checked, no fix needed)

* `extraKmEstimate: null` never produces `NaN`, `Infinity` or a thrown `toFixed` — every read is guarded (`deviationRules.js:45-50`, `DeviationFeed.jsx:121-123`, `TripDeviationsCard.jsx:56-58`, `DeviationDetail.jsx:27,177`, `DeviationModule.jsx:70`, `deviationDetailModel.js:110`, `utils/measured.js` `sumKnown`).
* `0` is never shown where `null` should read "unknown" — `extraKnown()` treats `null` as unknown and the zero-rule at `deviationRules.js:49` still rejects "measured 0 with a real off-route distance".
* No corridor id is written to a URL, `localStorage`, `sessionStorage` or a cache key anywhere in `frontend/src`; the corridor cache is in-memory only (`frontend/src/pages/RouteHub/RouteHubPage.jsx:46,69`).
* `originKey` / `destinationKey` / `site_<lat>_<lng>` do not exist in the frontend, so the new place-rooted corridor keys cannot break a lookup.
* The deviation **event** id in the URL (`frontend/src/pages/AutoTrips/tripDeviations.js:49`) survives the corridor rebuild, so no deep link goes stale.
