# Praavyo repository guide

Start with [README.md](README.md), the [documentation index](docs/README.md), and the [system architecture](docs/architecture/system-architecture.md).

For ongoing tasks, use [project tracking](docs/project-tracking/README.md): read its [current memory](docs/project-tracking/memory.md) and [working rules](docs/project-tracking/rules.md), then select affected feature/shared/integration IDs from [whole-project status](docs/project-tracking/project-status.md), the [feature map](docs/project-tracking/feature-map.md), and service register as needed. Search the [generated inventory](docs/project-tracking/repository-inventory.md) for exact paths. Read only relevant source/guides unless dependencies or evidence require a broader review.

- Before editing, record the requested outcome, expected files, excluded behavior, shared consumers, and checks using the [change brief](docs/project-tracking/change-template.md). A small task can keep this brief in the [audit log](docs/project-tracking/audit-log.md); it is not an additional approval requirement.
- Keep changes within the requested scope. Trace consumers before editing shared code, explain necessary scope expansions, and defer unrelated refactors or redesigns. Preserve pre-existing work; review this task's changes against its starting state, including untracked files.
- At handoff, update the audit log, compact memory, task state, and affected project-status/verification/backlog records with actual changes, checks, limitations, and next action. Update requirements, data/access, integrations, architecture/design guides, decisions, and release gates only when affected. Preserve unaffected evidence; mark changed contracts' old acceptance as needing recheck. Do not claim source/test presence establishes completeness or local tests establish deployed behavior.
- After maintained file paths are added/deleted/renamed, run `npm run docs:refresh` and `npm run check:tracking`. Register new feature responsibilities and source/test ownership in project status and the feature map. Inventory checks detect structural drift; semantic status still needs the task handoff update.

- This is one Next.js application at `apps/pravyo`, with internal npm workspaces. CAS is a feature package, not a separate app or deployment.
- Run installation and routine commands from the repository root. Use `npm ci`, `npm run dev`, `npm run check`, and, with local MongoDB, `npm run build:isolated`.
- The only local environment source is `apps/pravyo/.env.local`. Operational scripts import `scripts/shared/load-environment.cjs`. Never print secrets or connect routine verification to the school database.
- Group app helpers by feature under `apps/pravyo/lib/`. Pages and route handlers call these helpers; helpers and packages must not import application route code.
- `packages/core` is browser-safe domain logic. Shared server services belong in `packages/platform`. Shared schemas live in `packages/db`; app-specific schemas and intentional compatibility exports live in `apps/pravyo/models`.
- Preserve the app database wrapper's initialization behavior, model-registration side-effect imports, role/school/parent-child authorization, historical enrollment, and published report snapshots.
- Visible brand: Praavyo. Existing technical namespace: `@pravyo/*`.
- Read the installed Next.js guides in `node_modules/next/dist/docs/` for framework changes. Keep the existing package module mode; adding `type: module` can change NextAuth interop.
- Store supporting documents in `docs/`, private source records in ignored `docs/private/`, and generated output in ignored `.artifacts/`. Historical discussions and audit notes are dated context, not current setup instructions.
- Run `npm run check:structure`, relevant lint and tests, and a build for import/rendering changes. Browser checks are needed for changes to visual behavior; Node tests do not establish visual correctness.
- Review maintenance commands before running them. This refactor does not authorize production database mutations, deployments, notifications, or Git history rewriting. The owner creates commits unless explicitly requested otherwise.
