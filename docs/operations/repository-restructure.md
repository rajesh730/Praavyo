# Repository restructure

Date: 2026-12-20. Scope: organization, documentation, local configuration loading, package boundaries, and verification tooling.

The [second architecture review](architecture-review-2026-12-21.md) records subsequent dependency-boundary corrections and expanded verification. The results below describe the first restructure pass.

## Changes

- Preserved `apps/pravyo` as the single application root and kept route URLs and database schemas stable.
- Grouped application helpers and loose components by feature; grouped CAS service and component files by assessment, curriculum, exams, reports, and shared plumbing.
- Collected technical guides, discussions, business files, design references, and archived integration material under `docs/` with descriptive names.
- Moved student spreadsheets and private demo reports into ignored `docs/private/`. Historical Git commits were not rewritten.
- Retained current application environment values and made every operational loader resolve that same application directory. The previous root settings are an ignored rollback record, not an active environment source.
- Established the root workspace lockfile as authoritative. The obsolete standalone lockfile is retained only as a local ignored record.
- Moved shared server I/O out of `core` into `platform`, removed the `core`/`db` package cycle, and declared direct runtime/peer dependencies.
- Consolidated duplicate logo artwork into the exported UI asset.
- Added package/tooling lint, a structure check, environment-loader tests, and an isolated production-build runner.
- Kept model compatibility exports and app-specific connection initialization intact.

## Organization verification

`npm run check:structure` checks source syntax, local imports, workspace exports, dependency declarations, workspace cycles, active documentation links, lockfile placement, private spreadsheet placement, duplicate environment keys, and root script targets. It does not contact external services.

The original application routes are preserved. The local move ledger records 433 moves and original file digests; it includes private local material and is intentionally not committed.

## Baseline

Before source moves: 150 application Jest suites / 1,190 tests passed; the CAS domain suite passed 95 tests; application lint passed. Database integration suites were not enabled for that baseline.

## Final verification - 2026-12-21

| Check | Result |
| --- | --- |
| Workspace/source structure | Passed: seven workspaces, no unresolved imports, undeclared dependencies, or package cycles. |
| Curriculum consistency | Passed: compiled grade JSON matches all 18 transcription inputs. |
| Application, package, and tooling lint | Passed. |
| Environment-loader tests | 3 passed. |
| CAS tests, including local database integration | 130 passed; no skipped tests. |
| Application Jest tests | 150 suites / 1,190 tests passed. |
| Isolated production build | Passed, including prerendering; output is in `apps/pravyo/.next-isolated/`. |
| Runtime source comparison | 1,041 original modules retained their logic after imports, comments, and the unused report parameter alias were accounted for. |
| Moved data/assets | All 154 checked files retained their original bytes. |

The combined check covers 1,323 tests. Verification logs are local ignored files under `.artifacts/verification/`. Existing Node module-mode and Mongoose deprecation warnings remain; the package module mode was preserved for framework compatibility.

Enabling the optional database tests exposed five older fixture failures, reproduced against the original package sources. The fixtures now use the current theme-level remarks/revision contract and explicitly mark customized school grades. A transfer-notification unit test also now mocks its guardian/push delivery boundary instead of attempting a database connection when a URI is present. These corrections preserve stale-write rejection, published snapshots, no-write-on-refusal, and grade scope assertions.

The original text-file line-ending conventions were preserved where possible to keep the import changes reviewable. Authenticated browser journeys and actual hosting dashboard settings were not independently verified.

Automatic approval review blocked removal of the temporary original-source comparison checkout with the reason "blocked by policy". That copy remains under ignored `.artifacts/restructure/baseline/`; it is not an active workspace or deployment.

## Deployment

The application root remains `apps/pravyo`, and the checked-in Vercel region remains `bom1`. Hosting settings were not changed or independently audited. No production database maintenance, deployment, or real notification send was part of this work.
