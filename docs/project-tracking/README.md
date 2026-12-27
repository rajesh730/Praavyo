# Praavyo project tracking

Created 2026-12-21; expanded during `T-002` to track the whole project. This folder is the working record for every role, feature family, shared system, integration, verification area, and operating responsibility. Detailed setup and domain guides remain in their existing locations.

## Project overview

Open [project status](project-status.md) for the register of 29 feature areas (`F-01` to `F-29`) and six shared/operating areas (`S-01` to `S-06`). The [feature map](feature-map.md) connects them to source, models/contracts, tests, and adjacent consumers. The generated [repository inventory](repository-inventory.md) indexes all maintained paths, including pages/APIs, helpers/components, schemas, packages, tests, scripts, CI, data, assets, and documents.

Implementation presence, acceptance results, browser checks, and deployed readiness are separate facts. See [verification](verification.md) for evidence and [gaps/backlog](risks-and-backlog.md) for uncertainty and remaining work. This is a project tracker, not a claim that every feature is complete.

## Start a task

1. Read [all projects](projects.md), then [memory](memory.md) and [rules](rules.md). Check the current worktree before editing.
2. Select the affected IDs in project status and the [feature map](feature-map.md). Read that area's entry point, relevant imports, and tests; search the inventory for exact paths and open detailed guides only as needed.
3. Record the outcome, expected files, exclusions, shared consumers, and validation using the [change brief](change-template.md). A small task can keep its brief directly in the [audit log](audit-log.md).
4. Make the focused change, review this task's diff against its starting state, run the relevant checks, and record the actual outcome.
5. Update memory, the task/evidence record, and affected project status. Apply the update triggers below; preserve unaffected areas and their evidence.

Do not load every document or review the whole codebase for a local fix. Expand investigation when an import, shared contract, authorization rule, failing check, or requested audit requires it. Human-written status and behavior records are maintained with changes. File-path inventory refresh/checking is automated; it does not infer changed semantics or feature completeness.

## Files

| File | Purpose | Update when |
| --- | --- | --- |
| [projects.md](projects.md) | Every project on one page, for the owner: status, folder, next step, what is waiting | At the end of every task |
| [project-status.md](project-status.md) | Whole-project feature/shared-system state and next evidence | An affected feature's implementation or acceptance state changes |
| [repository-inventory.md](repository-inventory.md) | Generated complete maintained path index | Refresh after path additions, deletions, or renames |
| [rules.md](rules.md) | Scope control and protected behavior | A durable working rule changes |
| [memory.md](memory.md) | Compact current state and next handoff | A task finishes, pauses, or changes direction |
| [feature-map.md](feature-map.md) | Where to start and what else a change can affect | Ownership, entry points, or shared contracts change |
| [change-template.md](change-template.md) | Reusable task brief and completion record | The task process changes |
| [product-requirements.md](product-requirements.md) | Product purpose, scope, and acceptance rules | Product requirements change |
| [phases.md](phases.md) | Delivery stages and the small current work queue | A task or stage changes status |
| [design.md](design.md) | Visual sources and UX acceptance checks | A design convention changes |
| [architecture.md](architecture.md) | Short architecture and protected dependency boundaries | Architecture changes |
| [data-and-access.md](data-and-access.md) | Actors, model ownership, and cross-feature data/access contracts | Identity, authorization, schema, visibility, or history changes |
| [integrations.md](integrations.md) | Service/configuration owners and live evidence needed | An adapter, service contract, or configuration group changes |
| [verification.md](verification.md) | Current/historical checks and coverage limits | A task adds or invalidates evidence |
| [risks-and-backlog.md](risks-and-backlog.md) | Confirmed findings, unknowns, proposals, next actions | A gap is found, selected, changed, or resolved |
| [deploy.md](deploy.md) | Release preparation, deployment evidence, and rollback | A release is prepared or performed |
| [go-live-checklist.md](go-live-checklist.md) | Evidence required for a specific release | Readiness evidence changes |
| [audit-log.md](audit-log.md) | Dated changes, checks, findings, and limitations | A task produces new evidence |
| [decisions.md](decisions.md) | Durable decisions and reasons | A consequential decision is made or superseded |
| [accounting.md](accounting.md) | Operating costs and renewal tracking | An actual cost or billing decision is known |
| [screenshot.md](screenshot.md) | Visual references and screenshot evidence format | UI evidence is captured |

## Update triggers and freshness

| What changed | Required tracking updates |
| --- | --- |
| Any completed/paused task | Audit/change record, compact memory, queue/task state, affected status/evidence; record an explicit no-status-change outcome when appropriate |
| New/removed feature or changed behavior | Requirements and feature/status rows, affected decision/backlog entries, relevant owning guide |
| Added/deleted/renamed source, test, data, asset, script, or document path | Run `npm run docs:refresh`; check `npm run check:tracking`; update manual ownership/entry points when affected |
| Model, identity, policy, enrollment, visibility, publication contract | Data/access map and affected consumer/test/evidence records; mark changed contracts' old acceptance as needing recheck |
| Shared UI, tokens, navigation, PWA, print | Design, representative role/consumer evidence, screenshot record |
| Service, environment contract, release, backup, or actual bill | Integration/deploy/release/recovery/cost record as applicable; never copy credentials/private invoices |

Run refresh/check commands from the repository root. `check:tracking` is read-only and is included in `npm run check`, which the CI workflow already invokes. The inventory includes directory/file names only; source content changes with unchanged paths still require the human-written task/status update. There is no background watcher or automatic progress scoring.

## Document authority

Follow the current task instructions and [root AGENTS.md](../../AGENTS.md). The [setup guides](../setup/local-development.md), [system architecture](../architecture/system-architecture.md), [project map](../architecture/project-map.md), and [product scope](../product/scope.md) retain their detailed responsibilities. Tracking files summarize and link to them; update the owning guide when its facts change.

If prose and source disagree, inspect only the relevant source and record the discrepancy. Code establishes observed behavior; changing intended product behavior requires a requirement. Historical audits, discussions, proposed solutions, and old memory are dated context. Do not restore obsolete paths or remove functioning features to match them.

## Keep the record useful

- Use ISO dates and stable task IDs such as `T-001`; record evidence with the revision or working-tree scope it covers.
- Distinguish `implemented`, `verified locally`, `verified on preview`, and `deployed`. One status does not imply the next.
- Keep memory to roughly one screen or at most 80 lines. Keep the live queue small; move superseded narrative into a dated file in `docs/discussions/development-history/` when needed, leaving a link.
- Keep secrets, student records, credentials, and private invoices out of tracked Markdown. Use ignored `docs/private/` for private records and `.artifacts/` for generated output. Local artifact paths are machine-local evidence and may be absent on another checkout.
