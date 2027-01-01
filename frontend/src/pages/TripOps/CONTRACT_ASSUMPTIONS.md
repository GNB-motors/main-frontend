# Trip Operations: what the frontend reads from `/api/ops/v1`

For the backend developer building the endpoints in
`main-backend/docs/ops/2026-11-29-operations-and-eway-bill-decisions.md` §4.
The handoff fixes the paths; it does not fix the response shapes. These are the
shapes the screens in `src/pages/TripOps/` and the Trip details page read. Field
names follow the backend models drafted on `main-backend` branch
`feat/trip-operations-backend` (`app/modules/tripLoad/tripLoad.model.js`,
`downtimeEpisode.model.js`, `taxonomy/tag.model.js`).

**Status: a proposal.** `/api/ops/v1` does not exist yet. These shapes are to be
agreed in the backend PR first; this frontend merges after that, with whatever
changed there copied here. If the backend answers differently, change it there or
here, but keep the two in step. The schemas in `src/schemas/tripOps.schema.js` are permissive, so a drift
is logged (Sentry tag `schema.drift`), not shown as an outage.

## Conventions

- Every response is `{ status: 'success', data }`. The client reads `data`.
- **Writes** send an `Idempotency-Key` header, **one key per form**: the page
  makes it on the first Save and sends the same key on every retry of that form
  (a timeout, a network drop, a Save again after a 409), until a save succeeds.
  Only a success starts a new key. The server stores a key with the write it
  applied (24 h, handoff §8 rule 9) and answers a repeat with the first answer;
  it does not store a key for a write it refused (4xx), so the retry with the
  fresh `rev` goes through. A stored key with a different body is `422`, shown
  as the server's message.
- **Edits** send `rev`, the version the page last read. A newer version on the
  server is `409` with `data: { yours, current }`. The page shows `current`.
- **A number that may be unknown** is a `Measured` object, never a bare `0`:
  `{ value: number|null, basis: 'ACTUAL'|'ESTIMATED'|'UNKNOWN'|'PEER_ESTIMATE'|'DEFAULT', source?: string, missing?: string[] }`.
- **Warning windows come from the server**, set per org like the other
  thresholds: an e-way bill, pass or registration the org should act on soon is
  marked `expiring: true` (or the `EXPIRING` flag). The page has no expiry
  cutoff of its own; it only knows "expired" from `validUpto`.
- **Lists** are keyset: `?limit` (≤ 100) and `?cursor`, answered as `{ items, nextCursor }`.
- **Access follows trip access** (owner, 29 Nov 2026): whoever sees Trips sees
  every Trip Operations page and tab. The frontend does not check the
  `tripLoads` / `vehicleDowntime` / `tripCosts` / `gstIntegration` flags from the
  handoff doc (D8); the backend should gate `/api/ops/v1` the same way as the
  trip routes. A `404` shows "not available yet" in that card only. Wrong
  role → `403`.
- Dates are ISO strings. Ids are strings.
- `TagRef` = `{ tagId, path, label? }`. `path` looks like `COST/TOLL/FASTAG`.
- A list filter that takes several values sends them comma-separated
  (`status=UNMATCHED,SUGGESTED`).
- Any row that points at a trip carries the trip's `_id` as `tripId` as well as
  its key: the trip page route is `/auto-trips/:id` (by `_id`). Without it the
  cell says the trip cannot be opened from here.

## Shapes

`Load` (TripLoad plus what is worked out from it):

```
{ _id, rev, status: 'OPEN'|'DELIVERED'|'BILLED',
  vehicleId, vehicleReg, vehicleRegRaw, vehicleNotInFleet,
  trip: { autoTripKey, autoTripId, linkedBy: 'AUTO'|'USER'|null, confidence, linkedAt },
  candidates: [{ autoTripKey, pickupAt, dropAt, pickupName, dropName }],
  refAt, origin, destination,
  material: { text, hsn, tag: TagRef },
  loaded:    { qty, unit, unitRaw, source, at },
  delivered: { qty, unit, unitRaw, source, at },
  shortage:  { shortage, gain, unit, reason },      // gain when delivered > loaded
  freight:   Measured & { frozen },
  tonnes: number|null,
  rate: { amount, unit: 'PER_MT'|'PER_KL'|'PER_KG'|'PER_TRIP'|'PER_KM'|'FLAT', source: 'RATE_CARD'|'DO'|'MANUAL', rateCardId, billOn, note },
  parties: { seller, buyer, freightPayer, requestedBy, broker: Party,
             truckOwner: { kind: 'OWN'|'HIRED', name }, freightTerms, lrTerms },
  docs: [{ _id, kind: TagRef, number, fileKey, fileName, url?, ocr: { status, confidence }, source, documentAt, attachedAt, phase: 'BEFORE'|'DURING'|'AFTER'|'UNKNOWN' }],
  ewbs: [{ _id, number, inboundEwbId, ewbDate, validUpto, vehicleOnEwb, status, transporterGstin,
           partB: { status: 'NONE'|'PENDING'|'OK'|'FAILED', vehicle, at, error },
           extend: { status: 'NONE'|'REQUESTED'|'NOT_AVAILABLE'|'OK'|'FAILED', reason, error } }],
  passes: [Pass], authorisations: [Authorisation], gateEvents: [GateEvent],
  pod: { receivedAt, deliveredQty, unit, photoKeys, note },
  billed: { at, ref, freightInr, changedAfterBilling },
  erpTripId, doId, consignmentId }
```

`Party` = `{ partyId, name, gstin }`.
`Pass` = `{ _id, kind: 'ETP'|'ISTP'|'MINING_CHALLAN'|'DAE_PERMIT'|'AERB_CONSENT', state, portal, passNumber, holder, mineralText, grade, qty: { tare, gross, net, unit }, vehicleReg, origin, destination, distanceKm, issuedAt, validUpto, verification: { status: 'UNVERIFIED'|'VERIFIED'|'NOT_FOUND'|'MISMATCH', at, source }, checks?: [{ code, ok, message }] }`.
`Authorisation` = `{ _id, kind: 'NOMINATION'|'INDENT'|'PLACEMENT'|'SAP_DELIVERY'|'DO_TRUCK_ALLOTMENT'|'GATE_PASS', number, issuedBy: Party, validFrom, validUpto, qtyAllotted, status }`.
`GateEvent` = `{ _id, stage: 'NOMINATED'|'REPORTED'|'TARE'|'LOADED'|'GROSS'|'GATE_OUT'|'REJECTED', at, weightKg, reason: TagRef, source: 'GEOFENCE'|'DOCUMENT'|'MANUAL', note }`.

`Episode` (DowntimeEpisode plus what is worked out):

```
{ _id, rev, vehicleId, registrationNumber, startedAt, endedAt, since,
  openedBy, confidence: 'CONFIRMED'|'SUSPECTED', kind: 'BREAKDOWN'|'PLANNED'|'UNKNOWN',
  currentStage, waitingFor: TagRef, place: { name, lat, lng },
  stages: [{ _id, stage, waitReason: TagRef, at, note }],
  cause: { components: [TagRef], description, source },
  promises: [{ _id, expectedReadyAt, at, promisedBy, note }],
  promiseDrift: number,                                // times the promised date moved
  links: { incidentId, tripKey, tripLoadIds, expenseIds },
  history: { p50Hours, p80Hours, n, basis: 'WORKSHOP_COMPONENT'|'COMPONENT'|'POOLED'|'NONE' },
  overdue: { is: boolean, reason },
  loss: { perDay: { value: number|null, basis: 'ACTUAL'|'PEER_ESTIMATE'|'UNKNOWN',
                    source, n?, reason? } } }
```

`loss.perDay` is the truck's earning per day from backend #662, the same number
the risk view uses: its own last 90 days (ErpTrip `loadedQty` × DO `sbRate`) is
`ACTUAL`; same-model trucks in the org is `PEER_ESTIMATE` with `n`; no data is
`value: null` with `reason`, never 0 and never a constant. The page works loss so
far = `perDay.value` × hours since `since` ÷ 24, ticking on screen. There is no
second rate.

`Cost` (Expense): `{ _id, rev, title, amount, isRefund, expenseDate, tags: [TagRef], category, vehicle: { _id, registrationNumber }, driver: { _id, name }, autoTripKey, paymentMode, paidBy: { kind, name }, note, receipt: { url, uploadStatus } }`.

`GstBranch`: `{ _id, name, gstin, transporterId, registeredOnGsp, setup: { state: 'GSTIN_MISSING'|'CREDS_MISSING'|'NOT_REGISTERED_ON_GSP'|'READY', missing: string[] }, sync: { status: 'NOT_CONFIGURED'|'READY'|'OK'|'FAILED'|'AUTH_FAILED', lastAttemptAt, lastOkAt, lastError, lastPulled, lastNew }, canSync, integrationOn? }`. `integrationOn: false` means pulls are switched off at GNB.

`Ewb` (InboundEwb row): `{ _id, ewbNumber, ewbDate, validUpto, ewbStatus, transporterGstin, branch: { _id, name }, generatorGstin, partyGstin, vehicleNumber, fromPlace, toPlace, material, qty, qtyUnit, sourceInvoiceNumber, matchStatus: 'UNMATCHED'|'SUGGESTED'|'LINKED'|'IGNORED', matchScore, matchReason, suggestedTrip: { key, pickupAt, dropAt, pickupName, dropName }, tripLoadId, matchedConsignmentId, pulledAt, expiring }`. `expiring` is true when `validUpto` is inside the org's warning window.

## Endpoints

| #   | Call                                    | Request the page sends                                                                                              | `data` the page reads                                                                                                                                                                       |
| --- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `GET /tags`                             | `domain?`, `includeHidden?`                                                                                         | `{ tags: [{ _id, domain, key, label, parentId, path, depth, system, hidden, rev }] }`                                                                                                       |
| 2   | `POST /tags`                            | `{ domain, parentId?, label }`                                                                                      | `{ tag, alreadyExisted }`                                                                                                                                                                   |
| 3   | `PATCH /tags/:id`                       | `{ label?, hidden?, rev? }`                                                                                         | `{ tag }`                                                                                                                                                                                   |
| 4   | `GET /trips/:tripKey/loads`             | —                                                                                                                   | `{ trip: { key, requestedKey, superseded }, loads: [Load] }`                                                                                                                                |
| 5   | `POST /loads`                           | `{ tripKey?, vehicleId? \| vehicleReg?, material, origin, destination, loaded, rate?, parties?: { freightPayer } }` | `{ load, warnings: [string] }`                                                                                                                                                              |
| 6   | `PATCH /loads/:id`                      | `{ rev, …changed fields }`                                                                                          | `{ load, warnings }`                                                                                                                                                                        |
| 7   | `POST /loads/:id/documents`             | `{ kind: TagRef, number?, fileName, mimeType, documentAt? }`                                                        | `{ doc, upload: { url, method, headers, fileKey } }` — the page PUTs the file to `upload.url`                                                                                               |
| 8   | `POST /loads/:id/pod`                   | `{ rev, receivedAt, deliveredQty, unit, note?, photoKeys? }`                                                        | `{ load }`                                                                                                                                                                                  |
| 9   | `POST /loads/:id/link`                  | `{ rev, tripKey }`                                                                                                  | `{ load }`                                                                                                                                                                                  |
| 10  | `DELETE /loads/:id/link?rev=`           | —                                                                                                                   | `{ load }`                                                                                                                                                                                  |
| 11  | `GET /loads?unlinked=1`                 | `vehicleId?`, `from?`, `to?`, `limit`, `cursor`                                                                     | `{ items: [Load], nextCursor }` (with `candidates`)                                                                                                                                         |
| 12  | `GET /rate-cards`                       | `partyId?`, `status?`, `limit`, `cursor`                                                                            | `{ items: [{ _id, partyId, party: { name }, routeId, route: { name }, material, materialTag, rate, unit, billOn, effectiveFrom, effectiveTo, status }], nextCursor }`                       |
| 13  | `POST /rate-cards`                      | `{ partyId, routeId?, material?, materialTag?, rate, unit, billOn?, effectiveFrom }`                                | `{ rateCard }`                                                                                                                                                                              |
| 14  | `GET /rate-cards/resolve`               | `partyId`, `material?` (text), `materialTag?` (MATERIAL tag path), `routeId?`, `on?`                                | `{ found, rate, unit, billOn, rateCardId, matchedOn: 'PARTY_MATERIAL_ROUTE'\|'PARTY_MATERIAL'\|'PARTY', effectiveFrom }` or `{ found: false, reason }`                                      |
| 15  | `GET /gst/ewbs`                         | `status?`, `branchId?`, `gstin?`, `q?`, `limit`, `cursor`                                                           | `{ items: [Ewb], nextCursor }`                                                                                                                                                              |
| 16  | `POST /gst/ewbs/:id/attach`             | `{ tripKey }`, `{ tripKey, newLoad: true }` or `{ loadId }`                                                         | `{ ewb, load }`; 409 with `data.loadIds` when the trip has several loads, and the page asks which one                                                                                       |
| 17  | `POST /gst/ewbs/:id/ignore`             | `{ reason? }`                                                                                                       | `{ ewb }`                                                                                                                                                                                   |
| 18  | `POST /loads/:id/ewb/part-b`            | `{ ewbId, vehicleReg }`                                                                                             | `{ ewb }` (`partB.status: 'PENDING'`; never blocks)                                                                                                                                         |
| 19  | `POST /loads/:id/ewb/extend`            | `{ ewbId, reason }`                                                                                                 | `{ ewb }` (`extend.status` may be `NOT_AVAILABLE` until the provider path is confirmed, or `UNCONFIRMED` when the portal gave no clear answer)                                              |
| 20  | `GET /gst/branches/:id/status`          | —                                                                                                                   | `{ branch: GstBranch }`                                                                                                                                                                     |
| 21  | `POST /loads/:id/passes`                | pass fields                                                                                                         | `{ load, pass, warnings }` (e.g. "same pass number on load …")                                                                                                                              |
| 22  | `PATCH /loads/:id/passes/:passId`       | `{ rev, …fields }` (`rev` = the load's)                                                                             | `{ load, pass }`                                                                                                                                                                            |
| 23  | `POST /loads/:id/passes/:passId/verify` | `{ status?, source? }`                                                                                              | `{ pass, portal: { name, url } }`                                                                                                                                                           |
| 24  | `GET /passes`                           | `status?`, `state?`, `expiringBefore?`, `limit`, `cursor`                                                           | `{ items: [{ loadId, tripKey, vehicleReg, pass: Pass, flags: ['EXPIRING'\|'EXPIRED'\|'MISMATCH'\|'REUSED'] }], nextCursor }`                                                                |
| 25  | `GET /vehicles/:id/compliance`          | —                                                                                                                   | `{ compliance: { registrations: [{ _id, portal, state, registrationNumber, validFrom, validUpto, note, expiring }], rev } }`                                                                |
| 26  | `PUT /vehicles/:id/compliance`          | `{ registrations, rev }`                                                                                            | `{ compliance }`                                                                                                                                                                            |
| 27  | `PUT /loads/:id/parties`                | `{ rev, parties }`                                                                                                  | `{ load }`                                                                                                                                                                                  |
| 28  | `PUT /loads/:id/authorisation`          | `{ rev, authorisations }`                                                                                           | `{ load }`                                                                                                                                                                                  |
| 29  | `GET /loads/:id/gate-events`            | —                                                                                                                   | `{ events: [GateEvent], turnaround: { gateInAt, gateOutAt, minutes } }`                                                                                                                     |
| 30  | `GET /document-packs`                   | —                                                                                                                   | `{ packs: [{ _id?, name, materialPath, state, partyId, beforeGateOut: [path], atDelivery: [path], source: 'ORG'\|'DEFAULT', rev }] }`                                                       |
| 31  | `PUT /document-packs`                   | `{ packs }`                                                                                                         | `{ packs }`                                                                                                                                                                                 |
| 32  | `GET /loads/:id/pack-status`            | —                                                                                                                   | `{ pack: { name, source }, beforeGateOut: [{ kind: TagRef, present, docId }], atDelivery: [same], dueBy: { beforeGateOut, atDelivery }, missingCount }`                                     |
| 33  | `POST /trips/:tripKey/costs`            | `{ tag: TagRef, amount, expenseDate, title?, paymentMode?, paidBy?, note?, isRefund?, confirmRefund? }`             | `{ cost, warnings }`                                                                                                                                                                        |
| 34  | `GET /trips/:tripKey/pnl`               | —                                                                                                                   | `{ revenue: Measured, costs: [{ tag: TagRef, amount: Measured, count }], totalCost: Measured, margin: Measured, perKm: Measured, km, asOf, degraded: [{ part, reason }], notes: [string] }` |
| 35  | `GET /costs`                            | `from?`, `to?`, `vehicleId?`, `tag?`, **`tripKey?`**, `limit`, `cursor`                                             | `{ items: [Cost], nextCursor }` — the trip page lists its costs with `tripKey`                                                                                                              |
| 36  | `GET /costs/summary`                    | `groupBy=vehicle\|month\|tag`, `from`, `to`                                                                         | `{ groupBy, rows: [{ key, label, total: Measured, count, km?, perKm?: Measured, revenue?: Measured }], total: Measured, asOf, degraded }`                                                   |
| 37  | `GET /downtime/open`                    | —                                                                                                                   | `{ items: [Episode], asOf }`                                                                                                                                                                |
| 38  | `GET /downtime`                         | `vehicleId?`, `from?`, `to?`, `limit`, `cursor`                                                                     | `{ items: [Episode], nextCursor }`                                                                                                                                                          |
| 39  | `GET /downtime/:id`                     | —                                                                                                                   | `{ episode: Episode, timeline?: [{ action, at, by }] }`                                                                                                                                     |
| 40  | `POST /downtime`                        | `{ vehicleId, startedAt, stage?, kind?, place?: { name }, cause?: { components, description } }`                    | `{ episode }`                                                                                                                                                                               |
| 41  | `POST /downtime/:id/stage`              | `{ rev, stage, at, waitReason?: TagRef, note? }`                                                                    | `{ episode }`                                                                                                                                                                               |
| 42  | `POST /downtime/:id/promise`            | `{ rev, expectedReadyAt, promisedBy?, note? }`                                                                      | `{ episode }`                                                                                                                                                                               |
| 43  | `POST /downtime/:id/close`              | `{ rev, endedAt, note? }`                                                                                           | `{ episode }`                                                                                                                                                                               |
| 44  | `PATCH /downtime/:id/cause`             | `{ rev, components: [TagRef], description? }`                                                                       | `{ episode }`                                                                                                                                                                               |
| 45  | `GET /downtime/stats`                   | `groupBy=component\|workshop\|vehicle`                                                                              | `{ rows: [{ key, label, episodes, closed, open, p50Hours, p80Hours, unknownReason }], asOf }`                                                                                               |
| 46  | `PATCH /trips/:tripKey/costs/:costId`   | `{ rev, …fields }`; `{ restore: true }` undoes a delete                                                             | `{ cost }`                                                                                                                                                                                  |
| 47  | `DELETE /trips/:tripKey/costs/:costId`  | —                                                                                                                   | `{ deleted: true, costId }`                                                                                                                                                                 |
| 48  | `GET /gst/branches`                     | —                                                                                                                   | `{ branches: [GstBranch] }`                                                                                                                                                                 |
| 49  | `POST /gst/branches/:id/sync`           | —                                                                                                                   | `{ pulled, new, matched }`, or `{ running: true }` when the pull takes longer than the request waits                                                                                        |

**Optional fields the pages use when present** (each reads `—` with a reason when absent)

- `[35]` each cost also carries `autoTripId`, so its trip link opens the trip directly.
- `[36]` the summary may add `refunds: { total: Measured, count }` and
  `withoutTrip: { count, total: Measured }` for the Refunds and "Costs with no trip" cards.
- `[12]` rate cards read `party.name` and `route.name`; a populated `partyId` / `routeId` also works.
- `[24]` and `[11]` rows carry `tripId` (see Conventions).
- `[25]` a truck with no compliance record yet answers `{ compliance: { registrations: [], rev: 0 } }`,
  not 404 (a 404 reads as "not available yet").
- `[32]` `missingCount: null` means not worked out. The trip header then shows the
  papers total as partial, never "Pack complete". It reads pack status for the
  first 10 loads of a trip and says the rest were not checked.
- `[36]` a row with `count: null` makes the "Cost lines" card partial ("at least").
- `[38]` the vehicle page's Downtime tab finds the truck's open episode in the first
  history page (`?vehicleId=`), so an open episode must be in that list (newest first).

**Existing endpoints the pages also read**

- `GET /api/auto-trips` — each item gains `loads: { count, tonnes, freight: Measured, missingDocs, margin: Measured }` (handoff §3.1). `count: 0` = no loads on the trip. Absent `loads`, or `count: null`, is unknown: the columns show `—` with "Loads not known", never "No loads".
- `GET /api/auto-trips/:id` — the page needs `key` to call every `/trips/:tripKey/*` route.
- `GET` / `PATCH /api/branches/:id/gst` — the GST section on Settings › Locations.
  The portal passwords are **write-only**: the GET never returns them, only
  `hasEwbPassword` / `hasEInvPassword` (as today). The form shows "Saved · type
  a new one to replace" and sends `ewbPassword` only when a new one is typed.
  Settings shows GST per **registration** (one GSTIN + portal login, usually
  covering every location) with an Assign panel. Saving writes the same values
  to each assigned location with this PATCH, and clears the GSTIN
  (`{ gstin: '', transporterId: '', registeredOnGsp: false }`) on a location
  taken off. The pull should fetch each GSTIN once per org (handoff E1), not
  once per location.
