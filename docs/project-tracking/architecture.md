# Architecture quick reference

Indexed 2026-12-21. The detailed authority is [system architecture](../architecture/system-architecture.md); use the [project map](../architecture/project-map.md) for organization, [feature map](feature-map.md) for task impact, and generated [inventory](repository-inventory.md) for exact maintained paths. [Data/access](data-and-access.md) maps record ownership and cross-feature contracts; [integrations](integrations.md) maps service/configuration boundaries. Update the affected owning guide when architecture changes.

## System shape

One Next.js app at `apps/pravyo`, organized as a modular monolith with internal npm workspaces. CAS is a feature, not another service, login, development server, or deployment. Run installs and routine commands from the root with its lockfile.

```text
Page or API route (apps/pravyo/app)
  -> feature UI (components) and policy/orchestration (lib/<feature>)
  -> app-owned models or shared @pravyo/db models
  -> app DB wrapper -> shared cached MongoDB connection

Pure browser-safe rules: @pravyo/core
Shared server responses/transports: @pravyo/platform
Shared browser/PWA helpers: @pravyo/ui
CAS/internal-exam implementation: @pravyo/cas
```

## Dependency boundaries

| Owner | Responsibility / direction |
| --- | --- |
| `packages/core` | Pure domain rules. No DB, auth, server transport, or app-route imports. |
| `packages/db` | Shared schemas and cached connection; can depend on pure core rules. |
| `packages/platform` | Shared server services, HTTP responses, notifications/realtime/push; depends on core/db. |
| `packages/auth` | Shared authentication/authorization; depends on db/platform. |
| `packages/ui` | Browser helpers and canonical assets; keep server dependencies out. |
| `packages/cas` | Assessment UI/services/validation/reports; consumes exported shared packages. |
| `apps/pravyo` | Routes, feature UI/helpers, app adapters, app-owned models; consumes workspace exports. |

Packages must not import app internals. Feature/domain helpers must not import app delivery code. Browser entry points must not reach server dependencies through indirect imports. Use exported `@pravyo/*` paths across package boundaries.

## Changes with data or access consequences

- App routes use [the app DB wrapper](../../apps/pravyo/lib/infrastructure/db.js); preserve its initialization beyond the shared connection.
- Some app model files intentionally re-export shared schemas. Keep one implementation per entity and preserve registration imports needed for `.populate()` in cold functions.
- `proxy.js` navigation checks do not replace server-side record authorization. Resolve school/role/assignment/ownership and parent-child permission on the server.
- A school is represented by its school-admin account; do not infer a new School collection from a reference name. Student, teacher, parent, and user identities have distinct rules.
- Enrollment history, IEMIS identity, transfer state, writing provenance, and published report snapshots are domain contracts. Read their specific guide before changing their behavior.
- Keep the current package module mode. Changing it can alter NextAuth interoperability.

## Verification and related guides

`npm run check:structure` enforces resolved import/package/layer boundaries, client/server reachability, cycles, native CLI imports, and document links. `npm run check:tracking` separately detects structural inventory drift without writes; `npm run docs:refresh` regenerates its one maintained output. These commands are not runtime services and do not load app code/credentials. Code changes also need relevant lint/tests; import/rendering changes need `npm run build:isolated`. See [commands](../setup/commands.md), [rules](rules.md), and [verification](verification.md).

Domain details: [IEMIS](../architecture/iemis-identity.md), [academic years and portfolios](../product/academic-year-and-portfolio.md), [guardian access](../product/parent-app.md), [realtime and notices](../architecture/realtime-and-notices.md), [work indicators](../product/work-indicators.md). Read only the guide relevant to the task.

The [architecture review](../operations/architecture-review-2026-12-21.md) records a dated local verification pass. Neither that review nor this summary certifies live hosting state or all authenticated journeys.
