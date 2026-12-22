# Maintenance and repository changes

## Script ownership

| Folder | Purpose |
| --- | --- |
| `scripts/database/` | Migrations, backfills, index work, pilot cleanup, and demo assessment loading. |
| `scripts/curriculum/` | Transcription compilation, library creation, imports, and provisioning. |
| `scripts/imports/` | School-specific people imports and teaching assignments. |
| `scripts/diagnostics/` | Database/media inspection and focused mail/academic-year diagnostics. Inspect a tool before executing; a diagnostic can still contact services. |
| `scripts/shared/` | Shared tooling infrastructure: environment loading and disposable local MongoDB. |
| `scripts/maintenance/` | Repository structure validation, which does not load local credentials or contact services. |
| `scripts/tests/` | Tooling regression tests. |
| `scripts/verification/` | Isolated build verification. |

Root npm aliases are the supported entry points. Operational scripts share the app's environment. Input paths explicitly supplied on the command line are relative to the shell's cwd; run documented commands from the repository root.

The curriculum compiler reads `data/curriculum/sources/*.txt` and creates grade JSON in `data/curriculum/compiled/`. Earlier school-specific curriculum JSON is in `data/curriculum/school-seeds/`; the pilot cleanup manifest remains in `data/seed/`. Original scanned books are references under ignored `docs/reference/curriculum/`, not automatically loaded seed data.

## Refactoring precautions

When moving a source file, update its imports, importers, test mocks, and package exports. For application-root or source-root moves, also check `jsconfig.json`, Jest mappings, `proxy.js`, Next.js configuration, and hosting root settings. Tailwind's explicit `@source` for `packages/cas` must continue resolving from `app/globals.css`.

Shared model exports are deliberate. Cold server functions require registration imports for populated models. The app database wrapper adds initialization beyond `packages/db`'s connection; it is not interchangeable with a simple re-export.

Operational writes are excluded from `npm run check`. Review tenant scope, flags, preview output, and recovery requirements before running migrations or imports against real data. See [backups](backups.md).

## Reverting an organizational change

Review the Git diff and restore the specific changed paths needed for the rollback. Preserve unrelated work and private local files. The restructure's local move ledger is in `.artifacts/restructure/moves.json`; previous root environment settings and the obsolete standalone lockfile are retained under ignored `docs/private/restructure-backup/`.

Moving a private file out of the tracked working tree does not erase earlier Git commits. This cleanup does not rewrite history or rotate deployed credentials.
