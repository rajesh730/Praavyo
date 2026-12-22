# @pravyo/cas

CAS and internal-exam services, feature components, and tests. Pages and HTTP route files belong to the one Next.js app at `apps/pravyo`.

| Area | Locations |
| --- | --- |
| CAS assessment and student records | `lib/assessment/`, `components/assessment/` |
| Curriculum and default library | `lib/curriculum/`, `components/curriculum/` |
| Exam setup and teacher assignment | `lib/exams/`, `components/exams/` |
| Internal exams | `lib/internal-exam/`, `components/internal-exam/` |
| Reports and printed cards | `lib/report/`, `components/report/`, `components/result/` |
| API boundary and validation | `lib/http/`, `lib/validation/` |
| Browser requests and totals | `lib/client/` |
| Shared context and indexes | `lib/shared/` |
| Assessment shell and navigation | `components/layout/`, `components/navigation/` |

Internal imports are relative and retain explicit `.js` extensions so Next.js and native Node tests resolve the same files. Keep the existing package module mode for NextAuth compatibility.

Run `npm run test:cas` from the repository root. Database integration tests use the shared `scripts/shared/local-mongo.mjs` harness to create temporary local replica sets when `CAS_TEST_MONGOD` is set. See the [command reference](../../docs/setup/commands.md).
