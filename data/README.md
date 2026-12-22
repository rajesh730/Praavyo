# Operational data inputs

| Location | Purpose |
| --- | --- |
| `curriculum/sources/` | Human-maintained book transcriptions, one grade/subject per text file. |
| `curriculum/compiled/` | Generated complete grade JSON from those transcriptions. |
| `curriculum/school-seeds/` | Earlier selected-theme JSON used by explicit school curriculum imports. These have a different purpose and are not interchangeable with complete book output. |
| `seed/` | The historical pilot ID manifest used for narrowly scoped cleanup. |

`npm run check:curriculum` checks generated book output without writing files. `npm run build:curriculum` regenerates it locally and does not connect to a database.

Loading JSON into a database is a separate, explicit operation. Original scanned books are local references under ignored `docs/reference/curriculum/`. Student spreadsheet imports and generated credentials belong in ignored `docs/private/`.

See [maintenance](../docs/operations/maintenance.md) and [commands](../docs/setup/commands.md).
