# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm start          # ng serve -> http://localhost:4200 (development configuration)
npm run build      # defaults to the PRODUCTION configuration (see env swap below)
npm run watch      # rebuild on change using the development configuration
npm run format     # Prettier over **/*.{js,mjs,ts,mts,d.ts,html}
npm test           # ng test (Karma + Jasmine)
```

- **The dev server alone is not enough.** `src/environments/environment.ts` points `festanabApi` at
  `http://localhost:3000/api`, which is the sibling repo `../festanabApi` (separate git repo, run
  `npm run dev` there). Without it every screen loads empty. See **Backend** below.
- **Never commit without the user reviewing first.** Make the changes, run the checks, then stop and
  present a summary of the diff; only commit when the user explicitly says so for that change. This holds
  even inside a multi-step refactor that was approved as a whole.
- Committing is covered by the `commit` skill (`.claude/skills/commit/SKILL.md`) — it encodes this
  repo's message convention and the two-repo rule.
- **There are no tests.** Zero `.spec.ts` files exist, so `npm test` starts Karma against an empty
  suite. If you add one, run just that file with `ng test --include='**/my-thing.spec.ts'`.
- **There is no linter.** The Sakai-era `eslint.config.js` (unrunnable eslintrc-shaped config) and the
  eslint packages were removed. The pre-commit check is `npm run format` plus `npm run build` (strict TS
  with `noUnusedLocals`/`noUnusedParameters` + `strictTemplates`), so unused imports fail the build.
- Prettier is the formatting authority: 4 spaces, single quotes, `printWidth: 250`, no trailing commas.
  The wide print width is why most files have very long single-line imports and template attribute lists.

## Backend: ../festanabApi

This app is the client for `../festanabApi` — an Express + TypeScript + MongoDB API in a **separate
git repository** at the same directory level. There is no monorepo and no submodule. All work now
happens from this repo, including backend changes, so:

- **`docs/festanabApi.md` is the canonical backend reference. Read it before touching anything that
  calls the API, and update it in the same commit whenever you add, move or re-auth a route, change a
  response shape, or add a collection.** It holds the wire contract, the full endpoint map (this app's
  service methods → routes, with per-route auth), the GETs that have write side effects, where in the
  backend a change goes, and the cross-repo mismatches that already exist.
- `../festanabApi/CLAUDE.md` is deeper but narrower — go there only for the payroll pipeline and
  data-model internals.
- A feature spanning both sides needs **two commits, one per repo**. Backend check is
  `npm run build` in `../festanabApi` (strict TS; no tests, no linter there either).

The three contract facts that shape most client code: every response is wrapped as `{ data: ... }`;
most GETs return 201; and `verifyToken` is applied **per route**, with a deliberate set of public
endpoints backing this app's unguarded pages (`/employee-hours-record`, `/customer-quotation/:id`,
`/employee-billing/...`, `/debug/hours-calculator`). Never add auth to one of those routes without
checking which page breaks.

## Architecture

Angular 20 standalone app (no NgModules anywhere) using PrimeNG 19 + Tailwind 3, descended from the
PrimeNG "Sakai" template. Deployed to Vercel as an SPA (`vercel.json` rewrites everything to
`index.html`).

**Non-standard bootstrap layout:** `app.config.ts`, `app.routes.ts`, `app.ts` and `mypreset.ts` live in
`src/`, *not* `src/app/`. Everything else is under `src/app/`. `tsconfig.json` defines the aliases `@core/*`,
`@shared/*` and `@environments/*`; prefer them over `../../..` chains in new or touched imports.

### Locale

`LOCALE_ID` is hard-wired to `'es'` and `localeEs` is registered in `app.config.ts`. All UI copy, toast
messages and confirm dialogs are Spanish — match that when adding anything user-facing.

### Routing: two shells

`src/app.routes.ts` splits the app in two:

- **Authenticated area** — path `''` renders `AppLayout` behind `AuthGuard`; `/pages/*` lazy-loads
  `src/app/pages/pages.routes.ts`. Adding a screen here means registering it in `pages.routes.ts`
  *and* in the hardcoded sidebar model in `src/app/layout/component/app.menu.ts`.
- **Public, unguarded routes** at the top level — `customer-quotation/:id`, `employee-hours-record`,
  `employee-billing/:eventId/:employeeId`, `debug`, `landing`, `auth/*`. These are links handed to
  customers/employees, so they must not depend on `AppLayout` or a session.

`/pages/event-detail/:id` is the central screen; its tabs (`quote`, `bills`, `work-record`,
`customer-quote`) are real child routes. `work-record` then renders *its* four tabs
(staff / hours / employee-services / settlement) as child **components**, not routes. Tab lists are
plain `tabs` arrays on the component class.

### Data access

Each page owns a sibling `*.service.ts` that injects `ApiService` (`src/app/core/services/api.ts`) and
declares a `readonly PATH` prefix. `ApiService` prepends `environment.festanabApi`. Interfaces live in
`src/app/core/models/`. `EventsService` is the big one — it covers events, sections/items, bills, hours,
staff, employee services, billing and customer quotes. `docs/festanabApi.md` maps every method here to
its route and auth requirement.

Two things to know about responses:

- **The envelope is removed in `ApiService`.** The API returns `{ data: ... }`; `ApiService.request`
  maps it to `data`, so the generic on a call (`get<Product[]>`) *is* what the subscriber receives.
  Never read `.data` in a component. A 204 (no body) yields `undefined`. All verbs take an options
  object: `{ params?, headers?, skipLoading? }`.
- **HTTP errors arrive on `error`.** `AuthInterceptor` only adds the token and drives the loading
  counter; it does not swallow failures. Use `apiErrorMessage(err, fallback)`
  (`core/http/api-error.ts`) to turn the three backend error shapes into a toast message.

### Auth

Supabase JS (`core/lib/supabase.client.ts`) owns the session; `AuthService` mirrors the access token
into a signal and subscribes to `onAuthStateChange`. `AuthInterceptor` awaits `authService.sessionReady`
before every request and attaches `Authorization: Bearer <token>`. The app never queries Supabase
tables — Supabase is only the identity provider, and the API validates the token.

### Loading spinner

`LoadingService` is a reference counter driven by `AuthInterceptor`; `<app-loading />` in `app.ts`
renders the global overlay. Pass `{ skipLoading: true }` in the options of any `ApiService` call (it sets
the `SKIP_LOADING` `HttpContextToken` from `core/http/skip-loading.ts`) for background requests that shouldn't flash the overlay —
`DashboardService` does this for all four of its calls.

### Shared table

Every list screen renders `<app-table>` (`src/app/shared/components/table/table.ts`, generic class
`Table<T>`, OnPush, signal inputs) configured by one `TableSettings<T>` (`core/models/table-setting.ts`):
`columns` (`field: keyof T`, `title`, `width`, `format: 'cop' | 'date' | 'shortDate' | 'time' | 'decimal'`,
`type: 'boolean' | 'tag'`, `sortable`, optional `value(row)` for computed cells), `actions`
(`action(row, { parentId })`, optional `hide(row)`), `tag` (severity/label for tag columns),
`globalFilters`, `recordLabel`, `paginator`, `minWidth`, `emptyMessage`. Inputs: `settings`, `data`,
`title`, `parentId`, `footer` (a `TableFooter<T>`: values keyed by field, built with `sumColumns()`),
`hideActions`, `serverSearch` (emit `search` instead of filtering locally). Row identity is `_id`.
The hours and services tables shared by liquidación and the employee billing page come from the
factories in `shared/table-settings/`. There are no raw `p-table` usages left; add new lists through
`TableSettings<T>`, not markup.

### Cross-component refresh patterns

- `EventsService.eventId# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm start          # ng serve -> http://localhost:4200 (development configuration)
npm run build      # defaults to the PRODUCTION configuration (see env swap below)
npm run watch      # rebuild on change using the development configuration
npm run format     # Prettier over **/*.{js,mjs,ts,mts,d.ts,html}
npm test           # ng test (Karma + Jasmine)
```

- **The dev server alone is not enough.** `src/environments/environment.ts` points `festanabApi` at
  `http://localhost:3000/api`, which is the sibling repo `../festanabApi` (separate git repo, run
  `npm run dev` there). Without it every screen loads empty. See **Backend** below.
- **Never commit without the user reviewing first.** Make the changes, run the checks, then stop and
  present a summary of the diff; only commit when the user explicitly says so for that change. This holds
  even inside a multi-step refactor that was approved as a whole.
- Committing is covered by the `commit` skill (`.claude/skills/commit/SKILL.md`) — it encodes this
  repo's message convention and the two-repo rule.
- **There are no tests.** Zero `.spec.ts` files exist, so `npm test` starts Karma against an empty
  suite. If you add one, run just that file with `ng test --include='**/my-thing.spec.ts'`.
- **There is no linter.** The Sakai-era `eslint.config.js` (unrunnable eslintrc-shaped config) and the
  eslint packages were removed. The pre-commit check is `npm run format` plus `npm run build` (strict TS
  with `noUnusedLocals`/`noUnusedParameters` + `strictTemplates`), so unused imports fail the build.
- Prettier is the formatting authority: 4 spaces, single quotes, `printWidth: 250`, no trailing commas.
  The wide print width is why most files have very long single-line imports and template attribute lists.

## Backend: ../festanabApi

This app is the client for `../festanabApi` — an Express + TypeScript + MongoDB API in a **separate
git repository** at the same directory level. There is no monorepo and no submodule. All work now
happens from this repo, including backend changes, so:

- **`docs/festanabApi.md` is the canonical backend reference. Read it before touching anything that
  calls the API, and update it in the same commit whenever you add, move or re-auth a route, change a
  response shape, or add a collection.** It holds the wire contract, the full endpoint map (this app's
  service methods → routes, with per-route auth), the GETs that have write side effects, where in the
  backend a change goes, and the cross-repo mismatches that already exist.
- `../festanabApi/CLAUDE.md` is deeper but narrower — go there only for the payroll pipeline and
  data-model internals.
- A feature spanning both sides needs **two commits, one per repo**. Backend check is
  `npm run build` in `../festanabApi` (strict TS; no tests, no linter there either).

The three contract facts that shape most client code: every response is wrapped as `{ data: ... }`;
most GETs return 201; and `verifyToken` is applied **per route**, with a deliberate set of public
endpoints backing this app's unguarded pages (`/employee-hours-record`, `/customer-quotation/:id`,
`/employee-billing/...`, `/debug/hours-calculator`). Never add auth to one of those routes without
checking which page breaks.

## Architecture

Angular 20 standalone app (no NgModules anywhere) using PrimeNG 19 + Tailwind 3, descended from the
PrimeNG "Sakai" template. Deployed to Vercel as an SPA (`vercel.json` rewrites everything to
`index.html`).

**Non-standard bootstrap layout:** `app.config.ts`, `app.routes.ts`, `app.ts` and `mypreset.ts` live in
`src/`, *not* `src/app/`. Everything else is under `src/app/`. `tsconfig.json` defines the aliases `@core/*`,
`@shared/*` and `@environments/*`; prefer them over `../../..` chains in new or touched imports.

### Locale

`LOCALE_ID` is hard-wired to `'es'` and `localeEs` is registered in `app.config.ts`. All UI copy, toast
messages and confirm dialogs are Spanish — match that when adding anything user-facing.

### Routing: two shells

`src/app.routes.ts` splits the app in two:

- **Authenticated area** — path `''` renders `AppLayout` behind `AuthGuard`; `/pages/*` lazy-loads
  `src/app/pages/pages.routes.ts`. Adding a screen here means registering it in `pages.routes.ts`
  *and* in the hardcoded sidebar model in `src/app/layout/component/app.menu.ts`.
- **Public, unguarded routes** at the top level — `customer-quotation/:id`, `employee-hours-record`,
  `employee-billing/:eventId/:employeeId`, `debug`, `landing`, `auth/*`. These are links handed to
  customers/employees, so they must not depend on `AppLayout` or a session.

`/pages/event-detail/:id` is the central screen; its tabs (`quote`, `bills`, `work-record`,
`customer-quote`) are real child routes. `work-record` then renders *its* four tabs
(staff / hours / employee-services / settlement) as child **components**, not routes. Tab lists are
plain `tabs` arrays on the component class.

### Data access

Each page owns a sibling `*.service.ts` that injects `ApiService` (`src/app/core/services/api.ts`) and
declares a `readonly PATH` prefix. `ApiService` prepends `environment.festanabApi`. Interfaces live in
`src/app/core/models/`. `EventsService` is the big one — it covers events, sections/items, bills, hours,
staff, employee services, billing and customer quotes. `docs/festanabApi.md` maps every method here to
its route and auth requirement.

Two things to know about responses:

- **The envelope is removed in `ApiService`.** The API returns `{ data: ... }`; `ApiService.request`
  maps it to `data`, so the generic on a call (`get<Product[]>`) *is* what the subscriber receives.
  Never read `.data` in a component. A 204 (no body) yields `undefined`. All verbs take an options
  object: `{ params?, headers?, skipLoading? }`.
- **HTTP errors arrive on `error`.** `AuthInterceptor` only adds the token and drives the loading
  counter; it does not swallow failures. Use `apiErrorMessage(err, fallback)`
  (`core/http/api-error.ts`) to turn the three backend error shapes into a toast message.

### Auth

Supabase JS (`core/lib/supabase.client.ts`) owns the session; `AuthService` mirrors the access token
into a signal and subscribes to `onAuthStateChange`. `AuthInterceptor` awaits `authService.sessionReady`
before every request and attaches `Authorization: Bearer <token>`. The app never queries Supabase
tables — Supabase is only the identity provider, and the API validates the token.

### Loading spinner

`LoadingService` is a reference counter driven by `AuthInterceptor`; `<app-loading />` in `app.ts`
renders the global overlay. Pass `{ skipLoading: true }` in the options of any `ApiService` call (it sets
the `SKIP_LOADING` `HttpContextToken` from `core/http/skip-loading.ts`) for background requests that shouldn't flash the overlay —
`DashboardService` does this for all four of its calls.

### Shared table

Every list screen renders `<app-table>` (`src/app/shared/components/table/table.ts`, generic class
`Table<T>`, OnPush, signal inputs) configured by one `TableSettings<T>` (`core/models/table-setting.ts`):
`columns` (`field: keyof T`, `title`, `width`, `format: 'cop' | 'date' | 'shortDate' | 'time' | 'decimal'`,
`type: 'boolean' | 'tag'`, `sortable`, optional `value(row)` for computed cells), `actions`
(`action(row, { parentId })`, optional `hide(row)`), `tag` (severity/label for tag columns),
`globalFilters`, `recordLabel`, `paginator`, `minWidth`, `emptyMessage`. Inputs: `settings`, `data`,
`title`, `parentId`, `footer` (a `TableFooter<T>`: values keyed by field, built with `sumColumns()`),
`hideActions`, `serverSearch` (emit `search` instead of filtering locally). Row identity is `_id`.
The hours and services tables shared by liquidación and the employee billing page come from the
factories in `shared/table-settings/`. There are no raw `p-table` usages left; add new lists through
`TableSettings<T>`, not markup.

 is set once by `EventDetail` from the route; every tab reads it directly
  (no child subscribes to `ActivatedRoute`). `eventStatus# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm start          # ng serve -> http://localhost:4200 (development configuration)
npm run build      # defaults to the PRODUCTION configuration (see env swap below)
npm run watch      # rebuild on change using the development configuration
npm run format     # Prettier over **/*.{js,mjs,ts,mts,d.ts,html}
npm test           # ng test (Karma + Jasmine)
```

- **The dev server alone is not enough.** `src/environments/environment.ts` points `festanabApi` at
  `http://localhost:3000/api`, which is the sibling repo `../festanabApi` (separate git repo, run
  `npm run dev` there). Without it every screen loads empty. See **Backend** below.
- **Never commit without the user reviewing first.** Make the changes, run the checks, then stop and
  present a summary of the diff; only commit when the user explicitly says so for that change. This holds
  even inside a multi-step refactor that was approved as a whole.
- Committing is covered by the `commit` skill (`.claude/skills/commit/SKILL.md`) — it encodes this
  repo's message convention and the two-repo rule.
- **There are no tests.** Zero `.spec.ts` files exist, so `npm test` starts Karma against an empty
  suite. If you add one, run just that file with `ng test --include='**/my-thing.spec.ts'`.
- **There is no linter.** The Sakai-era `eslint.config.js` (unrunnable eslintrc-shaped config) and the
  eslint packages were removed. The pre-commit check is `npm run format` plus `npm run build` (strict TS
  with `noUnusedLocals`/`noUnusedParameters` + `strictTemplates`), so unused imports fail the build.
- Prettier is the formatting authority: 4 spaces, single quotes, `printWidth: 250`, no trailing commas.
  The wide print width is why most files have very long single-line imports and template attribute lists.

## Backend: ../festanabApi

This app is the client for `../festanabApi` — an Express + TypeScript + MongoDB API in a **separate
git repository** at the same directory level. There is no monorepo and no submodule. All work now
happens from this repo, including backend changes, so:

- **`docs/festanabApi.md` is the canonical backend reference. Read it before touching anything that
  calls the API, and update it in the same commit whenever you add, move or re-auth a route, change a
  response shape, or add a collection.** It holds the wire contract, the full endpoint map (this app's
  service methods → routes, with per-route auth), the GETs that have write side effects, where in the
  backend a change goes, and the cross-repo mismatches that already exist.
- `../festanabApi/CLAUDE.md` is deeper but narrower — go there only for the payroll pipeline and
  data-model internals.
- A feature spanning both sides needs **two commits, one per repo**. Backend check is
  `npm run build` in `../festanabApi` (strict TS; no tests, no linter there either).

The three contract facts that shape most client code: every response is wrapped as `{ data: ... }`;
most GETs return 201; and `verifyToken` is applied **per route**, with a deliberate set of public
endpoints backing this app's unguarded pages (`/employee-hours-record`, `/customer-quotation/:id`,
`/employee-billing/...`, `/debug/hours-calculator`). Never add auth to one of those routes without
checking which page breaks.

## Architecture

Angular 20 standalone app (no NgModules anywhere) using PrimeNG 19 + Tailwind 3, descended from the
PrimeNG "Sakai" template. Deployed to Vercel as an SPA (`vercel.json` rewrites everything to
`index.html`).

**Non-standard bootstrap layout:** `app.config.ts`, `app.routes.ts`, `app.ts` and `mypreset.ts` live in
`src/`, *not* `src/app/`. Everything else is under `src/app/`. `tsconfig.json` defines the aliases `@core/*`,
`@shared/*` and `@environments/*`; prefer them over `../../..` chains in new or touched imports.

### Locale

`LOCALE_ID` is hard-wired to `'es'` and `localeEs` is registered in `app.config.ts`. All UI copy, toast
messages and confirm dialogs are Spanish — match that when adding anything user-facing.

### Routing: two shells

`src/app.routes.ts` splits the app in two:

- **Authenticated area** — path `''` renders `AppLayout` behind `AuthGuard`; `/pages/*` lazy-loads
  `src/app/pages/pages.routes.ts`. Adding a screen here means registering it in `pages.routes.ts`
  *and* in the hardcoded sidebar model in `src/app/layout/component/app.menu.ts`.
- **Public, unguarded routes** at the top level — `customer-quotation/:id`, `employee-hours-record`,
  `employee-billing/:eventId/:employeeId`, `debug`, `landing`, `auth/*`. These are links handed to
  customers/employees, so they must not depend on `AppLayout` or a session.

`/pages/event-detail/:id` is the central screen; its tabs (`quote`, `bills`, `work-record`,
`customer-quote`) are real child routes. `work-record` then renders *its* four tabs
(staff / hours / employee-services / settlement) as child **components**, not routes. Tab lists are
plain `tabs` arrays on the component class.

### Data access

Each page owns a sibling `*.service.ts` that injects `ApiService` (`src/app/core/services/api.ts`) and
declares a `readonly PATH` prefix. `ApiService` prepends `environment.festanabApi`. Interfaces live in
`src/app/core/models/`. `EventsService` is the big one — it covers events, sections/items, bills, hours,
staff, employee services, billing and customer quotes. `docs/festanabApi.md` maps every method here to
its route and auth requirement.

Two things to know about responses:

- **The envelope is removed in `ApiService`.** The API returns `{ data: ... }`; `ApiService.request`
  maps it to `data`, so the generic on a call (`get<Product[]>`) *is* what the subscriber receives.
  Never read `.data` in a component. A 204 (no body) yields `undefined`. All verbs take an options
  object: `{ params?, headers?, skipLoading? }`.
- **HTTP errors arrive on `error`.** `AuthInterceptor` only adds the token and drives the loading
  counter; it does not swallow failures. Use `apiErrorMessage(err, fallback)`
  (`core/http/api-error.ts`) to turn the three backend error shapes into a toast message.

### Auth

Supabase JS (`core/lib/supabase.client.ts`) owns the session; `AuthService` mirrors the access token
into a signal and subscribes to `onAuthStateChange`. `AuthInterceptor` awaits `authService.sessionReady`
before every request and attaches `Authorization: Bearer <token>`. The app never queries Supabase
tables — Supabase is only the identity provider, and the API validates the token.

### Loading spinner

`LoadingService` is a reference counter driven by `AuthInterceptor`; `<app-loading />` in `app.ts`
renders the global overlay. Pass `{ skipLoading: true }` in the options of any `ApiService` call (it sets
the `SKIP_LOADING` `HttpContextToken` from `core/http/skip-loading.ts`) for background requests that shouldn't flash the overlay —
`DashboardService` does this for all four of its calls.

### Shared table

Every list screen renders `<app-table>` (`src/app/shared/components/table/table.ts`, generic class
`Table<T>`, OnPush, signal inputs) configured by one `TableSettings<T>` (`core/models/table-setting.ts`):
`columns` (`field: keyof T`, `title`, `width`, `format: 'cop' | 'date' | 'shortDate' | 'time' | 'decimal'`,
`type: 'boolean' | 'tag'`, `sortable`, optional `value(row)` for computed cells), `actions`
(`action(row, { parentId })`, optional `hide(row)`), `tag` (severity/label for tag columns),
`globalFilters`, `recordLabel`, `paginator`, `minWidth`, `emptyMessage`. Inputs: `settings`, `data`,
`title`, `parentId`, `footer` (a `TableFooter<T>`: values keyed by field, built with `sumColumns()`),
`hideActions`, `serverSearch` (emit `search` instead of filtering locally). Row identity is `_id`.
The hours and services tables shared by liquidación and the employee billing page come from the
factories in `shared/table-settings/`. There are no raw `p-table` usages left; add new lists through
`TableSettings<T>`, not markup.

 / `isEventCompleted# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm start          # ng serve -> http://localhost:4200 (development configuration)
npm run build      # defaults to the PRODUCTION configuration (see env swap below)
npm run watch      # rebuild on change using the development configuration
npm run format     # Prettier over **/*.{js,mjs,ts,mts,d.ts,html}
npm test           # ng test (Karma + Jasmine)
```

- **The dev server alone is not enough.** `src/environments/environment.ts` points `festanabApi` at
  `http://localhost:3000/api`, which is the sibling repo `../festanabApi` (separate git repo, run
  `npm run dev` there). Without it every screen loads empty. See **Backend** below.
- **Never commit without the user reviewing first.** Make the changes, run the checks, then stop and
  present a summary of the diff; only commit when the user explicitly says so for that change. This holds
  even inside a multi-step refactor that was approved as a whole.
- Committing is covered by the `commit` skill (`.claude/skills/commit/SKILL.md`) — it encodes this
  repo's message convention and the two-repo rule.
- **There are no tests.** Zero `.spec.ts` files exist, so `npm test` starts Karma against an empty
  suite. If you add one, run just that file with `ng test --include='**/my-thing.spec.ts'`.
- **There is no linter.** The Sakai-era `eslint.config.js` (unrunnable eslintrc-shaped config) and the
  eslint packages were removed. The pre-commit check is `npm run format` plus `npm run build` (strict TS
  with `noUnusedLocals`/`noUnusedParameters` + `strictTemplates`), so unused imports fail the build.
- Prettier is the formatting authority: 4 spaces, single quotes, `printWidth: 250`, no trailing commas.
  The wide print width is why most files have very long single-line imports and template attribute lists.

## Backend: ../festanabApi

This app is the client for `../festanabApi` — an Express + TypeScript + MongoDB API in a **separate
git repository** at the same directory level. There is no monorepo and no submodule. All work now
happens from this repo, including backend changes, so:

- **`docs/festanabApi.md` is the canonical backend reference. Read it before touching anything that
  calls the API, and update it in the same commit whenever you add, move or re-auth a route, change a
  response shape, or add a collection.** It holds the wire contract, the full endpoint map (this app's
  service methods → routes, with per-route auth), the GETs that have write side effects, where in the
  backend a change goes, and the cross-repo mismatches that already exist.
- `../festanabApi/CLAUDE.md` is deeper but narrower — go there only for the payroll pipeline and
  data-model internals.
- A feature spanning both sides needs **two commits, one per repo**. Backend check is
  `npm run build` in `../festanabApi` (strict TS; no tests, no linter there either).

The three contract facts that shape most client code: every response is wrapped as `{ data: ... }`;
most GETs return 201; and `verifyToken` is applied **per route**, with a deliberate set of public
endpoints backing this app's unguarded pages (`/employee-hours-record`, `/customer-quotation/:id`,
`/employee-billing/...`, `/debug/hours-calculator`). Never add auth to one of those routes without
checking which page breaks.

## Architecture

Angular 20 standalone app (no NgModules anywhere) using PrimeNG 19 + Tailwind 3, descended from the
PrimeNG "Sakai" template. Deployed to Vercel as an SPA (`vercel.json` rewrites everything to
`index.html`).

**Non-standard bootstrap layout:** `app.config.ts`, `app.routes.ts`, `app.ts` and `mypreset.ts` live in
`src/`, *not* `src/app/`. Everything else is under `src/app/`. `tsconfig.json` defines the aliases `@core/*`,
`@shared/*` and `@environments/*`; prefer them over `../../..` chains in new or touched imports.

### Locale

`LOCALE_ID` is hard-wired to `'es'` and `localeEs` is registered in `app.config.ts`. All UI copy, toast
messages and confirm dialogs are Spanish — match that when adding anything user-facing.

### Routing: two shells

`src/app.routes.ts` splits the app in two:

- **Authenticated area** — path `''` renders `AppLayout` behind `AuthGuard`; `/pages/*` lazy-loads
  `src/app/pages/pages.routes.ts`. Adding a screen here means registering it in `pages.routes.ts`
  *and* in the hardcoded sidebar model in `src/app/layout/component/app.menu.ts`.
- **Public, unguarded routes** at the top level — `customer-quotation/:id`, `employee-hours-record`,
  `employee-billing/:eventId/:employeeId`, `debug`, `landing`, `auth/*`. These are links handed to
  customers/employees, so they must not depend on `AppLayout` or a session.

`/pages/event-detail/:id` is the central screen; its tabs (`quote`, `bills`, `work-record`,
`customer-quote`) are real child routes. `work-record` then renders *its* four tabs
(staff / hours / employee-services / settlement) as child **components**, not routes. Tab lists are
plain `tabs` arrays on the component class.

### Data access

Each page owns a sibling `*.service.ts` that injects `ApiService` (`src/app/core/services/api.ts`) and
declares a `readonly PATH` prefix. `ApiService` prepends `environment.festanabApi`. Interfaces live in
`src/app/core/models/`. `EventsService` is the big one — it covers events, sections/items, bills, hours,
staff, employee services, billing and customer quotes. `docs/festanabApi.md` maps every method here to
its route and auth requirement.

Two things to know about responses:

- **The envelope is removed in `ApiService`.** The API returns `{ data: ... }`; `ApiService.request`
  maps it to `data`, so the generic on a call (`get<Product[]>`) *is* what the subscriber receives.
  Never read `.data` in a component. A 204 (no body) yields `undefined`. All verbs take an options
  object: `{ params?, headers?, skipLoading? }`.
- **HTTP errors arrive on `error`.** `AuthInterceptor` only adds the token and drives the loading
  counter; it does not swallow failures. Use `apiErrorMessage(err, fallback)`
  (`core/http/api-error.ts`) to turn the three backend error shapes into a toast message.

### Auth

Supabase JS (`core/lib/supabase.client.ts`) owns the session; `AuthService` mirrors the access token
into a signal and subscribes to `onAuthStateChange`. `AuthInterceptor` awaits `authService.sessionReady`
before every request and attaches `Authorization: Bearer <token>`. The app never queries Supabase
tables — Supabase is only the identity provider, and the API validates the token.

### Loading spinner

`LoadingService` is a reference counter driven by `AuthInterceptor`; `<app-loading />` in `app.ts`
renders the global overlay. Pass `{ skipLoading: true }` in the options of any `ApiService` call (it sets
the `SKIP_LOADING` `HttpContextToken` from `core/http/skip-loading.ts`) for background requests that shouldn't flash the overlay —
`DashboardService` does this for all four of its calls.

### Shared table

Every list screen renders `<app-table>` (`src/app/shared/components/table/table.ts`, generic class
`Table<T>`, OnPush, signal inputs) configured by one `TableSettings<T>` (`core/models/table-setting.ts`):
`columns` (`field: keyof T`, `title`, `width`, `format: 'cop' | 'date' | 'shortDate' | 'time' | 'decimal'`,
`type: 'boolean' | 'tag'`, `sortable`, optional `value(row)` for computed cells), `actions`
(`action(row, { parentId })`, optional `hide(row)`), `tag` (severity/label for tag columns),
`globalFilters`, `recordLabel`, `paginator`, `minWidth`, `emptyMessage`. Inputs: `settings`, `data`,
`title`, `parentId`, `footer` (a `TableFooter<T>`: values keyed by field, built with `sumColumns()`),
`hideActions`, `serverSearch` (emit `search` instead of filtering locally). Row identity is `_id`.
The hours and services tables shared by liquidación and the employee billing page come from the
factories in `shared/table-settings/`. There are no raw `p-table` usages left; add new lists through
`TableSettings<T>`, not markup.

 follow the same rule.
- A tab that changes something affecting the header totals calls `eventService.refreshTotals()`;
  `EventDetail` reloads on `totalsRefresh# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm start          # ng serve -> http://localhost:4200 (development configuration)
npm run build      # defaults to the PRODUCTION configuration (see env swap below)
npm run watch      # rebuild on change using the development configuration
npm run format     # Prettier over **/*.{js,mjs,ts,mts,d.ts,html}
npm test           # ng test (Karma + Jasmine)
```

- **The dev server alone is not enough.** `src/environments/environment.ts` points `festanabApi` at
  `http://localhost:3000/api`, which is the sibling repo `../festanabApi` (separate git repo, run
  `npm run dev` there). Without it every screen loads empty. See **Backend** below.
- **Never commit without the user reviewing first.** Make the changes, run the checks, then stop and
  present a summary of the diff; only commit when the user explicitly says so for that change. This holds
  even inside a multi-step refactor that was approved as a whole.
- Committing is covered by the `commit` skill (`.claude/skills/commit/SKILL.md`) — it encodes this
  repo's message convention and the two-repo rule.
- **There are no tests.** Zero `.spec.ts` files exist, so `npm test` starts Karma against an empty
  suite. If you add one, run just that file with `ng test --include='**/my-thing.spec.ts'`.
- **There is no linter.** The Sakai-era `eslint.config.js` (unrunnable eslintrc-shaped config) and the
  eslint packages were removed. The pre-commit check is `npm run format` plus `npm run build` (strict TS
  with `noUnusedLocals`/`noUnusedParameters` + `strictTemplates`), so unused imports fail the build.
- Prettier is the formatting authority: 4 spaces, single quotes, `printWidth: 250`, no trailing commas.
  The wide print width is why most files have very long single-line imports and template attribute lists.

## Backend: ../festanabApi

This app is the client for `../festanabApi` — an Express + TypeScript + MongoDB API in a **separate
git repository** at the same directory level. There is no monorepo and no submodule. All work now
happens from this repo, including backend changes, so:

- **`docs/festanabApi.md` is the canonical backend reference. Read it before touching anything that
  calls the API, and update it in the same commit whenever you add, move or re-auth a route, change a
  response shape, or add a collection.** It holds the wire contract, the full endpoint map (this app's
  service methods → routes, with per-route auth), the GETs that have write side effects, where in the
  backend a change goes, and the cross-repo mismatches that already exist.
- `../festanabApi/CLAUDE.md` is deeper but narrower — go there only for the payroll pipeline and
  data-model internals.
- A feature spanning both sides needs **two commits, one per repo**. Backend check is
  `npm run build` in `../festanabApi` (strict TS; no tests, no linter there either).

The three contract facts that shape most client code: every response is wrapped as `{ data: ... }`;
most GETs return 201; and `verifyToken` is applied **per route**, with a deliberate set of public
endpoints backing this app's unguarded pages (`/employee-hours-record`, `/customer-quotation/:id`,
`/employee-billing/...`, `/debug/hours-calculator`). Never add auth to one of those routes without
checking which page breaks.

## Architecture

Angular 20 standalone app (no NgModules anywhere) using PrimeNG 19 + Tailwind 3, descended from the
PrimeNG "Sakai" template. Deployed to Vercel as an SPA (`vercel.json` rewrites everything to
`index.html`).

**Non-standard bootstrap layout:** `app.config.ts`, `app.routes.ts`, `app.ts` and `mypreset.ts` live in
`src/`, *not* `src/app/`. Everything else is under `src/app/`. `tsconfig.json` defines the aliases `@core/*`,
`@shared/*` and `@environments/*`; prefer them over `../../..` chains in new or touched imports.

### Locale

`LOCALE_ID` is hard-wired to `'es'` and `localeEs` is registered in `app.config.ts`. All UI copy, toast
messages and confirm dialogs are Spanish — match that when adding anything user-facing.

### Routing: two shells

`src/app.routes.ts` splits the app in two:

- **Authenticated area** — path `''` renders `AppLayout` behind `AuthGuard`; `/pages/*` lazy-loads
  `src/app/pages/pages.routes.ts`. Adding a screen here means registering it in `pages.routes.ts`
  *and* in the hardcoded sidebar model in `src/app/layout/component/app.menu.ts`.
- **Public, unguarded routes** at the top level — `customer-quotation/:id`, `employee-hours-record`,
  `employee-billing/:eventId/:employeeId`, `debug`, `landing`, `auth/*`. These are links handed to
  customers/employees, so they must not depend on `AppLayout` or a session.

`/pages/event-detail/:id` is the central screen; its tabs (`quote`, `bills`, `work-record`,
`customer-quote`) are real child routes. `work-record` then renders *its* four tabs
(staff / hours / employee-services / settlement) as child **components**, not routes. Tab lists are
plain `tabs` arrays on the component class.

### Data access

Each page owns a sibling `*.service.ts` that injects `ApiService` (`src/app/core/services/api.ts`) and
declares a `readonly PATH` prefix. `ApiService` prepends `environment.festanabApi`. Interfaces live in
`src/app/core/models/`. `EventsService` is the big one — it covers events, sections/items, bills, hours,
staff, employee services, billing and customer quotes. `docs/festanabApi.md` maps every method here to
its route and auth requirement.

Two things to know about responses:

- **The envelope is removed in `ApiService`.** The API returns `{ data: ... }`; `ApiService.request`
  maps it to `data`, so the generic on a call (`get<Product[]>`) *is* what the subscriber receives.
  Never read `.data` in a component. A 204 (no body) yields `undefined`. All verbs take an options
  object: `{ params?, headers?, skipLoading? }`.
- **HTTP errors arrive on `error`.** `AuthInterceptor` only adds the token and drives the loading
  counter; it does not swallow failures. Use `apiErrorMessage(err, fallback)`
  (`core/http/api-error.ts`) to turn the three backend error shapes into a toast message.

### Auth

Supabase JS (`core/lib/supabase.client.ts`) owns the session; `AuthService` mirrors the access token
into a signal and subscribes to `onAuthStateChange`. `AuthInterceptor` awaits `authService.sessionReady`
before every request and attaches `Authorization: Bearer <token>`. The app never queries Supabase
tables — Supabase is only the identity provider, and the API validates the token.

### Loading spinner

`LoadingService` is a reference counter driven by `AuthInterceptor`; `<app-loading />` in `app.ts`
renders the global overlay. Pass `{ skipLoading: true }` in the options of any `ApiService` call (it sets
the `SKIP_LOADING` `HttpContextToken` from `core/http/skip-loading.ts`) for background requests that shouldn't flash the overlay —
`DashboardService` does this for all four of its calls.

### Shared table

Every list screen renders `<app-table>` (`src/app/shared/components/table/table.ts`, generic class
`Table<T>`, OnPush, signal inputs) configured by one `TableSettings<T>` (`core/models/table-setting.ts`):
`columns` (`field: keyof T`, `title`, `width`, `format: 'cop' | 'date' | 'shortDate' | 'time' | 'decimal'`,
`type: 'boolean' | 'tag'`, `sortable`, optional `value(row)` for computed cells), `actions`
(`action(row, { parentId })`, optional `hide(row)`), `tag` (severity/label for tag columns),
`globalFilters`, `recordLabel`, `paginator`, `minWidth`, `emptyMessage`. Inputs: `settings`, `data`,
`title`, `parentId`, `footer` (a `TableFooter<T>`: values keyed by field, built with `sumColumns()`),
`hideActions`, `serverSearch` (emit `search` instead of filtering locally). Row identity is `_id`.
The hours and services tables shared by liquidación and the employee billing page come from the
factories in `shared/table-settings/`. There are no raw `p-table` usages left; add new lists through
`TableSettings<T>`, not markup.

. "Liquidar Evento" calls `refreshSettlement()` and the
  settlement tab reloads on `settlementRefresh# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm start          # ng serve -> http://localhost:4200 (development configuration)
npm run build      # defaults to the PRODUCTION configuration (see env swap below)
npm run watch      # rebuild on change using the development configuration
npm run format     # Prettier over **/*.{js,mjs,ts,mts,d.ts,html}
npm test           # ng test (Karma + Jasmine)
```

- **The dev server alone is not enough.** `src/environments/environment.ts` points `festanabApi` at
  `http://localhost:3000/api`, which is the sibling repo `../festanabApi` (separate git repo, run
  `npm run dev` there). Without it every screen loads empty. See **Backend** below.
- **Never commit without the user reviewing first.** Make the changes, run the checks, then stop and
  present a summary of the diff; only commit when the user explicitly says so for that change. This holds
  even inside a multi-step refactor that was approved as a whole.
- Committing is covered by the `commit` skill (`.claude/skills/commit/SKILL.md`) — it encodes this
  repo's message convention and the two-repo rule.
- **There are no tests.** Zero `.spec.ts` files exist, so `npm test` starts Karma against an empty
  suite. If you add one, run just that file with `ng test --include='**/my-thing.spec.ts'`.
- **There is no linter.** The Sakai-era `eslint.config.js` (unrunnable eslintrc-shaped config) and the
  eslint packages were removed. The pre-commit check is `npm run format` plus `npm run build` (strict TS
  with `noUnusedLocals`/`noUnusedParameters` + `strictTemplates`), so unused imports fail the build.
- Prettier is the formatting authority: 4 spaces, single quotes, `printWidth: 250`, no trailing commas.
  The wide print width is why most files have very long single-line imports and template attribute lists.

## Backend: ../festanabApi

This app is the client for `../festanabApi` — an Express + TypeScript + MongoDB API in a **separate
git repository** at the same directory level. There is no monorepo and no submodule. All work now
happens from this repo, including backend changes, so:

- **`docs/festanabApi.md` is the canonical backend reference. Read it before touching anything that
  calls the API, and update it in the same commit whenever you add, move or re-auth a route, change a
  response shape, or add a collection.** It holds the wire contract, the full endpoint map (this app's
  service methods → routes, with per-route auth), the GETs that have write side effects, where in the
  backend a change goes, and the cross-repo mismatches that already exist.
- `../festanabApi/CLAUDE.md` is deeper but narrower — go there only for the payroll pipeline and
  data-model internals.
- A feature spanning both sides needs **two commits, one per repo**. Backend check is
  `npm run build` in `../festanabApi` (strict TS; no tests, no linter there either).

The three contract facts that shape most client code: every response is wrapped as `{ data: ... }`;
most GETs return 201; and `verifyToken` is applied **per route**, with a deliberate set of public
endpoints backing this app's unguarded pages (`/employee-hours-record`, `/customer-quotation/:id`,
`/employee-billing/...`, `/debug/hours-calculator`). Never add auth to one of those routes without
checking which page breaks.

## Architecture

Angular 20 standalone app (no NgModules anywhere) using PrimeNG 19 + Tailwind 3, descended from the
PrimeNG "Sakai" template. Deployed to Vercel as an SPA (`vercel.json` rewrites everything to
`index.html`).

**Non-standard bootstrap layout:** `app.config.ts`, `app.routes.ts`, `app.ts` and `mypreset.ts` live in
`src/`, *not* `src/app/`. Everything else is under `src/app/`. `tsconfig.json` defines the aliases `@core/*`,
`@shared/*` and `@environments/*`; prefer them over `../../..` chains in new or touched imports.

### Locale

`LOCALE_ID` is hard-wired to `'es'` and `localeEs` is registered in `app.config.ts`. All UI copy, toast
messages and confirm dialogs are Spanish — match that when adding anything user-facing.

### Routing: two shells

`src/app.routes.ts` splits the app in two:

- **Authenticated area** — path `''` renders `AppLayout` behind `AuthGuard`; `/pages/*` lazy-loads
  `src/app/pages/pages.routes.ts`. Adding a screen here means registering it in `pages.routes.ts`
  *and* in the hardcoded sidebar model in `src/app/layout/component/app.menu.ts`.
- **Public, unguarded routes** at the top level — `customer-quotation/:id`, `employee-hours-record`,
  `employee-billing/:eventId/:employeeId`, `debug`, `landing`, `auth/*`. These are links handed to
  customers/employees, so they must not depend on `AppLayout` or a session.

`/pages/event-detail/:id` is the central screen; its tabs (`quote`, `bills`, `work-record`,
`customer-quote`) are real child routes. `work-record` then renders *its* four tabs
(staff / hours / employee-services / settlement) as child **components**, not routes. Tab lists are
plain `tabs` arrays on the component class.

### Data access

Each page owns a sibling `*.service.ts` that injects `ApiService` (`src/app/core/services/api.ts`) and
declares a `readonly PATH` prefix. `ApiService` prepends `environment.festanabApi`. Interfaces live in
`src/app/core/models/`. `EventsService` is the big one — it covers events, sections/items, bills, hours,
staff, employee services, billing and customer quotes. `docs/festanabApi.md` maps every method here to
its route and auth requirement.

Two things to know about responses:

- **The envelope is removed in `ApiService`.** The API returns `{ data: ... }`; `ApiService.request`
  maps it to `data`, so the generic on a call (`get<Product[]>`) *is* what the subscriber receives.
  Never read `.data` in a component. A 204 (no body) yields `undefined`. All verbs take an options
  object: `{ params?, headers?, skipLoading? }`.
- **HTTP errors arrive on `error`.** `AuthInterceptor` only adds the token and drives the loading
  counter; it does not swallow failures. Use `apiErrorMessage(err, fallback)`
  (`core/http/api-error.ts`) to turn the three backend error shapes into a toast message.

### Auth

Supabase JS (`core/lib/supabase.client.ts`) owns the session; `AuthService` mirrors the access token
into a signal and subscribes to `onAuthStateChange`. `AuthInterceptor` awaits `authService.sessionReady`
before every request and attaches `Authorization: Bearer <token>`. The app never queries Supabase
tables — Supabase is only the identity provider, and the API validates the token.

### Loading spinner

`LoadingService` is a reference counter driven by `AuthInterceptor`; `<app-loading />` in `app.ts`
renders the global overlay. Pass `{ skipLoading: true }` in the options of any `ApiService` call (it sets
the `SKIP_LOADING` `HttpContextToken` from `core/http/skip-loading.ts`) for background requests that shouldn't flash the overlay —
`DashboardService` does this for all four of its calls.

### Shared table

Every list screen renders `<app-table>` (`src/app/shared/components/table/table.ts`, generic class
`Table<T>`, OnPush, signal inputs) configured by one `TableSettings<T>` (`core/models/table-setting.ts`):
`columns` (`field: keyof T`, `title`, `width`, `format: 'cop' | 'date' | 'shortDate' | 'time' | 'decimal'`,
`type: 'boolean' | 'tag'`, `sortable`, optional `value(row)` for computed cells), `actions`
(`action(row, { parentId })`, optional `hide(row)`), `tag` (severity/label for tag columns),
`globalFilters`, `recordLabel`, `paginator`, `minWidth`, `emptyMessage`. Inputs: `settings`, `data`,
`title`, `parentId`, `footer` (a `TableFooter<T>`: values keyed by field, built with `sumColumns()`),
`hideActions`, `serverSearch` (emit `search` instead of filtering locally). Row identity is `_id`.
The hours and services tables shared by liquidación and the employee billing page come from the
factories in `shared/table-settings/`. There are no raw `p-table` usages left; add new lists through
`TableSettings<T>`, not markup.

. Never re-set `eventId# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm start          # ng serve -> http://localhost:4200 (development configuration)
npm run build      # defaults to the PRODUCTION configuration (see env swap below)
npm run watch      # rebuild on change using the development configuration
npm run format     # Prettier over **/*.{js,mjs,ts,mts,d.ts,html}
npm test           # ng test (Karma + Jasmine)
```

- **The dev server alone is not enough.** `src/environments/environment.ts` points `festanabApi` at
  `http://localhost:3000/api`, which is the sibling repo `../festanabApi` (separate git repo, run
  `npm run dev` there). Without it every screen loads empty. See **Backend** below.
- **Never commit without the user reviewing first.** Make the changes, run the checks, then stop and
  present a summary of the diff; only commit when the user explicitly says so for that change. This holds
  even inside a multi-step refactor that was approved as a whole.
- Committing is covered by the `commit` skill (`.claude/skills/commit/SKILL.md`) — it encodes this
  repo's message convention and the two-repo rule.
- **There are no tests.** Zero `.spec.ts` files exist, so `npm test` starts Karma against an empty
  suite. If you add one, run just that file with `ng test --include='**/my-thing.spec.ts'`.
- **There is no linter.** The Sakai-era `eslint.config.js` (unrunnable eslintrc-shaped config) and the
  eslint packages were removed. The pre-commit check is `npm run format` plus `npm run build` (strict TS
  with `noUnusedLocals`/`noUnusedParameters` + `strictTemplates`), so unused imports fail the build.
- Prettier is the formatting authority: 4 spaces, single quotes, `printWidth: 250`, no trailing commas.
  The wide print width is why most files have very long single-line imports and template attribute lists.

## Backend: ../festanabApi

This app is the client for `../festanabApi` — an Express + TypeScript + MongoDB API in a **separate
git repository** at the same directory level. There is no monorepo and no submodule. All work now
happens from this repo, including backend changes, so:

- **`docs/festanabApi.md` is the canonical backend reference. Read it before touching anything that
  calls the API, and update it in the same commit whenever you add, move or re-auth a route, change a
  response shape, or add a collection.** It holds the wire contract, the full endpoint map (this app's
  service methods → routes, with per-route auth), the GETs that have write side effects, where in the
  backend a change goes, and the cross-repo mismatches that already exist.
- `../festanabApi/CLAUDE.md` is deeper but narrower — go there only for the payroll pipeline and
  data-model internals.
- A feature spanning both sides needs **two commits, one per repo**. Backend check is
  `npm run build` in `../festanabApi` (strict TS; no tests, no linter there either).

The three contract facts that shape most client code: every response is wrapped as `{ data: ... }`;
most GETs return 201; and `verifyToken` is applied **per route**, with a deliberate set of public
endpoints backing this app's unguarded pages (`/employee-hours-record`, `/customer-quotation/:id`,
`/employee-billing/...`, `/debug/hours-calculator`). Never add auth to one of those routes without
checking which page breaks.

## Architecture

Angular 20 standalone app (no NgModules anywhere) using PrimeNG 19 + Tailwind 3, descended from the
PrimeNG "Sakai" template. Deployed to Vercel as an SPA (`vercel.json` rewrites everything to
`index.html`).

**Non-standard bootstrap layout:** `app.config.ts`, `app.routes.ts`, `app.ts` and `mypreset.ts` live in
`src/`, *not* `src/app/`. Everything else is under `src/app/`. `tsconfig.json` defines the aliases `@core/*`,
`@shared/*` and `@environments/*`; prefer them over `../../..` chains in new or touched imports.

### Locale

`LOCALE_ID` is hard-wired to `'es'` and `localeEs` is registered in `app.config.ts`. All UI copy, toast
messages and confirm dialogs are Spanish — match that when adding anything user-facing.

### Routing: two shells

`src/app.routes.ts` splits the app in two:

- **Authenticated area** — path `''` renders `AppLayout` behind `AuthGuard`; `/pages/*` lazy-loads
  `src/app/pages/pages.routes.ts`. Adding a screen here means registering it in `pages.routes.ts`
  *and* in the hardcoded sidebar model in `src/app/layout/component/app.menu.ts`.
- **Public, unguarded routes** at the top level — `customer-quotation/:id`, `employee-hours-record`,
  `employee-billing/:eventId/:employeeId`, `debug`, `landing`, `auth/*`. These are links handed to
  customers/employees, so they must not depend on `AppLayout` or a session.

`/pages/event-detail/:id` is the central screen; its tabs (`quote`, `bills`, `work-record`,
`customer-quote`) are real child routes. `work-record` then renders *its* four tabs
(staff / hours / employee-services / settlement) as child **components**, not routes. Tab lists are
plain `tabs` arrays on the component class.

### Data access

Each page owns a sibling `*.service.ts` that injects `ApiService` (`src/app/core/services/api.ts`) and
declares a `readonly PATH` prefix. `ApiService` prepends `environment.festanabApi`. Interfaces live in
`src/app/core/models/`. `EventsService` is the big one — it covers events, sections/items, bills, hours,
staff, employee services, billing and customer quotes. `docs/festanabApi.md` maps every method here to
its route and auth requirement.

Two things to know about responses:

- **The envelope is removed in `ApiService`.** The API returns `{ data: ... }`; `ApiService.request`
  maps it to `data`, so the generic on a call (`get<Product[]>`) *is* what the subscriber receives.
  Never read `.data` in a component. A 204 (no body) yields `undefined`. All verbs take an options
  object: `{ params?, headers?, skipLoading? }`.
- **HTTP errors arrive on `error`.** `AuthInterceptor` only adds the token and drives the loading
  counter; it does not swallow failures. Use `apiErrorMessage(err, fallback)`
  (`core/http/api-error.ts`) to turn the three backend error shapes into a toast message.

### Auth

Supabase JS (`core/lib/supabase.client.ts`) owns the session; `AuthService` mirrors the access token
into a signal and subscribes to `onAuthStateChange`. `AuthInterceptor` awaits `authService.sessionReady`
before every request and attaches `Authorization: Bearer <token>`. The app never queries Supabase
tables — Supabase is only the identity provider, and the API validates the token.

### Loading spinner

`LoadingService` is a reference counter driven by `AuthInterceptor`; `<app-loading />` in `app.ts`
renders the global overlay. Pass `{ skipLoading: true }` in the options of any `ApiService` call (it sets
the `SKIP_LOADING` `HttpContextToken` from `core/http/skip-loading.ts`) for background requests that shouldn't flash the overlay —
`DashboardService` does this for all four of its calls.

### Shared table

Every list screen renders `<app-table>` (`src/app/shared/components/table/table.ts`, generic class
`Table<T>`, OnPush, signal inputs) configured by one `TableSettings<T>` (`core/models/table-setting.ts`):
`columns` (`field: keyof T`, `title`, `width`, `format: 'cop' | 'date' | 'shortDate' | 'time' | 'decimal'`,
`type: 'boolean' | 'tag'`, `sortable`, optional `value(row)` for computed cells), `actions`
(`action(row, { parentId })`, optional `hide(row)`), `tag` (severity/label for tag columns),
`globalFilters`, `recordLabel`, `paginator`, `minWidth`, `emptyMessage`. Inputs: `settings`, `data`,
`title`, `parentId`, `footer` (a `TableFooter<T>`: values keyed by field, built with `sumColumns()`),
`hideActions`, `serverSearch` (emit `search` instead of filtering locally). Row identity is `_id`.
The hours and services tables shared by liquidación and the employee billing page come from the
factories in `shared/table-settings/`. There are no raw `p-table` usages left; add new lists through
`TableSettings<T>`, not markup.

 to force a reload and never
  reach into a sibling with `@ViewChild`.
- Lists that depend on an id and a local refresh use `refreshable(idSignal, refresh$, fetch, initial)`
  (`shared/utils/refreshable.ts`), which returns a signal and unsubscribes with the component.
- Mutations subscribe with `takeUntilDestroyed(this.destroyRef)`; confirm-then-delete flows chain
  `confirm.delete(...).pipe(switchMap(() => api), takeUntilDestroyed(...))`. There is no `destroy# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm start          # ng serve -> http://localhost:4200 (development configuration)
npm run build      # defaults to the PRODUCTION configuration (see env swap below)
npm run watch      # rebuild on change using the development configuration
npm run format     # Prettier over **/*.{js,mjs,ts,mts,d.ts,html}
npm test           # ng test (Karma + Jasmine)
```

- **The dev server alone is not enough.** `src/environments/environment.ts` points `festanabApi` at
  `http://localhost:3000/api`, which is the sibling repo `../festanabApi` (separate git repo, run
  `npm run dev` there). Without it every screen loads empty. See **Backend** below.
- **Never commit without the user reviewing first.** Make the changes, run the checks, then stop and
  present a summary of the diff; only commit when the user explicitly says so for that change. This holds
  even inside a multi-step refactor that was approved as a whole.
- Committing is covered by the `commit` skill (`.claude/skills/commit/SKILL.md`) — it encodes this
  repo's message convention and the two-repo rule.
- **There are no tests.** Zero `.spec.ts` files exist, so `npm test` starts Karma against an empty
  suite. If you add one, run just that file with `ng test --include='**/my-thing.spec.ts'`.
- **There is no linter.** The Sakai-era `eslint.config.js` (unrunnable eslintrc-shaped config) and the
  eslint packages were removed. The pre-commit check is `npm run format` plus `npm run build` (strict TS
  with `noUnusedLocals`/`noUnusedParameters` + `strictTemplates`), so unused imports fail the build.
- Prettier is the formatting authority: 4 spaces, single quotes, `printWidth: 250`, no trailing commas.
  The wide print width is why most files have very long single-line imports and template attribute lists.

## Backend: ../festanabApi

This app is the client for `../festanabApi` — an Express + TypeScript + MongoDB API in a **separate
git repository** at the same directory level. There is no monorepo and no submodule. All work now
happens from this repo, including backend changes, so:

- **`docs/festanabApi.md` is the canonical backend reference. Read it before touching anything that
  calls the API, and update it in the same commit whenever you add, move or re-auth a route, change a
  response shape, or add a collection.** It holds the wire contract, the full endpoint map (this app's
  service methods → routes, with per-route auth), the GETs that have write side effects, where in the
  backend a change goes, and the cross-repo mismatches that already exist.
- `../festanabApi/CLAUDE.md` is deeper but narrower — go there only for the payroll pipeline and
  data-model internals.
- A feature spanning both sides needs **two commits, one per repo**. Backend check is
  `npm run build` in `../festanabApi` (strict TS; no tests, no linter there either).

The three contract facts that shape most client code: every response is wrapped as `{ data: ... }`;
most GETs return 201; and `verifyToken` is applied **per route**, with a deliberate set of public
endpoints backing this app's unguarded pages (`/employee-hours-record`, `/customer-quotation/:id`,
`/employee-billing/...`, `/debug/hours-calculator`). Never add auth to one of those routes without
checking which page breaks.

## Architecture

Angular 20 standalone app (no NgModules anywhere) using PrimeNG 19 + Tailwind 3, descended from the
PrimeNG "Sakai" template. Deployed to Vercel as an SPA (`vercel.json` rewrites everything to
`index.html`).

**Non-standard bootstrap layout:** `app.config.ts`, `app.routes.ts`, `app.ts` and `mypreset.ts` live in
`src/`, *not* `src/app/`. Everything else is under `src/app/`. `tsconfig.json` defines the aliases `@core/*`,
`@shared/*` and `@environments/*`; prefer them over `../../..` chains in new or touched imports.

### Locale

`LOCALE_ID` is hard-wired to `'es'` and `localeEs` is registered in `app.config.ts`. All UI copy, toast
messages and confirm dialogs are Spanish — match that when adding anything user-facing.

### Routing: two shells

`src/app.routes.ts` splits the app in two:

- **Authenticated area** — path `''` renders `AppLayout` behind `AuthGuard`; `/pages/*` lazy-loads
  `src/app/pages/pages.routes.ts`. Adding a screen here means registering it in `pages.routes.ts`
  *and* in the hardcoded sidebar model in `src/app/layout/component/app.menu.ts`.
- **Public, unguarded routes** at the top level — `customer-quotation/:id`, `employee-hours-record`,
  `employee-billing/:eventId/:employeeId`, `debug`, `landing`, `auth/*`. These are links handed to
  customers/employees, so they must not depend on `AppLayout` or a session.

`/pages/event-detail/:id` is the central screen; its tabs (`quote`, `bills`, `work-record`,
`customer-quote`) are real child routes. `work-record` then renders *its* four tabs
(staff / hours / employee-services / settlement) as child **components**, not routes. Tab lists are
plain `tabs` arrays on the component class.

### Data access

Each page owns a sibling `*.service.ts` that injects `ApiService` (`src/app/core/services/api.ts`) and
declares a `readonly PATH` prefix. `ApiService` prepends `environment.festanabApi`. Interfaces live in
`src/app/core/models/`. `EventsService` is the big one — it covers events, sections/items, bills, hours,
staff, employee services, billing and customer quotes. `docs/festanabApi.md` maps every method here to
its route and auth requirement.

Two things to know about responses:

- **The envelope is removed in `ApiService`.** The API returns `{ data: ... }`; `ApiService.request`
  maps it to `data`, so the generic on a call (`get<Product[]>`) *is* what the subscriber receives.
  Never read `.data` in a component. A 204 (no body) yields `undefined`. All verbs take an options
  object: `{ params?, headers?, skipLoading? }`.
- **HTTP errors arrive on `error`.** `AuthInterceptor` only adds the token and drives the loading
  counter; it does not swallow failures. Use `apiErrorMessage(err, fallback)`
  (`core/http/api-error.ts`) to turn the three backend error shapes into a toast message.

### Auth

Supabase JS (`core/lib/supabase.client.ts`) owns the session; `AuthService` mirrors the access token
into a signal and subscribes to `onAuthStateChange`. `AuthInterceptor` awaits `authService.sessionReady`
before every request and attaches `Authorization: Bearer <token>`. The app never queries Supabase
tables — Supabase is only the identity provider, and the API validates the token.

### Loading spinner

`LoadingService` is a reference counter driven by `AuthInterceptor`; `<app-loading />` in `app.ts`
renders the global overlay. Pass `{ skipLoading: true }` in the options of any `ApiService` call (it sets
the `SKIP_LOADING` `HttpContextToken` from `core/http/skip-loading.ts`) for background requests that shouldn't flash the overlay —
`DashboardService` does this for all four of its calls.

### Shared table

Every list screen renders `<app-table>` (`src/app/shared/components/table/table.ts`, generic class
`Table<T>`, OnPush, signal inputs) configured by one `TableSettings<T>` (`core/models/table-setting.ts`):
`columns` (`field: keyof T`, `title`, `width`, `format: 'cop' | 'date' | 'shortDate' | 'time' | 'decimal'`,
`type: 'boolean' | 'tag'`, `sortable`, optional `value(row)` for computed cells), `actions`
(`action(row, { parentId })`, optional `hide(row)`), `tag` (severity/label for tag columns),
`globalFilters`, `recordLabel`, `paginator`, `minWidth`, `emptyMessage`. Inputs: `settings`, `data`,
`title`, `parentId`, `footer` (a `TableFooter<T>`: values keyed by field, built with `sumColumns()`),
`hideActions`, `serverSearch` (emit `search` instead of filtering locally). Row identity is `_id`.
The hours and services tables shared by liquidación and the employee billing page come from the
factories in `shared/table-settings/`. There are no raw `p-table` usages left; add new lists through
`TableSettings<T>`, not markup.

 /
  `ngOnDestroy` boilerplate left in pages; don't reintroduce it.
- Forms are reactive (`FormBuilder`), with `form.markAllAsTouched()` on an invalid submit; the hour
  dialogs share `defaultTimeRange()`, `endOfToday()` and `startBeforeEndValidator` from
  `shared/forms/time-range.ts`.

### Naming conventions

No `.component.ts`/`.component.html` suffixes and no class suffixes: `inventory.ts` exports `Inventory`,
`table.ts` exports `Table`. Page-level services keep `.service.ts` (`inventory.service.ts` →
`InventoryService`) while core services drop it (`core/services/api.ts` → `ApiService`). Selectors are
`app-*`. Model interfaces are inconsistently prefixed (`IHour`, `IEmployee` vs. `Event`, `Product`,
`Setting`) — follow whatever the neighbouring model does.

### Toasts, confirms, formatting

- Toasts go through `NotificationService` (`core/services/notification.ts`): `success`, `error`, `warn`,
  `info`. `MessageService` is provided once in `app.config.ts` and rendered by the single `<p-toast>` in
  `AppLayout`; only pages outside the layout (login, debug, employee-hours-record) render their own.
  Never add `providers: [MessageService]` or a `<p-toast>` to a page under the layout.
- Confirms go through `ConfirmService` (`core/services/confirm.ts`): `confirm(message, options?)` and
  `delete(what, name?)` return an `Observable<void>` that emits on accept and completes either way.
  Same hosting rule: one `<p-confirmdialog>` in `AppLayout`.
- Money and long dates use the shared pipes `| cop` and `| longDate` (`shared/pipes/`); `| mask` hides
  a number keeping its length. Don't inline `currency: 'COP'...` or the long date format in templates.
- Event status labels, tag severities and header colours live in `core/models/event-status.ts`
  (`EventStatus`, `EVENT_STATUS_META`, `EVENT_STATUS_OPTIONS`, `eventStatusLabel()`, `eventStatusSeverity()`).
- Public URLs handed to customers/employees come from `PublicLinkService` (`core/services/public-link.ts`).

### Theming

`src/mypreset.ts` defines the `Noir` preset (zinc-based, built on PrimeNG Aura), wired in
`app.config.ts` with `darkModeSelector: '.app-dark'` — matched by
`darkMode: ['selector', '[class="app-dark"]']` in `tailwind.config.js`. `LayoutService` holds menu/theme
state as signals; nothing is persisted, so dark mode resets on reload. Global styles chain through `src/styles.scss` →
`tailwind.css` + `assets/layout/layout.scss`.

## Domain notes

The app bills event staff under Colombian labour rules. `IHour` (`core/models/hour.ts`) enumerates every
surcharge bucket — ordinary / overtime × daytime / nighttime × Sunday-holiday, plus transport allowance —
and `Setting` (`core/models/setting.ts`) holds the configurable surcharge rates, edited under
`/pages/settings`. **The hour classification math lives in the API**, exposed via
`event/debug-classify-hours`; the `/debug/hours-calculator` page is just a UI over that endpoint. Don't
reimplement the calculation client-side.

The AIU section rates (Administración, Imprevistos, Gestión, Contabilidad as a share of "Utilidad")
live in `pages/events/components/quote/aiu.ts`.

Event status values are `inQuote` → `approved` → `pending` → `completed` (`core/models/event-status.ts`).
`completed` locks a lot of editing — check `isEventCompleted$` / `totalEvent.status === 'completed'`
before adding mutating UI.

## Known rough edges

- `src/environments/environment.prod.ts` has `production: false`, and both env files commit a Supabase
  key whose JWT payload is `"role": "service_role"` — a privileged key shipped to the browser. Treat
  rotating it to the anon key as outstanding work; don't propagate it further.
- `shared/utils/export-event.ts`: the first ~100 lines (an `xlsx`-based implementation) are commented
  out; the live export is `exportToExcel` using `exceljs` + `file-saver`. The `xlsx` dependency was removed.
- Inventory has no delete: the backend has no inventory delete route, and the client's fake
  `deleteProduct` (toast without API call) was removed. Adding it is a two-repo change.
- `/employee-hours-record` is unguarded but calls the token-protected `edit-hour` when editing an
  existing entry (`employee-hours-record.ts:236`), so employee edits 401. See the mismatch list in
  `docs/festanabApi.md`.
