# Architecture review - 2026-12-21

This second pass inspected resolved module dependencies, client/server reachability, schema ownership, operational entry points, tooling isolation, runtime requirements, and automated enforcement. It did not treat folder naming as proof of architecture.

## Corrections

| Finding | Correction |
| --- | --- |
| A client inbox hook imported toast-rendering UI to obtain its context. | The context/hook contract now lives in `lib/client/notificationContext.js`; existing component exports preserve compatibility. |
| Event and writing schemas depended on application feature helpers for pure rules. | Event workflow/dates and writing categories now live in `@pravyo/core`. |
| Browser activity labels lived in the database namespace. | The shared activity vocabulary now lives in `@pravyo/core/platformActivityActions`. |
| Curriculum tools and one test bypassed package exports with relative paths. | Consumers now use exported `@pravyo/*` paths. |
| The verification build borrowed a CAS test implementation. | Disposable MongoDB infrastructure now belongs to `scripts/shared/local-mongo.mjs` and is reused by tests and verification. |
| Isolation masked only one environment file and inherited unrelated process settings. | The runner retains OS essentials, masks every app `.env*` source, rejects remote/credential-bearing database targets, and receives a freshly created loopback database. |
| The declared Node minimum was below dependencies' and native module-loading requirements. | Minimum Node 22.18; recommended LTS major 24 in `.node-version`. The current local runtime is Node 24.11.1 / npm 11.6.2. |
| The original checker enforced mostly paths and manifest dependencies. | It now checks file cycles, resolved layer direction, indirect browser/server dependencies, package interfaces, test/runtime separation, and native CLI resolution. Negative regression tests verify that invalid architecture is rejected. |
| The test runner ignored normal build output but could crawl the isolated build tree. | Jest excludes both `.next/` and `.next-isolated/` from discovery, module indexing, and watching. |
| Checks depended on manual execution. | A read-only GitHub Actions definition now runs locked installs, checks, integration tests, and isolated builds on Node 22.18 and Node 24 using an official MongoDB container. It does not deploy or receive application secrets. |

## Verification

| Check | Result |
| --- | --- |
| Structure and dependency graph | Passed: seven workspaces, 1,257 source files, 288 client entry points; no detected missing imports, undeclared dependencies, workspace/file cycles, or layer violations. |
| Curriculum consistency | Passed for all four compiled grades. |
| Application, workspace, and tooling lint | Passed. |
| Tooling regression tests | 18 passed, including negative architecture cases and environment isolation. |
| CAS tests and disposable database integration | 130 passed, including all four integration suites; none skipped. |
| Application tests | 151 suites / 1,193 tests passed. |
| Revised Jest discovery | Exactly 151 test files; no generated build output included. |
| Isolated production build | Passed compilation and prerendering, including 171 generated pages. |
| Source preservation | 1,041 original runtime modules compared after import/comment changes; the notification-context extraction was separately checked for identical declarations and unchanged provider/UI implementation. |
| Moved data and assets | All 154 checked files retain their original bytes; the shared MongoDB harness is also unchanged. |

The combined check passed **1,341 tests**. Logs are local ignored files under `.artifacts/architecture-review/`. The GitHub Actions file was parsed and reviewed locally; a hosted run requires the owner to commit/push it. The local run used Node 24.11.1, npm 11.6.2, and disposable MongoDB 6.0 replica sets. The CI runtime matrix and MongoDB 8 image have not yet run on hosted infrastructure.

Existing native module-mode and Mongoose deprecation warnings remain. The current package module mode is retained because changing it affects framework interoperability; suppressing those warnings is not evidence of a better folder architecture.

## Practical limits

This establishes a clearer, enforced module architecture. It does not certify that every feature is defect-free or that every large route/component has ideal internal cohesion. Existing large modules should be decomposed in small behavior-tested changes when their feature work requires it. Authenticated production journeys, live hosting configuration, and operational recovery were not audited by these structural checks.

The app root and URLs remain stable. Production data and existing Git history were not changed. Historical documents and private local rollback material remain preserved; the cumulative local move ledger is `.artifacts/restructure/moves.json`.

## References

- [Next.js project organization](https://nextjs.org/docs/app/getting-started/project-structure): application organization is a choice; `src` is optional.
- [npm workspaces](https://docs.npmjs.com/cli/using-npm/workspaces/): internal packages share a root installation.
- [Node package interfaces](https://nodejs.org/api/packages.html): exported subpaths define package entry points.
- [Official MongoDB image source](https://github.com/docker-library/mongo/blob/master/8.0/Dockerfile): the CI test container supplies the local MongoDB executable.
