# Commands

Run these from the repository root. Use `npm ci` for installation; the root `package-lock.json` is authoritative.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the one Next.js app. |
| `npm run build` | Build the app using its configured environment; prerendering can read the configured database. |
| `npm start` | Serve an existing production build. |
| `npm run check:structure` | Check module paths, package/file cycles, layer and browser/server boundaries, native CLI resolution, dependencies, document links, lockfiles, and environment-file hygiene. |
| `npm run docs:refresh` | Regenerate `docs/project-tracking/repository-inventory.md` from maintained directory/file names. Reads no application source contents or environment values; no database/service access. |
| `npm run check:tracking` | Read-only check that the generated project inventory matches current maintained paths. Run refresh and update affected ownership/status after additions, removals, or renames. |
| `npm run lint` | Lint the application, internal packages, and root scripts. |
| `npm test` | Run tooling tests, CAS tests, and application Jest tests. |
| `npm run test:tooling` | Test environment loading, verification isolation, architecture rule enforcement, and project-inventory safety/freshness behavior. |
| `npm run test:cas` | Run assessment tests. |
| `npm run test:web` | Run application tests. |
| `npm run test:pravyo` | Compatibility alias for `test:web`. |
| `npm run check` | Structure, project-inventory freshness, curriculum consistency, lint, and all test suites; excludes build and database maintenance operations. |
| `npm run check:curriculum` | Compare compiled curriculum against transcriptions without writing files. |
| `npm run build:curriculum` | Regenerate local curriculum JSON; does not connect to a database. |
| `npm run build:isolated` | Build with a disposable local MongoDB replica set and integrations disabled. Requires `mongod` on PATH or `CAS_TEST_MONGOD`. |

To include CAS integration tests in PowerShell:

```powershell
$env:CAS_TEST_MONGOD = 'C:/Program Files/MongoDB/Server/6.0/bin/mongod.exe'
npm run test:cas
```

## Operational commands

These use the app environment. They are intentionally excluded from `check` and are not routine verification. Review their scope and flags before running them.

| Command | Purpose |
| --- | --- |
| `npm run db:inspect` | Read structural database metadata. |
| `npm run db:ensure-indexes` | Create configured indexes. |
| `npm run seed:curriculum -- <file> --school <id> --dry-run` | Preview a curriculum import. |
| `npm run provision:curriculum -- --dry-run` | Preview default-curriculum provisioning; inspect the script's flags before applying. |
| `npm run migrate:cas-global-exams -- --dry-run` | Preview the historical exam migration. |
| `npm run cleanup:grade3 -- --dry-run` | Preview deletion of the recorded pilot rows. |
| `npm run mail:test -- address@example.com` | Send a real diagnostic email using the configured transport. |
| `npm run media:audit` | Inspect media references; review available options before use. |

Other backfill and removal aliases remain in the root manifest. School-specific imports live in `scripts/imports/`; their inputs and generated credentials belong in ignored private storage. Load-test commands remain in the app workspace and need a deliberately selected target and load.
