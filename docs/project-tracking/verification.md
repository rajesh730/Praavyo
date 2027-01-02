# Verification and coverage ledger

Updated 2026-12-25 during `T-006`. This records actual evidence and where to find checks. Test files being present does not mean they ran, and an aggregate pass does not establish every user journey. Use [project status](project-status.md) and [feature map](feature-map.md) to select the affected area.

## Evidence register

| Evidence ID | Scope / source | Recorded result | Limits |
| --- | --- | --- | --- |
| E-ARCH-20261221 | Prior [architecture review](../operations/architecture-review-2026-12-21.md), its then-current working tree | Recorded: structure/curriculum/lint pass; 18 tooling, 130 CAS, 1,193 app tests; isolated build pass | Historical record, not rerun by T-002; no broad authenticated browser/live-service verification; hosted matrix not evidenced |
| E-T001-DOCS | [T-001](audit-log.md#t-001---project-tracking-folder---2026-12-21) | Structure/link and content/scope review passed | Documentation-only task; no new feature acceptance claims |
| E-T002-TOOLS | `npm run test:tooling`, 2026-12-21, T-002 working tree | 22 passed, zero failed/skipped; four inventory tests cover exclusions, dynamic/route-group links, read-only drift detection, stable refresh, source preservation, and redirected-output refusal | Tooling only; no application/CAS suites rerun; local log `.artifacts/project-tracking/T-002/tooling-tests.log` |
| E-T002-LINT | `npm exec --no -- eslint scripts/maintenance/project-inventory.mjs scripts/tests/project-inventory.test.cjs` | Passed on 2026-12-21 | Focused tooling lint, not unchanged application code |
| E-T002-INDEX | Refresh, read-only freshness, structure/links, current-pointer/ID review, task scope | Passed: 1,405 maintained paths; seven workspaces/1,259 source files/1,737 document links; 35 feature/shared and 11 integration IDs match their registers | Structural/record coverage, not functional completeness. First link check exposed unencoded route-group parentheses; generator encoding and regression case were corrected before the pass. Logs/review under `.artifacts/project-tracking/T-002/` |
| E-T004-RESULTS | T-004 phase 1, 2026-12-23, uncommitted worktree; F-25, F-26, F-27. `npm run test:cas` with local MongoDB, web tests in three parts, both lints | 165 CAS and 1,495 web tests passed, none skipped; lint without errors; structure and tracking checks passed. School and parent screens viewed on the owner's local server with the Green Villege test school | No real publish with an NG, no paper print, no teacher mark book with students, nothing on the deployed site |
| E-T005-PUBLISHING | T-005 (results plan, phase 2), 2026-12-24, uncommitted worktree; F-25, F-26, F-27. `npm run test:cas` with local MongoDB, web tests in three parts, both lints | 215 CAS and 1,609 web tests passed, none skipped; lint without errors; structure and tracking checks passed. Publish, unpublish, remind, correct and the parent's side tried on the owner's local server with the Green Villege test school, then put back | No alert on a real device, no paper print, no school with two academic years, nothing on the deployed site |
| E-T006-PHONE | T-006, 2026-12-26, uncommitted worktree on `88db36d`; F-01 to F-29, S-01. `npm run test:cas` with local MongoDB, web tests in three parts, lint in three parts | 215 CAS and 2,206 web tests passed, none skipped; lint without errors; structure and tracking checks passed. Public, sign-in, school, teacher, student and parent screens viewed at 360 px on a local copy with the Green Villege test school | Organiser and Super Admin only with made-up data; no real phone, no print, nothing on the deployed site |
| E-HOSTED-CI | Hosted CI for a named candidate/runtime | Unverified in this register | Workflow definition alone is not a hosted result |
| E-BROWSER | Current role/journey/mobile/print evidence | Unverified across the whole project | Supplied screenshots are references; task-specific captures must name revision/environment |
| E-LIVE | Live hosting, service health, backups/restore, operating costs | Unverified | Requires appropriate service evidence; [gaps register](risks-and-backlog.md) |

## Check selection

| Changed subject | Required relevant checks / evidence |
| --- | --- |
| Tracking/current documentation | `npm run check:structure`, `npm run check:tracking`, content review; refresh inventory if file paths changed |
| Inventory implementation / root verification command | Tooling tests and focused tooling lint, refresh/check behavior, structure and exact task-diff review |
| App helper/API | Matching tests under `apps/pravyo/tests/lib/` or `tests/api/`; relevant lint and authorization/refusal cases |
| CAS/internal exams | Focused domain/integration tests in `packages/cas/tests/`; run affected database suites with disposable MongoDB and record skips |
| Shared schema/auth/core/server service | Direct tests plus representative affected consumers, school/child/assignment denial cases, history/snapshot checks as applicable |
| Imports, app rendering, exports/layouts | Relevant tests/lint plus `npm run build:isolated` |
| Visual behavior | Current browser evidence for affected roles/states/viewports, including shared consumers and print where relevant; [screenshot record](screenshot.md) |
| Release candidate | Root `npm run check`, isolated build, candidate-specific hosted/browser/service/recovery evidence in [go-live](go-live-checklist.md) |

Run commands at the root. `npm run check` includes structure, inventory freshness, curriculum consistency, lint, and all test groups. It does not perform deployment or routine database maintenance. See [commands](../setup/commands.md) for integration/build prerequisites; never substitute a school database for missing local MongoDB.

## Coverage navigation and invalidation

The [feature map](feature-map.md) names useful existing test entry points; the generated [inventory](repository-inventory.md) lists all test/support files and load scripts. No numeric line/branch coverage or verified completeness score was produced here. Load tests need a deliberately selected target and load; they are not automatically run as project indexing.

At handoff, add the task ID, revision/worktree scope, affected feature/shared/integration IDs, command/scenario, result, date, environment, artifact location, skips/warnings, and limitations. If a later change affects a tested contract, mark the affected claim as needing recheck; preserve the old evidence as history. Do not reset unrelated feature evidence merely because a different area changed.


T-020 (2026-12-29): 53 focused writing/public/API tests, focused app lint, structure, tracking, and isolated build passed. Authenticated browser, cache behavior and deployed acceptance are unverified; existing private records were not changed. See [audit log](audit-log.md#t-020---independent-student-writing---2026-12-29).


T-021 (2026-12-29): focused student reading, writing-card and phone-layout tests, app lint, structure and tracking checked locally. The isolated build passed. Student desktop/mobile and sidebar toggle browser acceptance remain unverified.


T-022 (2026-12-29): reproduced recovery-code projection collision with synthetic data on disposable MongoDB and confirmed corrected projection saves. 20 focused recovery tests, app lint, structure and tracking checks passed. No real email, production data, live endpoint, browser or deployment was tested. [Audit](audit-log.md#t-022---recovery-email-confirmation---2026-12-29).


T-023 (2026-12-29): 25 focused writing-card/reader tests, targeted lint, structure, tracking and isolated build passed. Authenticated desktop/mobile browser acceptance and deployment remain unverified. See [audit entry](audit-log.md#t-023---student-wall-writing-previews---2026-12-29).

- T-024: prior independent-signup acceptance predates bachelor-year support and needs browser/preview recheck. Focused automated results are recorded in the audit log.

- T-025: prior Khoj visual acceptance predates the compact list and needs desktop, phone and preview recheck; focused tests are recorded in the audit log.


T-026 daily attendance: six focused mocked service tests passed (access, roster, input validation, concurrency and correction), focused app ESLint and structure/tracking checks passed. Isolated production build passed with disposable local MongoDB. Browser and deployed acceptance are unverified.

- T-027: school list IEMIS tests: 18 passed across route and admin account suites; targeted lint, structure and tracking passed. Isolated production build passed. Authenticated browser and deployment remain unverified.

- T-028: focused support access, scope, concurrency, presentation and existing admin regression tests; browser and deployed verification remain pending. See audit log for exact checks and build result.

- T-029: 2,541 web tests, ESLint, structure, tracking and isolated build passed; attendance and school support used in a real browser on a throwaway database (`scripts/verification/preview-isolated.mjs`).

- T-030: 2,556 web tests, ESLint, isolated build and a full browser journey on a throwaway database.
- T-031: all web tests, ESLint, structure, tracking and the isolated build passed; the full research journey passed in the isolated preview. After that build only tab and spacing styles changed (tests and lint repeated).
- T-032: 2,584 web, 147 CAS and 22 tooling tests, ESLint, structure, tracking and the isolated build passed. The full journey ran in the isolated preview: add, direction, best work, ask, write, show, make public, and the refusals (another school's teacher, a second request, showing before it is written, another student). Screens seen at 360, 390 and 1366 px. After that build only the title of the points line changed (tests and lint repeated).
- T-033: 2,592 web tests, ESLint, structure, tracking and the isolated build passed (built in a copy outside the project, because the owner's own server was running). Student screens seen at 360, 390, 1024 and 1366 px, and the school's and teacher's frame at 1366 px. A student without a school and one who left were checked by tests only.
- T-035: 2,638 web tests, ESLint, structure, tracking and the isolated build passed. In an isolated preview with invented people, real requests went through the whole way: like, ready sentence, own words waiting and allowed, phone number refused, report and removal, another school refused; profile opened on Praavyo, parent asked and said yes, signed-out visitor; absence note through student, parent and class teacher to Leave in the register; mistake reported and answered. Screens seen at 360, 390 and 1366 px. Not tried: real phone alerts, a student without a school in the browser.
- T-036: all web tests, ESLint, structure, tracking and the isolated build passed. In the isolated preview a new student and one with a prize opened, changed, saved and downloaded the CV. Screens seen at 360 and 1366 px.
- T-037: all web, CAS and tooling tests, ESLint, structure, tracking and the isolated build passed. Five designs seen with a new, a normal and a very full student at 1366 and 360 px; PDFs made and their words read back.
- T-038: all web tests, ESLint, structure, tracking and the isolated build passed. In the preview: note, parent's yes, the school's yes, and a day saved as Absent became Leave; another school's note was not shown.
- T-039: all web tests, ESLint, structure, tracking and the isolated build passed. Marked, saved and changed a class at 360 and 1366 px in the preview.
- T-040: all web tests, ESLint, structure, tracking and the isolated build passed. Filled in yesterday and opened a day 9 days back in the preview.
- T-041: all web tests, ESLint, structure, tracking and the isolated build passed. Seen at 360 and 1366 px in the preview.
- T-042: rules and screens in `tests/lib/studentChat.test.js`; all web tests, ESLint, structure, tracking and the isolated build; the whole journey with invented students in the preview at 360 and 1366 px.
- T-043: rules and screens in `tests/lib/studentFollow.test.js`; all web tests, ESLint, structure, tracking and the isolated build; the whole journey with invented students in the preview.
- T-044: the list in `tests/lib/studentFollow.test.js`; all web tests, ESLint, structure, tracking, the isolated build and the preview.
- T-045: the send list and the shared card in `tests/lib/studentChat.test.js`; all web tests, ESLint, structure, tracking, the isolated build and the preview.
- T-046: the search results in `tests/lib/studentFollow.test.js`; all web tests, ESLint, structure, tracking, the isolated build and the preview.
- T-047: the top of the list in `tests/lib/studentChat.test.js`; all web tests, ESLint, structure, tracking, the isolated build and the preview.
- T-048: the like line in `tests/lib/writingSocial.test.js`; all web tests, ESLint, structure, tracking, the isolated build and the preview.
- T-049: IDs and search words in `tests/lib/profileId.test.js`; all web tests, ESLint, structure, tracking, the isolated build and the preview.
- T-050: `tests/lib/openProfiles.test.js`, `tests/api/student-search.route.test.js`; all web, CAS and tooling tests, ESLint, structure and the isolated build. In the preview with invented people: sign-up, a student made by a school, search by whole and part ID, a closed profile, the parent's phone before and after the choice, and the script for older profiles with its undo. Seen at 360 px.
- T-051: `tests/lib/follows.test.js`, `tests/lib/studentFollow.test.js`; all web tests, ESLint, structure and the isolated build. In the preview with five invented students: follow, one collected alert, follow back, not now, messages on one level and refused on another, the Wall before and after, block, report, a school student refused. Seen at 360 and 1366 px. Phone alerts themselves were not tried.
- T-059: `tests/lib/absentAlerts.test.js`, `tests/lib/schoolAttendance.test.js`, `tests/lib/dailyAttendance.test.js`; all web, CAS and tooling tests, ESLint, structure and the isolated build. In the preview with invented people: absent, saved again, corrected, absent again, a parent who had sent a note, a reminder sent once, other roles and another school refused. Seen at 360 and 1280 px and as a printed page. Phone alerts themselves were not tried.
- T-060: `tests/lib/screenLooks.test.js`, `tests/lib/freeTraining.test.js`, `tests/lib/studentProfileScreens.test.js`; all web, CAS and tooling tests, ESLint, structure and the isolated build. In the preview with invented people and the clock three days ahead: attendance saved and changed, a day before the class, a later day and a student without a seat refused, a student refused. Screens seen at 360 px for Grade 8 and a student without a school, at 1280 px for Grade 11. Not tried with a real student.
- T-061: `tests/lib/studentChat.test.js`; all web tests, ESLint and the isolated build. In the preview with invented students: a classmate (chat opens), another grade, two without a school before and after following each other, and the public page, at 360 px.
- T-062: `tests/lib/studentFollow.test.js`; all web tests, ESLint and the isolated build. In the preview with invented students at 360 px: a friend, a follower, a connected student of a far grade and nobody found; after Follow back the follower can be written to.
