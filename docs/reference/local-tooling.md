# Local tooling and generated folders

| Location | Owner and purpose |
| --- | --- |
| `node_modules/` | npm-managed dependencies and workspace links; more than one physical folder can be normal after dependency hoisting. |
| `apps/pravyo/.next/` | Next.js build and development output. |
| `apps/pravyo/.next-isolated/` | Verification build output from a disposable database, separate from normal development/production output. |
| `.artifacts/` | Disposable screenshots, document crops, verification logs, and the local restructure move ledger. |
| `.playwright-cli/` | Browser automation's generated traces and console logs. |
| `.jetro/` | Jetro-managed cache, imported sources, and local connector state. Tool-owned source copies are not a second application. |
| `.agents/`, `.cursor/`, `.mcp.json` | Local agent/editor configuration, ignored by Git. |
| `apps/pravyo/.tools/` | Local preview tooling and the downloaded k6 executable; not another deployable product. |

The maintained repository instructions are in root `AGENTS.md`. Jetro may overwrite `AGENT.md`, `CLAUDE.md`, and related extension files; those files are not the authoritative project documentation. Keep framework-generated guidance blocks intact when the framework maintains them.

The versioned [project tracker](../project-tracking/README.md) covers the whole project's feature/shared/service registers and current evidence. `npm run docs:refresh` generates its versioned `repository-inventory.md`; `npm run check:tracking` verifies freshness without writing and is included in root checks/CI. This is a structural index, not a background watcher or automatic memory/progress service. Private/generated/tool-managed files are excluded; behavior/status updates remain part of the task handoff.

These tools expect conventional locations. Use your editor's file-exclusion preferences to reduce visual noise; moving a tool cache into the application source tree does not improve architecture.

Private import files, reports, and rollback copies are stored under ignored `docs/private/`. A fresh clone does not contain them. Existing Git history is unchanged by this cleanup.
