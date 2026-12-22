# Working rules

Established 2026-12-21 for focused maintenance. Read with [AGENTS.md](../../AGENTS.md); detailed architecture remains in the [system guide](../architecture/system-architecture.md).

## Before editing

1. State the requested user-visible outcome and acceptance criteria. For documentation work, state which instructions or records should improve.
2. Inspect `git status --short` and the relevant diff. Preserve existing edits and untracked files; they may belong to the owner or another task.
3. Select affected `F-*`, `S-*`, and relevant `I-*` IDs from [project status](project-status.md), the [feature map](feature-map.md), and [integrations](integrations.md). Trace the entry point into components, helpers, models, and tests; search the inventory for exact paths. Avoid a repository-wide semantic review for a scoped request.
4. Write a short [change brief](change-template.md) listing expected files, excluded behavior, shared dependencies, and validation. This is a scope record, not an extra approval step for ordinary authorized work.

## While changing a feature

- Make the smallest coherent change that fulfills the requirement. Do not add unrelated refactors, redesigns, dependency upgrades, file moves, renames, or formatting sweeps.
- Search for consumers before editing shared code. Shared CSS, layouts, providers, authentication, schemas, exports, and pure domain rules can affect several role surfaces.
- When a necessary dependency edit becomes clear, extend the brief with the reason and check the affected consumers. Put optional improvements in the queue; do not implement them incidentally.
- Reuse existing feature helpers and exported workspace APIs. Business rules belong in feature helpers, rather than being copied into pages or route handlers.
- Preserve existing files' module conventions. Consult the installed Next.js documentation for framework changes, as required by AGENTS.md.

## Protected behavior

| Boundary | Preserve |
| --- | --- |
| Identity and authorization | Server-side role, school, ownership, teacher assignment, and parent-child checks. Navigation gates alone do not authorize a record. |
| Institutional registration | Student/teacher identity creation remains subject to the institution registration policy in `lib/auth/authz.js`. |
| Student history | Current enrollment, historical school ownership, transfers, portfolio provenance, and academic-year behavior. |
| Assessment | Separate CAS/internal-exam rules, publication locks, and saved published report snapshots. |
| Persistence | The app DB wrapper's initialization and Mongoose model-registration imports required by populated records. |
| Cross-feature effects | Existing notification timing, recipients, event workflow, media lifecycle, and public/private visibility unless the request explicitly changes them. |
| Runtime layers | Browser-safe `core`, shared server `platform`, one schema implementation per entity, and exported package boundaries. |

Paths beginning with `lib/` in the table are relative to `apps/pravyo/`. Read [architecture](architecture.md) before changing these boundaries.

## Verify and finish

- Compare the final task changes with the starting worktree, including new files. Explain each changed path; remove only accidental edits introduced by this task.
- Run `npm run check:structure` and `npm run check:tracking` for repository changes. Refresh the generated inventory with `npm run docs:refresh` after path additions/removals/renames. For code, run relevant lint and behavioral tests. Application import/rendering changes need `npm run build:isolated`; visual behavior needs browser checks and [screenshots](screenshot.md). Node-only inventory tooling uses its focused tooling checks.
- A shared contract change needs representative checks for its known consumers. If validation is blocked, record the blocker and leave that claim unverified.
- Pure documentation changes need link/structure validation and content review; do not run an application build or browser session solely for prose edits.
- Update the audit log, compact memory, task/phase state, affected project-status/evidence rows, and any affected owning guide using the [update triggers](README.md#update-triggers-and-freshness). Record what actually ran, including failures and skips. Register new feature responsibilities and preserve unaffected features' evidence.
- A changed contract invalidates relevant old acceptance claims until rechecked; retain old results as history in [verification](verification.md). Put unrelated defects, gaps, and proposals in [backlog](risks-and-backlog.md) with evidence instead of expanding the current implementation.

## Data and operations

Use root npm commands and `apps/pravyo/.env.local` as documented in [setup](../setup/environment.md). Never print secrets or use the school database for routine verification. Review operational scripts before execution. Documentation or code maintenance does not authorize production data writes, deployments, real notifications, commits, or history rewriting; the owner creates commits unless explicitly requested otherwise.
