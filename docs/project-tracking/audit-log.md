# Change and verification log

Append dated task records here. Use the [change template](change-template.md); keep [memory](memory.md) as the latest compact handoff. A record distinguishes what changed, what was checked, and what remains unknown. It does not certify untouched features.

## T-001 - Project tracking folder - 2026-12-21

Status: verified locally; documentation task complete. No deployment required or performed.

Requested outcome: keep project context in one folder so a future assistant can find the relevant feature and avoid unnecessary edits elsewhere.

Starting state: a broad repository restructure and application edits were already present, including untracked current documentation and root `AGENTS.md`. Those changes are outside this task. The three existing documentation entry points and initial worktree status were copied to ignored `.artifacts/project-tracking/baseline/` before editing; no baseline contains environment values.

Owner role: coding assistant for this task; project owner supplies future priorities and operational authorization.

### Scope and acceptance

- Create `docs/project-tracking/` with rules, phases, product requirements, current memory, go-live gates, design, deployment, architecture, operating costs, and screenshot tracking.
- Add a feature/impact map, change brief, decision record, and this audit log to support focused edits and handoffs.
- Link the folder from root `AGENTS.md`, root `README.md`, and `docs/README.md`; keep existing guide responsibilities.
- Acceptance: all requested subjects have useful current content, evidence/unknowns are explicit, links resolve, future assistants are directed here, and this task makes no application-code edits.
- Excluded: application behavior, schema/data changes, migrations, service calls, new UI, deployment, notifications, commits, and unrelated restructure changes.

### Sources and inspection limits

Read the current root instructions, README/documentation index, system architecture, project map, product scope, setup/environment/command guides, maintenance/backups, local tooling, design reference index, and dated architecture review. Also inspected the admin activity page/API, sign-in/panel imports, authorization entry point, global styling definitions, manifests, hosting region configuration, structure checker, and relevant test filenames to ground the map. This was orientation for documentation, not a runtime/security audit.

The older [architecture review](../operations/architecture-review-2026-12-21.md) contains its own prior test/build results. They are not claimed as results of `T-001`.

### Validation

| Check | Result | Evidence / limitation |
| --- | --- | --- |
| Structure and documentation links | Passed | Root `npm run check:structure` on 2026-12-21: seven workspaces, 1,257 source files, 213 document links, 288 client entry points; no reported import/dependency/cycle/layer violations. Local log: `.artifacts/project-tracking/structure-check.log` |
| Content and task scope | Passed | Reviewed all 15 new Markdown files and compared root `AGENTS.md`, root `README.md`, and `docs/README.md` to the saved baseline: additive instructions/links only. The worktree status delta adds only the 15 tracking documents; pre-existing runtime/restructure edits remain outside this task. Review summary: `.artifacts/project-tracking/scope-review.txt` |
| Application lint/tests/build | Not run; not applicable | Documentation/instruction changes only; runtime has not changed in this task |
| Browser and new screenshots | Not run; not applicable | No visual behavior changes |
| Hosting / production / release gates | Not assessed | No live verification or deployment in scope |

### Handoff

`T-001` and P0 are complete; memory and phases record the handoff. Future tasks start with memory/rules, select the relevant feature path, record a brief, and update evidence at completion. No next feature priority or launch date was assigned. All go-live gates remain unchecked.

## T-002 - Whole-project tracking baseline - 2026-12-21

Status: verified locally; complete. Owner role: coding assistant. Request: update the tracking system so it covers the whole project.

### Scope and acceptance

- Index all existing feature families and role surfaces, shared code, data/access contracts, integrations, tests, operations, and supporting documentation.
- Add a current project status register, data/access map, integration register, verification ledger, and gaps/backlog. Expand the existing tracking files around the project rather than the documentation task alone.
- Add a deterministic repository file inventory, a safe refresh command, and a read-only freshness check in the root check pipeline. Inventory metadata must not load environment files, execute application code, connect to services, or enumerate private/generated directories.
- Expected files: `docs/project-tracking/`; root `AGENTS.md`, `README.md`, and `package.json`; `docs/README.md`, `docs/setup/commands.md`, `docs/architecture/system-architecture.md`, and `docs/reference/local-tooling.md`; new inventory implementation in `scripts/maintenance/project-inventory.mjs` and safety/regression tests in `scripts/tests/project-inventory.test.cjs`.
- Excluded: app/package runtime behavior, schemas, stored data, deployment settings, notifications, commits, and existing restructure work.
- Acceptance: every present feature family has a stable tracking ID and source/test starting points; all maintained source areas appear in the generated inventory; implementation, local verification, browser evidence, and live readiness remain distinct; refresh/check behavior is tested and documented.

### Starting state and impact

The T-001 tracking folder and broad pre-existing restructure were present. Baseline copies, revision, and worktree status are in ignored `.artifacts/project-tracking/T-002/baseline/`. Root command changes affect the local/CI verification pipeline only; the workflow already calls `npm run check`.

### Validation plan

Run inventory safety/regression tests, relevant tooling lint, `npm run docs:refresh`, `npm run check:tracking`, and `npm run check:structure`. Review the task delta against the saved baseline. No application imports/rendering or visual behavior change, so no application build/browser run is planned. Record test presence separately from tests actually rerun.

### Completion evidence

- Added six tracking documents: whole-project status, data/access, integrations, verification, gaps/backlog, and generated repository inventory. Expanded all 15 existing tracking documents; the folder now contains 21 Markdown files.
- Indexed 29 feature and six shared/operating responsibilities across all seven role surfaces, plus 11 integration responsibilities. Source/test starting points, protected data contracts, evidence limits, and unselected gaps are recorded without inventing product completion or priorities.
- Added `docs:refresh` and read-only `check:tracking`; root `check` includes freshness, so the existing CI command will check it when run. No workflow/deployment behavior or product runtime code changed. The new generator reads file metadata and writes only its inventory output; tests cover private/cache exclusions, route links, stable refresh, stale checks without writes, source preservation, and redirected-output refusal.
- Reviewed the seven entry/control/owning-guide changes against their saved T-002 baselines. Root package changes add two maintenance commands and the freshness stage only; dependencies, lockfile, app imports, and schemas were not edited by this task. The pre-existing restructure remains separate.

| Check | Result / evidence |
| --- | --- |
| Inventory generation and freshness | Passed; 1,405 maintained paths, including 132 page files and 317 API route files. Generated/cache/private/environment paths excluded. `npm run check:tracking` passes without writing. |
| Tooling tests | `npm run test:tooling`: 22 passed, none failed/skipped. Log: `.artifacts/project-tracking/T-002/tooling-tests.log`. |
| Focused tooling lint | `npm exec --no -- eslint scripts/maintenance/project-inventory.mjs scripts/tests/project-inventory.test.cjs`: passed. |
| Structure/links | `npm run check:structure`: passed, seven workspaces, 1,259 source files, 1,737 document links, 288 client entries; no reported import/dependency/cycle/layer violations. Log: `.artifacts/project-tracking/T-002/structure-check.log`. |
| Current pointers and register IDs | 302 current inline source/test pointers resolved; two intentionally retired path examples are recorded as G-04. All 35 feature/shared IDs match between status/map; 11 integration IDs registered. |
| Content and scope review | Passed; 21 tracking files plus seven allowed entry/control guides and two new tooling files. Baseline/status review: `.artifacts/project-tracking/T-002/scope-review.txt`. |
| Application/CAS/browser/build/live | Not rerun: product runtime/rendering is unchanged; historical runtime evidence remains explicitly separate. No service calls, production changes, notifications, commits, or deployment. |

The first generated-link check caught unencoded parentheses in Next.js route-group paths. The generator now encodes them, its regression case includes `(auth)`, and the final link check passes. A source-pointer review separately identified the two deliberately quoted retired paths in G-04; they are not current navigation pointers.

Handoff: T-002/P0 complete. Future tasks start from current memory and the affected project IDs, verify only relevant source/consumers, refresh paths when needed, and update affected records/evidence. Operational/business/browser gaps remain open; no additional feature or release work was selected.

## T-003 - Independent students, parts 1 to 5 - 2026-12-22 to 2026-12-23

- **Outcome:** a student up to Grade 10 can have a Praavyo account without a school, join open events, earn certificates, and later be connected to their school with a one-time code. Design and decisions: [independent student accounts](../product/independent-student-accounts.md). Plans: `docs/superpowers/plans/2026-12-2*-independent-students-*.md`.
- **Shared code touched:** student model and statuses, student sign-in and password recovery, event entry, results and certificates, notifications, "Add student" checks (moved to `lib/students/studentPlacement.js`, same rules). New collections: `StudentConnectCode`, `StudentConnection`.
- **Part 5:** a guardian approves a public profile by emailed link (`ProfileApproval`), Super Admin list with school counts, block and password link (`BLOCKED` status), alerts for new open events. Found and fixed on the way: independent students had no notification bell; `/students/[id]` was cached for 60 seconds, so a private profile could stay visible (now never cached, for all students); its share picture named students whose profile is private.
- **Excluded:** release, live checks and opening sign-up. See the launch checklist in the design. Sign-up stays switched off.
- **Checks on 2026-12-23:** 1,313 web tests, CAS tests, lint, structure and isolated build passed. Browser journeys against a temporary database: account 31, events 54, connecting 58, safety 60 checks, all passed. The guardian email was read from a local stand-in mail server.
- **Not verified:** real email, picture storage, device alerts, and anything on the deployed site. No production data was touched.
- **Known limits:** undoing a wrong merge is manual, from the `StudentConnection` record. An event joined by both records needs a Super Admin decision.

## T-004 - Correct result cards (results plan, phase 1) - 2026-12-23

Status: verified locally, committed and pushed by the owner in `88db36d`, waiting for the owner's check. Whether it is live was not checked here.
- **Requested by:** owner, 2026-12-23 ("fix them, with your plan"). F-25, F-26, F-27, and the subject register (F-03).
- **Outcome:** a student who did not attempt an exam gets NG, never a zero or a made-up mark, and only when the school or teacher says "Didn't attempt". In both exams the GPA prints "-" until every counted subject has a grade point. The Average Grade letter is gone. Every subject has credit hours or is marked "Not counted in GPA" before publishing. Families see only published CAS marks. Words: C is ग्राह्य; nothing says "Fail".
- **CAS:** new collection `CasNotAttempted` (one row per student, exam and subject, with who and when) and `POST /api/cas/not-attempted` plus the teacher route. The button is in the mark book and in the publishing check. The rule that filled missing marks with 0 to 4 is removed; a subject without any mark always stops publishing, and a partly marked one needs the school's confirmation.
- **Internal exam:** NG is typed, or tapped on a phone, in the written paper. The internal marks keep their own grade. The stored field is still `absent`.
- **Subjects:** `CasSubject.countsInGpa` (default true) in Manage Subjects; Curriculum shows the same state.
- **Privacy fix:** `buildStudentSubjectProgress` showed unpublished marks of every exam to a family that had an old whole-year card. It now reads only the exams whose card is out.
- **Protected:** published cards keep their stored marks and GPA; only the Average Grade letter is no longer drawn. No production data was changed.
- **Excluded:** publishing overview, reminders, one-student correction and alerts (phase 2); Grade 5 outcomes and local subject (phase 3). The internal exam and CAS stay two separate things.
- **Checks on 2026-12-23:** 165 CAS tests and 1,495 web tests passed, none skipped; workspace and web lint without errors (one older warning in `app/admin/dashboard/page.js`); structure and tracking checks passed. Before the change, stored results were recalculated read-only with no difference in marks or grades.
- **Seen on the owner's local server as Green Villege:** mark book, publishing check, Student Result, Published Results, Subjects, Curriculum, internal mark entry on a computer and a phone, internal card, and a parent's Home, Results and Progress. Test entries were removed again.
- **Not verified:** a teacher's own mark book (the test teacher's grade has no students), a real publish with an NG, print output on paper, and anything on the deployed site.
- **Before the next publish:** 16 subjects of Tejaswee Pathshala have no credit hours. The school adds them, or chooses "Not counted in GPA", in Subjects.
- **Next:** phase 2, after the owner's check.

## T-005 - Easier publishing (results plan, phase 2) - 2026-12-24

Status: verified locally, committed and pushed by the owner in `88db36d`, waiting for the owner's check. Whether it is live was not checked here.
- **Requested by:** owner, 2026-12-23 ("not only to one school ... go for phase 2"). F-25, F-26, F-27. Everything here applies to every school; Green Villege is only where it is tested.
- **Outcome:** one page per exam shows every grade and publishes all the ready ones; a check names the student, subject and teacher of each missing mark and can remind the teacher; a grade's cards go out together or not at all; the school corrects one student's card, with a reason, without taking the others down; each family is alerted once, for CAS and for the internal exam.
- **Kept:** CAS and the internal exam stay two separate things with a page each. Only the school publishes, unpublishes and corrects. A blank is never NG. No fail or pass. Printed marks of published cards never change except through a correction.
- **Publish results page:** `/school/cas/exams/publish` and `/school/internal-exam/exams/publish` (`?exam=`), opened from Manage Exams, Student Result and Results. Each grade shows one state (`packages/cas/lib/report/publishStatus.js`) and the one thing to do next. "Publish N ready grades" sends them out one grade after another; a grade that is refused does not stop the others. Read through `GET /api/cas/results/exam-publishing` and `GET /api/cas/internal-exams/publish`.
- **Check:** lists every missing mark by student and subject, with "Didn't attempt" and Undo beside it. The issue date and credit hours are asked for in the same box.
- **Remind teacher:** `POST /api/cas/results/remind` and `POST /api/cas/internal-exams/remind` (`apps/pravyo/lib/exams/marksReminder.js`). A teacher hears only about their own subjects, once a day per exam and grade, in the bell and on the device. CAS teachers come from the exam's own list, internal exam teachers from the Teachers page.
- **All or nothing:** marks, cards and alerts of a grade are saved in one transaction. A mark, an attendance or an activity saved at that moment is refused (`casMarksGate.js`, `holdExam`), so a card never misses it.
- **One-student correction:** `published-results/correct?report=` in both areas; `POST /api/cas/results/correct` and `POST /api/cas/internal-exams/correct`. School only, with a reason. The card stays published, prints "Corrected" with the date, keeps its printed full marks and credit hours, and every correction is kept in the new collection `ResultCorrection`. Attendance and activities are not part of it: those still need Unpublish.
- **Alerts:** one per family and student, now for the internal exam too. Publishing the same result again rings nobody; a changed result and a correction reach only that family. An alert never says a mark, a grade or the reason (`packages/cas/lib/report/resultAlerts.js`).
- **Issue date:** can change after publishing, on the cards that are out as well.
- **Families' Home:** the newest result shows the exam name and GPA for both exams.
- **Fixed on the way:** a student who only did not attempt a subject no longer reads "Extra support is needed" on the card; Student Result no longer says "No students" while it loads.
- **Excluded:** Grade 5 outcomes and local subject (phase 3), whole-year results, teacher and parent messages.
- **Checks on 2026-12-24:** 215 CAS tests and 1,609 web tests passed, none skipped; both lints without errors (the same older warning); structure and tracking checks passed.
- **Tried on the owner's local server, in Green Villege:** publishing, unpublishing and correcting in both exams on a computer and a phone, in English and Nepali; Remind teacher up to the teacher typing the marks; the parent's alert, Home and corrected card. All records were compared before and after and are the same. Teachers and families with a real device were left out, so no phone rang.
- **Not verified:** an alert arriving on a real device, a corrected card on paper, a school with two academic years on this page, and anything on the deployed site. Seen only in tests: one grade refused while others go out, and a first publish with an NG (on screen, an NG reached a published card through a correction).
- **Next:** phase 3, after the owner's check.

## T-006 - Phone layout of every screen - 2026-12-25

Status: verified locally, waiting for the owner's check. Not committed, not released.
- **Requested by:** owner, 2026-12-24, with four phone pictures: the start screen shows the logo on black, the options of a piece of writing are cut off behind the bottom bar, the shortcuts on Home repeat the bottom bar, and an event notice is squeezed into a narrow column. "There might be other problems as well ... give perfect layout as well, analyse, make plan, and work." F-01 to F-29, S-01. It applies to every school and every role.
- **Outcome:** every screen of every role was read at 360 px and put in order: one job per screen, nothing twice, nothing cut off, no raw codes. The rules are in [design](design.md#phone-rules) and are guarded by `apps/pravyo/tests/lib/phoneLayout.test.js`.
- **Kept:** colours and style, the fixed format of report cards, marksheets and certificates, calculations, permissions, and old links.
- **Start screen:** the app icons are solid white behind the mark (`apps/pravyo/public/app-icon-*.png`, `manifest.js`), because Android paints black behind a see-through one.
- **The four pictures:** options open as a sheet from the bottom (`packages/ui/optionsMenu.js`); tabs wrap and hide empty kinds (`packages/ui/listTabs.js`); Home shortcuts never repeat the bottom bar; a notice takes two lines until it is opened, and the same notice sent again on one day shows once, also in a parent's alerts.
- **Menus and settings:** School events, Programs, Praavyo events and Trainings are tabs of one menu item, and so are a student's Results and Progress; Settings is one row of tabs for every role; the top bar stays still while the tabs of one item change; the old addresses still open the right tab.
- **Rebuilt around one shared part each:** event cards and lists, writing and magazine cards and readers, notices, feedback inboxes, exam rows, mark entry (one line per student), Calculation on a phone, accounts and approvals, public pages, sign-in and sign-up pages.
- **Asks first:** sending a notice again, starting, opening or publishing a magazine, and publishing or closing a training, because each one alerts many people.
- **Faults fixed on the way:** a cancelled event with a later deadline said "Registration open"; a teacher who runs an event could tick students although the server refuses it; Super Admin's "Deactivate admin" never worked; editing a school as Super Admin emptied its municipality; deleting a published magazine left its notice behind; public addresses sent roll numbers, and public pages linked to private students; the schools directory counted "took part" certificates as awards; school sign-up asked for a type and an affiliation that were never saved.
- **Removed:** 16 components that the new parts replace, all recoverable from Git. No database record was changed.
- **Excluded:** Grade 5 CAS content (the owner adds it later) and the local subject; teacher replies to parents; a forced change of the starting password; a Home for Super Admin.
- **Checks on 2026-12-26:** 215 CAS tests and 2,206 web tests passed, none skipped; lint without errors; structure and tracking checks passed.
- **Seen in a browser at 360 px, on a local copy with the Green Villege test school:** public and sign-in pages, and the school, teacher, student and parent screens. Organiser and Super Admin screens were seen only with made-up data, because there is no test login.
- **Not verified:** the start screen and alerts on a real phone, organiser and Super Admin signed in with real records, and anything on the deployed site. An app that is already installed may keep the old start screen for about a day, or until it is installed again.
- **Next:** the owner's check.

## T-007 - Animated app opening and longer About me - 2026-12-26

Status: verified locally. Not committed, not released.
- **Requested by:** owner, 2026-12-26: students want to write more about themselves; the phone's start screen showed a cropped logo on black, "completely change this design ... something cool with animation". S-01 and the student profile; every school and role.
- **About me:** students may write 5,000 characters (was 800); the public profile shows 120 words, then Read more. Teachers stay at 800.
- **Start screen:** the phone's own still picture is now the full light logo on navy (`app-icon-*.png`, `apple-icon.png`, `manifest.js`). `apps/pravyo/components/pwa/LaunchScreen.js` then moves the logo for about two seconds and lifts away. Installed app only, once per start, never with reduced motion. This replaces the white icons of T-006.
- **Checks on 2026-12-26:** 2,230 web tests passed; lint and structure passed. In a browser at 360 px on the offline page: plays on an installed start, ends by itself, absent in a browser tab and after a reload.
- **Not verified:** a real phone and the deployed site. CAS tests were not run; no CAS code changed. An installed app may keep the old picture for a day or more, or until it is installed again.
- **Next:** the owner's check.

## T-008 - No still logo before the opening, better app icons - 2026-12-26

Status: verified locally. Not committed, not released.
- **Requested by:** owner, 2026-12-26, after T-007: the animation is fine, but no still logo before it, and better icons for the installed app on computers and phones. S-01, every school and role.
- **Start:** Chrome on Android now gets a plain navy still screen; the animation builds the logo from empty navy. Which device gets which icons: `apps/pravyo/lib/shared/appIcons.js`, chosen from the browser's name when it asks for the manifest. Only Chrome on Android gets the empty picture, because another browser could put it on the home screen.
- **Icons:** larger mark on a lit navy; computers get rounded corners and small sizes (48, 96).
- **Not verified:** a real phone or computer install, and the deployed site. An installed app keeps its old pictures until it updates itself or is installed again. Other Android browsers, and Chrome on some low-resolution phones, still show their icon first.
- **Next:** the owner's check.

## Findings and follow-ups

The current whole-project [gaps/backlog](risks-and-backlog.md) distinguishes missing evidence, confirmed documentation drift, and pre-existing work. No new runtime defect is asserted by the tracking tasks. Live settings, current browser journeys, hosted CI, recovery readiness, and costs remain unverified. Historical findings must be rechecked in affected source before becoming current defects.
