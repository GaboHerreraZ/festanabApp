# festanabApi — backend reference for work driven from festanabApp

`../festanabApi` is the Express + TypeScript + MongoDB API this app talks to. It is a
**separate git repository** at the same level as this one. All changes are now made from
this repo, so this document is the map: what the contract is, where in the backend a change
goes, and which cross-repo mismatches already exist.

The backend has its own `CLAUDE.md` with deep detail on the payroll pipeline and its data
model — read `../festanabApi/CLAUDE.md` before changing backend logic. This file covers what
matters when you are working from the client side.

## Running both

```bash
cd ../festanabApi && npm run dev    # nodemon + ts-node, http://localhost:3000/api, debugger on 9229
cd ../festanabApp && npm start      # http://localhost:4200
```

`src/environments/environment.ts` points at `http://localhost:3000/api`, so the API must be
up or every screen loads empty. Node 22.12+ (`.nvmrc` there). The API reads `.env.local`
(git-ignored; `.env.example` lists the names) with `DATABASE_URL`, `SUPABSE_API_URL`,
`SUPABSE_PUBLIC_API_KEY`, `PORT`, `SUPABSE_SERVICE_ROLE_KEY`, optionally
`SUPABASE_RECEIPTS_BUCKET` (defaults to `payment-receipts`) and `CORS_ORIGINS` (comma-separated
allowlist; empty allows any origin, which is what local dev relies on) — the Supabase names are
misspelled in the code; keep the spelling. `SUPABSE_PUBLIC_API_KEY` stays the `auth.getUser` key;
`SUPABSE_SERVICE_ROLE_KEY` is used **only** by `config/supabase-storage.ts`, to write payment
receipts to Storage. That client is built **lazily** on purpose: `createClient` throws on an
empty key, and the module is loaded by the router, so building it at import time would crash the
whole API when the variable is missing. Without it the API boots normally and only the receipt
endpoints fail, with a 500 naming the missing variable.

Backend checks: no tests. `npm run lint` (ESLint + typescript-eslint, Prettier with this repo's
config) and `npm run build` (strict + `noImplicitAny` + `noUnusedLocals` + `noUnusedParameters`)
— run both after backend edits. `GET /api/util/version` is a public healthcheck that reports the
Mongo connection state without querying it.

## The wire contract

- **Every success response is `{ data: ... }`.** The client strips the envelope in `ApiService`
  (`core/services/api.ts`), so components receive the payload directly. One exception: `DELETE
  payment-receipt` answers 204 with no body, which `ApiService` maps to `undefined`.
- **Status codes are uniform since Dec 2026:** reads and updates answer 200, creates 201,
  deletes **204 with no body** (`ApiService` yields `undefined`, so never use a delete
  response). `add-edit-*` answers 201 when it creates and 200 when it updates. Missing
  resources are a real 404, not `data: null`; the one deliberate `null` is
  `get-event-billing` for an event that has not been settled yet.
- **Error body is `{ error: { message, details } }`** from `src/middleware/errorHandler.ts`,
  and `verifyToken`'s 401s use the same envelope. The handler maps Mongoose `ValidationError`
  / `CastError` / `BSONError` to 400, duplicate key to 409, oversized or malformed JSON to
  413/400, and hides the raw message behind "Error interno del servidor" for real 500s.
  Unknown routes return a JSON 404 in the same envelope.
- **Those errors reach components on the `error` channel** as an `HttpErrorResponse`.
  `apiErrorMessage()` in `core/http/api-error.ts` normalises the shapes below to a string for
  toasts; use it instead of reading `error.error.error.message`.
- **Every body, param and query is validated with zod** (`validate()` middleware per route,
  schemas in `src/components/<domain>/<domain>.schema.ts` and `src/shared/schemas/`).
  Failures are 400 `{ error: { message: "Datos inválidos en 'campo': …", details: [{ path,
  message }] } }`. Unknown fields are stripped, so a payload can no longer set `status` or
  pay fields through `add-edit-*`; numbers and dates arrive coerced (`"123"` → `123`, ISO
  strings → `Date`). The hour-overlap 409 is `{ error: { message, details: <conflicting
  record> } }`; a duplicate staff assignment is also a 409 (unique index).
- **The only non-trivial request body is the payment-receipt POST**, and it is base64 JSON
  (`{ fileName, mimeType, data }`), not multipart. `app.ts` applies `express.json({ limit:
  "6mb" })` only under `/api/event/payment-receipt` (everything else is capped at 100 kB),
  which leaves roughly 3 MB of real file after base64 inflation and Vercel's ~4.5 MB request
  cap; the API rejects anything over 3 MB decoded. **No multipart parser
  exists anywhere** — a `FormData` body would arrive as `{}`.

## Auth: which endpoints are public

`verifyToken` (Supabase `auth.getUser(token)` → `req.user`) is applied **per route, not
globally**. The public ones exist on purpose, to back this app's unguarded pages:

| Public endpoint | Used by this app's unguarded route |
| --- | --- |
| `GET event/get-employee-events-by-cc/:cc` | `/employee-hours-record` |
| `POST event/add-hour` | `/employee-hours-record` |
| `DELETE event/delete-hour/:id` | `/employee-hours-record` |
| `GET event/get-customer-quote/:id` | `/customer-quotation/:id` |
| `GET event/get-employee-billing/:eventId/:employeeId` | `/employee-billing/:eventId/:employeeId` |
| `POST event/debug-classify-hours` | `/debug/hours-calculator` (the page itself is behind `AuthGuard` since Dec 2026; the endpoint stays public) |
| `GET event/event-detail/:eventId` | also used by authenticated screens |
| `POST event/event-detail/update-status` | " |
| `GET event/get-totals-by-event/:eventId` | " |
| `GET util/version` | nothing; public healthcheck (`status`, `dbState`, `commit`, `uptime`), no Mongo query |

**Do not add `verifyToken` to one of these without checking which public page breaks.** The
API's history has explicit commits "make add-hour endpoint public" / "make delete-hour
endpoint public".

Everything else requires a Bearer token, which `AuthInterceptor` attaches automatically.

One artefact is readable without touching the API at all: the **payment-receipt file** lives
in a public Supabase Storage bucket (`payment-receipts`), so its URL works with no session
and never expires. That is deliberate — `/employee-billing/...` is unguarded and its link is
pasted into WhatsApp and opened weeks later, so a signed URL would rot. Writing the file
still requires a token.

## Endpoint map (this app's services → API routes)

### `EventsService` (`PATH = 'event'`)

| Method | Route | Auth |
| --- | --- | --- |
| `getAllEvents` | `GET get-events?status&search` | token |
| `getEvent` | `GET get-event-by-id/:id` | token |
| `addEditEvents` | `POST add-edit-event` | token |
| `getEventById` | `GET event-detail/:eventId` | **public, writes** |
| `updateEventStatusById` | `POST event-detail/update-status` | **public** |
| `saveSection` | `POST event-detail/:eventId/section` | token |
| `saveItemSection` | `POST event-detail/:eventId/section/:sectionId/item` | token |
| `deleteItem` | `DELETE event-detail/:eventId/section/:sectionId/item/:itemId` | token |
| `editSectionDescription` | `POST edit-section` | token |
| `updateAiuSection` | `POST update-aiu-section` (body `{ eventId, sectionId, items }`) | token |
| `deleteSection` | `DELETE delete-section/:eventId/:sectionId` | token |
| `getBills` / `addEditBill` / `deleteBill` | `GET get-bills/:eventId`, `POST add-edit-bill`, `DELETE delete-bill/:id` | token |
| `getHoursByEventId` | `GET get-hours-by-event-id/:eventId` | token |
| `addNewHour` | `POST add-hour` | **public** |
| `editHour` | `POST edit-hour` | token |
| `deleteHour` | `DELETE delete-hour/:id` | **public** |
| `setHourApproval` | `PATCH set-hour-approval/:id` | token |
| `getEmployeeEventsByCc` | `GET get-employee-events-by-cc/:cc` | **public** |
| `debugClassifyHours` | `POST debug-classify-hours` | **public** |
| `getTotalsByEventId` | `GET get-totals-by-event/:eventId` | **public** |
| `getEventEmployees` / `addEventEmployee` / `deleteEventEmployee` | `GET get-event-employees/:eventId`, `POST add-event-employee`, `DELETE delete-event-employee/:id` | token |
| `getEmployeeServiceByEventId` / `addEmployeeService` / `editEmployeeService` / `deleteEmployeeService` | `.../get-employee-services-by-event-id/:eventId`, `add-employee-service`, `edit-employee-service`, `delete-employee-service/:id` | token |
| `newCustomerQuote` / `getAllCustomerQuotes` / `deleteCustomerQuote` | `POST customer-quote/`, `GET customer-quotes/:eventId`, `DELETE delete-customer-quote/:id` | token |
| `getCustomerQuote` | `GET get-customer-quote/:id` | **public** |
| `setEventBilling` | `POST event-billing/:id` (the old `GET` alias stays until this client is deployed) | token, **writes**, 201 |
| `getEventBilling` | `GET get-event-billing/:id` | token; joins `paymentReceipt` |
| `getEmployeeBilling` | `GET get-employee-billing/:eventId/:employeeId` | **public**; joins `paymentReceipt` |
| `uploadPaymentReceipt` | `POST payment-receipt/:eventId/:employeeId` | token; base64 JSON body |
| `deletePaymentReceipt` | `DELETE payment-receipt/:eventId/:employeeId` | token; 204 like every delete |
| `cloneEvent` | `POST clone-event/:eventId` (the old `GET` alias stays until this client is deployed) | token, **writes**, 201 |
| `deleteEventById` | `DELETE delete-event/:id` | token; transactional cascade over every `eventId` collection, 404 if the event does not exist |

### Other services

| Service | Routes | Notes |
| --- | --- | --- |
| `DashboardService` (`event/dashboard`) | `cards`, `monthly-events`, `monthly-utility`, `monthly-hours` | token; the only handlers that return 200. `cards` is one month, the other three are 12-month series and take a **year-only** query. Every money figure is imputed to the month of `event.date` — not to the date on the gasto or on the hour record — and the months are cut in `America/Bogota` |
| `InventoryService` (`inventory`, a `CrudService`) | `get-inventory`, `get-inventory-by-name/:name`, `add-edit-item` | token; **no delete route exists**, so `remove()` throws |
| `EmployeeService` (`employee`, a `CrudService`) | `get-employees`, `add-edit-employee`, `delete-employee/:id` | token |
| `CustomerService` (`customer`, a `CrudService`) | `get-customers`, `add-edit-customer`, `get-customer-by-name/:name`, `delete-customer/:id` | token |
| `ModuleService` (`util/module`, a `CrudService`) | `all`, `add-edit-module`, `delete-module/:id` | token |
| `ServiceCatalogService` (`util/services`, a `CrudService`) | `all`, `add-edit-service`, `delete-service/:id` | token |
| `SettingsService` (`setting`) | `GET|POST setting/setting` | token; singleton document |

`add-edit-*` POSTs handle both create and update, branching on whether `_id` is present in
the body — which is why `CrudService.save()` sends `_id: entity._id || undefined` plus the whitelisted `fields`.
The `CrudService` methods are `list()`, `save()`, `remove(id)` and `search(term)`.

## GETs with write side effects

One route still mutates on GET, and two writes keep a temporary GET alias:

- `GET event/event-detail/:eventId` — **creates** a seeded `EventDetail` with default Spanish
  sections ("Logistica", "Administración, Imprevistos y Utilidad") when none exists. It is an
  atomic upsert backed by a unique index on `eventId`, so concurrent first loads are safe and
  a retry is harmless.
- `POST event/event-billing/:id` (`setEventBilling`) — **replaces** the `EventBilling` snapshot
  in one atomic upsert (unique index on `event._id`). This is what `WorkRecord.settleEvent()`
  calls. Anything written *into* `event.billing[]` is destroyed here, which is exactly why
  payment receipts live in their own collection and are joined at read time: they survive a
  re-settlement. The `GET` alias exists only so a client deployed before this change keeps
  working; remove it once the client is on POST.
- `POST event/clone-event/:eventId` — creates a new event (same temporary `GET` alias).

## Where a backend change goes

`../festanabApi/src/components/<domain>/`:

- `<domain>.router.ts` — path, per-route `verifyToken` and `validate({ params, query, body })`.
- `<domain>.schema.ts` — the zod schemas for that router (shared pieces such as `objectId`,
  `idParams`, `eventIdParams`, `money`, `dateInput`, `eventStatus` live in
  `src/shared/schemas/common.schema.ts`).
- `controller/*.ts` — `asyncHandler(async (req, res) => …)` handlers that read the validated
  request, call one service and answer with `ok` / `created` / `noContent`
  (`src/shared/http/respond.ts`). Errors are thrown as `HttpError` (`notFound`, `badRequest`,
  `conflict`, `unauthorized` from `src/shared/http/http-error.ts`). Never touches models.
- `service/*.ts` — all Mongoose queries, aggregations and business rules. Never touches
  `req`/`res`. Catalogue services are `createBaseService(Model)` (`src/shared/base.service.ts`:
  `findAll`, `findById`, `create`, `update`, `remove`), and their controllers destructure
  `crudController(service, notFoundMessage)` (`src/shared/http/crud-controller.ts`). Rules that
  span models have their own service: `hour-calculation`, `event-settlement`,
  `customer-quote`, `event-cascade`.
- `model/*.ts` — schema (+ indexes, `timestamps: true`) and exported `I<Name>` interface.

Controllers and services are `const` arrow functions with one `export { ... }` block at the
bottom (newer services use `export const`). No try/catch in handlers and no inline
`res.status(400)`: validation is the middleware's job and errors are thrown.

Domains: `event` (the big one — events, detail/sections, bills, hours, employee services,
event-employees, billing, dashboard), `inventory`, `employee`, `customer`, `setting`, `util`.
`src/routes.ts` mounts each router under `/api/<domain>`.

### Adding an endpoint end to end

1. API: model field (if any) → zod schema in `<domain>.schema.ts` → service function →
   controller → router line with `validate(...)` (decide `verifyToken` deliberately). A
   **new `eventId`-keyed collection only needs a line in `EVENT_CHILD_MODELS`**
   (`event-cascade.service.ts`); anything backed by Supabase Storage needs its objects
   removed there too.
2. `npm run lint` and `npm run build` in `../festanabApi`.
3. This app: add the method to the page's `*.service.ts` using the `PATH` prefix; update the
   interface in `src/app/core/models/`.
4. `ApiService` strips the `{ data }` envelope; a 204 yields `undefined`; errors arrive on
   the `error` channel — use `apiErrorMessage()`.
5. Update this document, then commit **both repos separately** (see the `commit` skill).

## Data model, briefly

`Event` is a thin header (customer, owner, description, location, nit, date, time,
`status: inQuote | approved | pending | completed`). Everything else hangs off `eventId`:

- **`EventDetail`** — one doc per event, embedded `section[] → items[]`; each section is
  `type: 'admin' | 'client'`, each item has `rentalPrice` vs `costPrice` and
  `owner: 'Propio' | 'Tercero'`. Item edits use positional/`arrayFilters` updates.
- **`Hour`**, **`EmployeeService`**, **`Bill`** — per-event cost rows.
- **`EventEmployee`** — assignment join table. Deleting an assignment also deletes that
  employee's `Hour` records for the event.
- **`CustomerQuote`** — immutable snapshot of totals + the whole `EventDetail`, with
  `utility = totalRentalPrice - totalHourCost - totalBillValue`.
- **`EventBilling`** — immutable settlement snapshot, one per event, rebuilt by
  `setEventBilling` from two grouped aggregations (hours per employee, services per employee)
  merged in memory; `grandTotal = totalHours + totalServices + transportAllowance`.
- **`PaymentReceipt`** — one doc per `(eventId, employeeId)` (unique compound index) holding
  the Supabase Storage metadata of the transfer receipt: `url`, `path`, `fileName`,
  `mimeType`, `size`, `uploadedAt`. Deliberately **outside** the `EventBilling` snapshot;
  both billing reads attach it **in JavaScript** (`attachPaymentReceipts` in
  `event-billing.service.ts`) rather than with a `$lookup`, so an employee with no receipt
  simply has no `paymentReceipt` key. Two consequences worth knowing: `getEventBillingById`
  must use `.lean()`, because on a Mongoose document the schema does not know
  `paymentReceipt` and would drop it on serialize; and each billing read costs one extra
  query. That trade was taken on purpose — a `$lookup` version shipped with `$$b` written as
  `$b`, which MongoDB reads as a non-existent field path, so every billing entry silently
  came back as `{}` and `tsc` could not catch it.

`get-totals-by-event` is the live (non-snapshot) rollup: rental/cost from `EventDetail`
items, `value` from `Bill`, `total` from `Hour`.

## A shift that crosses midnight becomes one record per day

`add-hour` and `edit-hour` cut the range at **Bogota midnight** and store one `Hour` per
calendar day it touches. A payload of 30-nov 06:00 → 1-dic 07:00 saves **two** records, each
with its own `date`. `splitByBogotaDay` (`util/classify-worked-hours-v2.util.ts`) does the
cutting and `priceHourByDay` (`service/hour-calculation.service.ts`) prices each segment.

**Both routes therefore answer an array, even for a single record.** The client ignores the
response and refetches, so nothing reads it — but a new caller must not expect one object.
`edit-hour` whose new range spans days **deletes the original and creates the segments**, so
the `_id` changes; editing already cleared approval, so nothing else is lost.

**Splitting does not change what the shift pays — by company policy.** Two mechanisms keep
it identical to the single record it replaces:

- The **7-hour ordinary budget belongs to the shift, not to the day.** Segments are priced in
  order, each receiving what the previous one left (`priceHour`'s third argument), so a
  25-hour shift still yields 7 ordinary hours and 18 overtime rather than 7 per day. Giving
  each day a fresh budget would move hours from extra to ordinary and make multi-day shifts
  cheaper, which is the opposite of what the business wants. `ordinaryHoursUsed()` in
  `build-rates.util.ts` reads the consumption back off a priced record.
- `buildRates` rounds each record's `total` to the nearest 1000, so the parts can drift from
  the whole by up to 500 per segment (18 h → 232.500 → 233.000 plus 7 h → 117.500 → 118.000
  overshoots by 1.000). `priceHourByDay` prices the whole range once as a reference and gives
  the **last segment the difference**, so the sum is exact. The trade-off: that record's
  `total` is up to a few hundred pesos off what its own buckets would round to on their own —
  the same way the `val*` buckets already do not sum to `total`.

Verified against the live settings: 25 h → 350.000 both ways, 13 h crossing into the 8-dic
holiday → 198.000 both ways, 59 h over 4 days → 871.000 both ways, and the bucket totals are
identical, not just the money.

Edge cases, all covered: a shift ending exactly at midnight stays **one** record (no empty
second segment); an open shift (`endTime` null) is never split and gets cut when it is closed;
holidays are resolved per segment, so a shift crossing into 8-dic lands in the holiday
buckets only for that day. Adjacent segments touch at the cut instant, which
`findOverlappingHour` does not count as overlap (strict `$gt`/`$lt`). Records written before
this change keep their single-record shape; nothing was migrated.

## Hours and payroll: do not reimplement client-side

An `Hour` stores both the hour count and the money for every Colombian labour category
(ordinary/overtime × day/night × Sunday-or-holiday). The computation lives entirely in the
API and runs on both `add-hour` and `edit-hour`:

1. `checkOverlap` → **409** if the range overlaps another record for the same
   `(eventId, employeeId)`; only records with a non-null `endTime` count.
2. `getSetting()` — singleton `Setting`, created with defaults if missing; fields are
   percentage surcharges (`25` = +25%).
3. `buildWorkParams` — percentages become multipliers. Shift shape is hard-coded:
   `maxDailyHours: 7`, day shift 06:00–19:00, `workingDays: [0..6]`.
4. `classifyWorkedHoursV2` — walks the interval in **15-minute ticks** resolved in
   `America/Bogota`. This is why `startTime`/`endTime` must be sent as real timestamps, and
   why overnight and multi-day shifts classify correctly. Ordinary hours are consumed across
   the whole range, so everything past hour 7 is overtime **within one record** — which is
   why a shift crossing midnight is stored as one record per day (see below).
   Its tick loop adds a **full 0.25 h per tick** while `cursor < endMs`, so a shift is always
   rounded **up** to the next quarter hour from the start instant. `collectDateStringsBogota`
   in the same file enumerates calendar days (end-exclusive, matching the classifier) and
   `bogotaDayString` is the exported "Bogota `YYYY-MM-DD` of this instant" helper.
5. `getHolidaysInRange` — Colombian holidays come from the committed list
   `src/data/co-holidays.data.ts` (2025–2027); only a year missing there is fetched from
   `date.nager.at` (3 s timeout). Add the next year to that file before it starts.
6. `buildRates` — each bucket is `hourPrice × multiplier`, **rounded to the nearest 1000** COP.
   It prices worked hours only; `total` is the rounded wage and `auxiliaryTrasport` is forced
   to `0`. It takes no `settings` argument.

`POST event/debug-classify-hours` runs steps 2–6 without persisting — that is exactly what
`/debug/hours-calculator` is for. Use it to verify any change to classification. It also
returns `coveredDays` (the Bogota day keys) and an `auxiliaryTrasport` that is **isolated**:
with no employee in the request the one-per-day rule cannot be applied, so it reports what
that range alone would be worth.

### The transport allowance is not part of an `Hour`

`auxiliaryTrasport` is owed **once per employee per Bogota calendar day, across events** — it
belongs to a `(employee, day)` pair, not to an hour record. It used to be stored on every
record and added into that record's `total`, which paid it once per *record*: an employee who
clocked in twice in one day was paid twice.

It now lives outside the record, in `src/util/transport-allowance.util.ts` (pure, no Mongo):

- `coveredBogotaDays(record)` — the days a record touches. An open record covers its start day.
- `resolveDayOwnership(records)` — when an employee works two events the same day, the day
  belongs to the event holding their **earliest record** that day, ties broken by `_id`.
  Deliberately independent of settlement order, so re-settling cannot move money between
  events.
- `computeEmployeeAllowance(...)` → `{ transportDays, transportAllowance, legacyDays }`.

**The rule is per day, not a subtraction:** if any record on an owned day already carries an
embedded `auxiliaryTrasport > 0`, that day pays nothing more and is counted in `legacyDays`.
That is the implicit "pre-change record" marker, and it is what keeps every already-settled
event's totals byte-identical even if the allowance amount has changed since. Records written
before the change were **not** recomputed.

Where it surfaces:

- `getEmployeeWithRecords` (`hour.service.ts`) attaches `transportDays`, `transportAllowance`
  and `legacyTransportDays` per employee and adds the allowance into `grandTotal`.
  `totalHours` stays worked-hours-only. Done in JS after the aggregation, not in the pipeline:
  the rule needs every event the employee worked those days.
- `getEventTransportAllowance(eventId)` (`hour.service.ts`) is the event-wide total.
- `getTotalsByEvent` folds it into `totalHourCost` and also exposes
  `totalTransportAllowance`. Folding it in is what keeps `utility` on the event detail screen
  from jumping.
- `EventBilling`'s `EmployeeBillingSchema` persists the three fields. No migration needed —
  `setEventBilling` destroys and rebuilds the snapshot on every call.

The cross-event lookup queries by **overlap** (`startTime < to AND (endTime > from OR endTime
= null)`), not by `startTime` falling inside the day window, so a shift that starts the
previous evening still claims its day. It runs without an index on `Hour`.

**`npm run normalize-aux`** (`src/commands/normalize-transport-allowance.ts`) strips the
embedded allowance out of `Hour.total` for events whose status is **not** `completed`, so an
in-flight event reads as one era. Dry run by default; `-- --apply` writes and drops a JSON
backup of every changed `(total, auxiliaryTrasport)` in the cwd.

Two traps it encodes:

- The "already closed" signal is `event.status === 'completed'`, **not** whether an
  `EventBilling` snapshot exists. `setEventBilling` rebuilds the snapshot on every press of
  Liquidar, so an `approved` event can have one.
- Subtracting the stored allowance from the stored total is total-neutral for an employee
  whose days all sit in one event, because the roll-up adds the same amount back as a per-day
  line. The only figures that move are the ones the old per-record rule double-paid.

It was run once (2026-11-25) over 87 records in 6 open events; 1046 records in `completed`
events keep their embedded allowance, which is why the UI still surfaces
`legacyTransportDays`. **A snapshot taken before a normalization is stale** — re-press
Liquidar on the affected events.

Editing an hour clears approval (`approved`, `approvedBy`, `approvedAt`, `observations`);
`PATCH set-hour-approval/:id` sets it from `req.user.id`, which is why that route needs a
token.

When changing behaviour, edit `classify-worked-hours-v2.util.ts`; the Bogota date/time
resolution it relies on lives in `src/util/bogota-time.util.ts`. The v1 classifier and its
helpers were deleted.

## Known cross-repo mismatches

These are real, and they explain behaviour you will hit in this app:

- **`editHour` is token-protected but the public `/employee-hours-record` page calls it.**
  `employee-hours-record.ts:236` sends `editHour` when `editingHourId` is set, so an
  employee editing an existing entry hits `verifyToken` with no session and gets a 401 —
  which the interceptor delivers as a `next` value, so the UI does not report it properly.
  Adding is fine (`add-hour` is public); deleting is fine (`delete-hour` is public). Fixing
  this means either making `edit-hour` public (consistent with the other two) or removing
  edit from that page.
- **Inventory has no delete endpoint.** `inventory.router.ts` exposes only
  `get-inventory`, `get-inventory-by-name/:name` and `add-edit-item` — so
  `Inventory.deleteProduct` showing a success toast without calling the API is a stub
  waiting on a backend route, not a client bug alone.
- **The dashboard `month` query param is 1-12** (1 = enero), validated and converted to the
  zero-based index the service needs inside `dashboardQuery` (`event.schema.ts`). Until
  Dec 2026 the API read it as zero-based while the client sent 1-12, so the cards showed the
  **following** month and December returned January of the next year with a blank label.
  `DashboardService` still passes `{ year, month }` to all four calls, but only `cards` uses
  `month`: `monthly-events`, `monthly-utility` and `monthly-hours` are yearly charts and now
  declare `dashboardYearQuery`, so zod drops the client's `month` by construction instead of
  the controller validating it and then ignoring it.
- **Three different cost formulas, none of them equal.** The dashboard's monthly cost is
  `Bill.value + Hour.total + EmployeeService.total`; `getTotalsByEvent` (the event-detail
  header and the quote's `utility`) is `Bill.value + Hour.total + auxilio de transporte`, with
  no employee services; the settlement's `grandTotal` per employee is hours + services, with no
  gastos. So the monthly utility of the dashboard cannot be reconciled line by line with the
  utility shown on an event — `npm run compare-dashboard -- <year>` in the API prints both with
  the delta, which today is exactly *servicios de empleado − auxilio de transporte*. Folding the
  allowance into the dashboard (it needs the per-day ownership rule, not a `$lookup`) is the
  outstanding half.
- **`cc` is a `Number` on `Employee` but a `String` on `Hour` and `EmployeeService`.**
  `getEmployeeEventsByCc` coerces with `Number(cc)` before matching employees. This app's
  `IEmployee.cc` is `number` while `IHour.cc` is `string`, mirroring the split.
- **`auxiliaryTrasport`** is misspelled identically on both sides — it is the wire name.
  Same for `datails` in the error body.
- **Cascading deletes live in `event-cascade.service.ts`.** `deleteEventCascade` removes the
  event plus every model in `EVENT_CHILD_MODELS` (hours, detail, quotes, employee services,
  assignments, receipts) and the `EventBilling` snapshot inside a transaction (sequential
  fallback on a standalone Mongo), then the receipt files in Storage best effort. A new
  `eventId`-keyed collection only needs a line in that list.
- **The receipts bucket is public and its URLs are permanent.** A leaked receipt URL stays
  readable by whoever holds it — the same exposure as the comprobante link itself, and the
  path is not guessable. Deleting or replacing a receipt removes the object, so any URL
  already shared for it stops working.
- **Indexes exist since Dec 2026** on every collection the services filter by (`eventId`,
  `employeeId`, `date`, `status`), with unique ones on `EventDetail.eventId`,
  `EventBilling.event._id` and `EventEmployee {eventId, employeeId}`. `Employee.cc` is indexed
  but **not** unique: the database holds duplicate cédulas (`npm run find-duplicates` in the
  API lists them). Every schema has `timestamps: true`, so new documents carry
  `createdAt`/`updatedAt`; old ones do not.
- **Language split.** Domain vocabulary, comments and client-facing messages are Spanish;
  identifiers are English with Spanish abbreviations (`hrsExtDomNoc`). Follow the
  surrounding file on both sides.
