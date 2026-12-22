# Praavyo platform

Praavyo is one Next.js application for school life, student identity and portfolios, communication, events, CAS, and internal exams. Internal npm workspaces keep domain rules, persistence, authentication, server services, and shared browser helpers organized.

## Start here

Run commands from this repository root:

```bash
npm ci
npm run dev
```

Local settings live in **`apps/pravyo/.env.local`**. Both the app and operational scripts use that application directory. See [local development](docs/setup/local-development.md) and [environment settings](docs/setup/environment.md). There is deliberately no committed environment template.

Use Node.js 22.18 or newer; the recommended LTS major is in [.node-version](.node-version). The [CI definition](.github/workflows/verify.yml) checks the minimum supported runtime and Node 24 with temporary local databases.

## Where things live

| Folder | Purpose |
| --- | --- |
| `apps/pravyo/` | The only Next.js app: routes, feature components, application services, app-owned models, and Jest tests. |
| `packages/cas/` | Assessment and internal-exam services, feature UI, and domain/integration tests. |
| `packages/core/` | Browser-safe domain calculations, workflow rules, dates, grade levels, and shared vocabularies. |
| `packages/db/` | Cached MongoDB connection and shared schemas. |
| `packages/auth/` | Shared NextAuth configuration and authorization helpers. |
| `packages/platform/` | Shared server responses, durable notifications, realtime, and Web Push. |
| `packages/ui/` | Shared browser/PWA helpers and brand artwork. |
| `scripts/` | Categorized operational tools and verification utilities. |
| `data/` | Curriculum source/compiled inputs and narrowly scoped seed manifests. |
| `docs/` | All supporting documentation, discussions, design references, business files, and archives. |

**CAS is part of the app.** There is no separate `apps/cas` application, CAS development port, or CAS login deployment.

## Everyday commands

```bash
npm run dev               # local application
npm run check:structure   # imports, boundaries, links, and file hygiene
npm run check:tracking    # read-only project inventory freshness
npm run docs:refresh      # regenerate the maintained file-path inventory
npm run lint              # application + workspaces + tools
npm test                  # tooling + CAS + application tests
npm run check             # all the checks above
npm run build:isolated    # production build with disposable local MongoDB
npm run build             # build with the configured application environment
npm start                 # serve an existing production build
```

`build:isolated` requires `mongod` on PATH or `CAS_TEST_MONGOD`. The ordinary build can read the configured database during prerendering. Maintenance scripts are separate from verification and can alter real data; see the [command reference](docs/setup/commands.md).

## Documentation

Use [project tracking](docs/project-tracking/README.md) for the [whole-project status](docs/project-tracking/project-status.md), feature/source/test ownership, data/access boundaries, integrations, gaps, evidence, and handoff. Its generated inventory and root freshness check keep maintained file paths discoverable; feature progress and behavioral evidence are updated with each affected task.

Open the [documentation index](docs/README.md) for setup, architecture, product scope, discussions, school partnership materials, and operating notes. Open the [project map](docs/architecture/project-map.md) to find code by feature.

Private student imports, private reports, and local rollback copies live under ignored `docs/private/`. Generated screenshots and working files live under ignored `.artifacts/`. These folders are not included in a fresh clone. Framework/tool-managed folders such as `node_modules`, `.next`, and `.jetro` have their own conventional locations.

Use the root lockfile and root install command. Individual workspace manifests declare their own dependencies; they do not represent separate installations or deployments. Visible brand names use Praavyo; the established technical namespace remains `@pravyo/*`.

This project is proprietary. All rights reserved.
