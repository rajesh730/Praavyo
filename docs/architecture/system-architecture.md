# System architecture

Organization re-inspected on 2026-12-21. One deployed Next.js application, organized as a modular monolith with npm workspace packages. Folder boundaries express ownership; they do not introduce separate services or separate databases.

## Workspace responsibilities

| Workspace | Responsibility | Internal dependencies |
| --- | --- | --- |
| `@pravyo/core` | Browser-safe calculations, event workflow/dates, writing categories, activity labels, grade levels, subject rules, and channel names. | None. |
| `@pravyo/db` | Cached MongoDB connection, shared identity/portfolio schemas, and assessment schemas. | core |
| `@pravyo/platform` | HTTP response helpers, durable notifications, realtime transport, and Web Push. Server code. | core, db |
| `@pravyo/auth` | NextAuth configuration, credentials, and shared authorization helpers. | db, platform |
| `@pravyo/ui` | Browser/PWA helpers, device sign-out, and canonical brand artwork. | None; framework peers and icon dependency are declared. |
| `@pravyo/cas` | Assessment/internal-exam services, validation, reports, and feature components. | auth, core, db, platform, ui |
| `@pravyo/web` | App Router delivery, product UI, application domain services and app-specific models. | All of the above. |

The graph is acyclic. Previously `core` contained database-backed server services while `db` imported pure assessment constants from it. Server services now live in `platform`, so `core` is a dependency leaf.

Every package declares its direct runtime dependencies and framework peers. The root `package-lock.json` manages the installation. Native Node and Next.js use the same explicit package exports. Keep the existing package module mode for NextAuth interoperability.

## Application layers

```text
Browser / HTTP request
  -> app/ page or API route
  -> lib/<feature>/ policy and orchestration
  -> app models or @pravyo/db shared schemas
  -> cached MongoDB connection

Shared transports and server responses: @pravyo/platform
Shared pure calculations: @pravyo/core
```

- `app/` owns URLs, request parsing, session/role gates, and rendering.
- `components/<feature>/` owns feature UI. `components/layout/` holds the shared dashboard shell; `components/ui/` holds visual primitives; `components/shared/` holds larger cross-feature composition helpers.
- `lib/<feature>/` owns domain rules and orchestration. Existing `client/`, `exams/`, `admin/`, and `notifications/` modules retain their roles.
- `lib/infrastructure/` contains app-level server adapters and connection initialization; shared implementations can delegate to `platform`.
- `models/` owns app-specific schema definitions and intentional compatibility exports.

New route work should use existing route/auth/response helpers and delegate business rules. Existing large routes and components remain an incremental engineering backlog; moving their files does not establish that their internal responsibilities have been rewritten.

Shared notification context and hooks live in `lib/client/notificationContext.js`; the toast provider renders in `components/notifications/NotificationSystem.js`. Helpers consume the context contract without importing the UI implementation.

## Model and connection ownership

`packages/db/models/` holds shared schemas, including identity, portfolio, and assessment records. App-owned event, notice, messaging, publication, media, and school showcase schemas remain in `apps/pravyo/models/`.

Eleven app model files intentionally re-export shared models. These are import adapters, not second schema definitions. Keep one schema implementation per entity and retain explicit model registration imports used by `.populate()` in cold server functions.

Schemas import shared pure vocabularies from `core`. They do not import application services, route handlers, or components. Event workflow rules, writing categories, and platform action labels each have one implementation in `core`.

`packages/db/connect.js` owns the cached connection. [The app wrapper](../../apps/pravyo/lib/infrastructure/db.js) also performs app-specific initialization. Preserve that behavior when changing imports.

## Authentication and tenant boundaries

Shared authentication is in `packages/auth/`. The app's `proxy.js` handles navigation gates; server authorization still resolves actor, school ownership, and parent-child permissions. A page redirect or role label does not replace object-level authorization.

Do not change school identity, enrollment history, published report snapshots, or notification timing as part of a path refactor. CAS and internal exams share the app identity but retain their distinct academic rules and APIs.

## UI and styles

The app retains global tokens in `app/globals.css` and assessment styles in `app/cas.css`. Tailwind's explicit source directive scans `packages/cas`. Both app and assessment logos import `@pravyo/ui/assets/pravyo-logo.png`.

The CAS shell retains its existing full-screen behavior. A new school-wide layout can change that behavior even if route URLs stay identical; check it deliberately.

## Enforcement and verification

- `npm run check:structure`: source syntax, module paths/exports, declared dependencies, package/file cycles, resolved layer boundaries, transitive browser-to-server imports, native CLI resolution, docs links, environment-file hygiene, and root command targets.
- `npm run check:tracking`: read-only freshness check for the generated maintained file inventory. `npm run docs:refresh` regenerates the index after path changes. The [whole-project registers](../project-tracking/README.md) separately track feature/shared/service ownership, data contracts, status, gaps, and evidence; file indexing does not infer semantic completeness.
- `npm run lint`: Next.js/application rules plus package/tooling syntax and boundary rules.
- `npm test`: tooling, CAS, and application tests.
- `npm run build:isolated`: production compilation and prerendering against a disposable loopback database, with external integrations disabled.

These checks do not establish authenticated browser usability, production service health, or live deployment settings. See [maintenance](../operations/maintenance.md), [the project map](project-map.md), and [the restructure record](../operations/repository-restructure.md).

## Durable boundaries

Consumers cross package boundaries through exported `@pravyo/*` paths. Relative imports stay within the owning package, except test files may use shared root test infrastructure. Runtime modules and build tools do not depend on implementations inside feature test folders.

The graph checker resolves actual module targets. Client entry points must not reach database/auth/server-transport modules, even through an intermediate helper. Application and CAS domain helpers must not import delivery code. Native operational scripts must not indirectly depend on Next.js-only aliases or extensionless ESM imports.

The [CI workflow](../../.github/workflows/verify.yml) defines locked installation, the full check pipeline, and an isolated build on Node 22.18 and Node 24. An official MongoDB image supplies the executable for temporary loopback replica sets. CI receives no application secrets and does not deploy. A hosted run occurs after the owner commits/pushes the workflow; local validation is recorded separately.
