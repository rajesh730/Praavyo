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

## T-009 - Certificates print and download like the screen - 2026-12-26

Status: verified locally. Not committed, not released.
- **Requested by:** owner, 2026-12-26: certificates are perfect on the screen but wrong when printed or downloaded. Every school, event, program and training certificate.
- **Found:** the 8mm page margin of report cards pushed the A4 certificate onto a second page and cut it; paper colour and ribbon were lost; a phone printed it at screen size in a corner. The PDF had white notches at the corners, slightly smaller text and modest sharpness.
- **Changed:** print rules in `cas.css`, a full-page margin rule in `CertificateViewport.js`, and `pdfDownload.js` (exact text sizes, 3x sharpness for certificates). Report card downloads use the same tool and also keep exact text sizes now. The screen is unchanged.
- **Checked in a browser on Green Villege certificates:** event and training, from computer and phone width, with background printing off and on: one page each, same as the screen; three together give three pages.
- **Not verified:** paper from a real printer, iPhone, a program certificate and the real bulk page (both need a sign-in), and a real report card (a sample sheet was used).
- **Next:** the owner's check.

## Findings and follow-ups

The current whole-project [gaps/backlog](risks-and-backlog.md) distinguishes missing evidence, confirmed documentation drift, and pre-existing work. No new runtime defect is asserted by the tracking tasks. Live settings, current browser journeys, hosted CI, recovery readiness, and costs remain unverified. Historical findings must be rechecked in affected source before becoming current defects.

## T-010 - Every document on a complete A4 page - 2026-12-26

Status: verified locally. Not committed, not released.
- **Requested by:** owner, 2026-12-26: complete A4 size for everything, printed and downloaded. Every school.
- **Changed:** report cards (CAS and Internal Exam) have one frame, 10mm from the paper edge, on screen, on paper and in the PDF; a phone makes the same PDF as a computer. Parent and teacher cards fill the page (1.5 times screen size). Portfolio and CV downloads are split into A4 pages (`packages/cas/lib/client/a4Pages.js`, `PortfolioSheet.js`) instead of one shrunken picture. The assisted parent view prints alone over as many pages as it needs. A child's summary uses the full width. When a card is printed, only the card is on the paper (`@page a4-full` in `cas.css`); outcome details, when opened, follow on their own pages.
- **Checked in a browser** on a temporary page, since removed, with stored Green Villege CAS and Internal Exam cards and sample data for the rest: print and download, computer and phone width where both exist; page counts and sizes are right. One event certificate was rechecked.
- **Not verified:** the real signed-in screens, paper from a real printer, iPhone. The notice follow-up list keeps the ordinary A4 page with an 8mm margin and was not opened.
- **Next:** the owner's check.

## T-011 - One organised page for an independent student - 2026-12-26

Status: verified locally. Not committed, not released.
- **Requested by:** owner, 2026-12-26: after a tap on an independent student, show their information in an organised way: writing, photos, profile photo, activities.
- **Found:** the page existed, but its tabs were hidden while empty, so a new student showed only a few facts. A profile photo waiting for approval was not on it.
- **Changed:** Super Admin > Independent Students > a student is one page with fixed parts: details with talents and About me, Photos, Writing, Events, Certificates, Portfolio, Recent activity. An empty part says so. Private writing and the portfolio of a private profile, with their pictures, are still never sent.
- **Checked:** the real query (read-only) and sample data, at computer and phone width; route and screen tests.
- **Second request, same day:** no Writing and Photos tabs above the list; two tabs only, Students and Schools to approach. Writing and photos appear on the student's page, where a waiting photo is approved or returned. 
- **Third request, same day:** Praavyo no longer approves photos. A photo from a student without a school (independent, or left their school) is on the profile at once; a school still approves its own students' photos. The button, labels, red dot and Home reminder are gone. A photo sent before this keeps Approve and Return on the student's page; no live data was changed.
- **Not verified:** a signed-in Super Admin session, so private photos were not seen loading.
- **Next:** the owner's check.

## T-012 - Daily Update for Super Admin - 2026-12-26

Status: verified locally. Not committed, not released.
- **Requested by:** owner, 2026-12-26, after approving a plan: visitors, signed in and not signed in, registrations and sign-ins each day, who is online; numbers only, no names; Super Admin left out.
- **Changed:** Super Admin > Daily Update (`/admin/daily`, `lib/admin/dailyUpdate.js`): online now, each day compared with the day before, bars for 7 or 30 days, schools quiet for 7 days, unusually many failed sign-ins. Nepal days.
- **Visits are new:** an open screen signals `POST /api/visit` at once and every 4 minutes while in sight; online means seen in the last 5 minutes. `SiteVisit` holds one row per device, account and school a day, deleted after 100 days. The device number is random and changes daily; no name or IP address. Not counted: Super Admin and the browsers they use while signed out, robots, and development servers. Before counting began a number shows as a dash, never 0.
- **Privacy page:** visit counting added; the photo paragraph corrected (nobody approves photos of students without a school).
- **Checked:** registration and sign-in counts against the live database (read-only), visit counts by running the real queries on sample rows, the screen at computer and phone width, route and screen tests.
- **Not verified:** a real signal saved from a deployed site, and the signed-in Super Admin screen. Development servers do not count, so visits start only after release.
- **Later, if the owner asks:** an evening notification with the numbers.

## T-013 - Clean activity and sign-in lists - 2026-12-26

Status: verified locally. Not committed, not released.
- **Requested by:** owner, 2026-12-26: Activity & Sign-ins should look clean, organised and specific.
- **Changed:** search and the main filters on one line, the others behind Filters (`folded` in `ListSearch.js`). Days show their date. A row has a picture of its area or account type (red when something was deleted, rejected, cancelled, blocked, unpublished or deactivated, or a sign-in failed), then what, who and when in columns. Logins and status codes moved from the sentence to the opened row. Sign-ins has one line per account and day, with up to 20 attempts inside (`lib/admin/signInLog.js`). The line of today's numbers was removed: Daily Update has them.
- **Checked:** the grouping against the live database (read-only), the lists with sample rows at computer and phone width, screen tests. Stored records are unchanged.
- **Not verified:** the signed-in Super Admin screen.

## T-014 - Updates by day, week, month and year - 2026-12-26

Status: verified locally. Not committed, not released. Replaces parts of T-012 and T-013, which were never released.
- **Requested by:** owner, 2026-12-26: numbers and charts, a person never repeated but counted up, and daily, weekly, monthly and yearly updates.
- **Changed:** Daily Update is now Updates (`/admin/updates`, `lib/admin/platformUpdate.js`) with four tabs: 30 days, 12 weeks, 12 months, 5 years, each compared with the one before. Activity and Sign-ins have a chart for the same periods and numbers by area or account type; a tap on a bar shows that period, so the From and To filters are gone. Last seen shows how long ago accounts were used. `lib/shared/periods.js` makes the periods: months and years follow the reader's calendar (Poush under BS), weeks begin on Sunday, days are Nepal days.
- **Counted once:** a person is one line and one in the number for the whole period; the same action by the same person is one line with a count. Super Admin is left out of the numbers of Sign-ins and Last seen, but keeps a line in the lists.
- **Visits:** to count a device once in a week or a year its random number now stays for one year (before: one day), and visits are kept 800 days, to compare two years. The privacy page says so.
- **Checked:** both screens against the live database (read-only): the same people and sign-ins in all four periods; computer and phone width; screen, period and route tests.
- **Not verified:** the signed-in Super Admin screens, and visits, which start only after release.

## T-015 - Nepali by default for parents - 2026-12-26

Status: verified locally. Not committed, not released.
- **Requested by:** owner, 2026-12-26: English by default for everyone, Nepali by default for parents, for now.
- **Found:** only the parent area has a language choice; the other screens are already English. Every parent account had `en` stored as a default nobody picked, and the sign-in page saved its own default at every sign-in.
- **Changed:** `preferences.languageChosen` marks a language the parent tapped (sign-in page or Settings). Without it `parentLanguage()` gives Nepali, so existing parents change too; no live data was edited. Signing in without tapping a language keeps the earlier pick.
- **Second request, same day:** the calendar and the language are separate. A BS date is written in the language of the screen: "Poush 11, 2083" in English, "पुस ११, २०८३" for a parent reading Nepali and in CAS set to Nepali. This replaces the 2026-11-06 rule that BS is always Nepali script. `packages/core/nepaliDate.js` takes `lang` ("en" by default). The setting now reads Nepali calendar / English calendar. The calendar itself, printed report cards and stored dates are unchanged.
- **Checked:** all web and CAS tests, lint, the sign-in page and sample dates in both languages in a browser at phone width.
- **Not verified:** a signed-in parent session.

## T-016 - School logos on top of the home page - 2026-12-26

Status: verified locally. Not committed, not released.
- **Requested by:** owner, 2026-12-26: the schools stood at the bottom of the public home page; show their logos on top like stories, a tap opens the school's profile.
- **Changed:** `components/public/SchoolStories.js` is one sliding row of round logos with names, under the top bar and above the featured writing, ending in All schools. The Schools list at the bottom (on a computer, at the side) is gone. Promoted schools come first and still count their visits; then every other school with a public page, up to 20.
- **After the owner's picture of the live site, same day:** the live site ran `fc5df9e`, without this change. The real home page also showed an empty right column on a computer when there are no events; the page is now one centred column then.
- **Checked:** the real home page with the live schools at phone, tablet and computer width (a few views were counted for the promoted school), both profile links, tests, lint.
- **Also fixed, same day:** the Install app button was white on light blue under the mouse in the navy menu and bar; its hover is now a tint of its own text colour.

## T-017 - Star Students, part 1 - 2026-12-26

Status: verified locally. Not committed, not released.
- **Requested by:** owner, 2026-12-26: promote and motivate students on the home page; every student is the same, whether or not their school uses Praavyo.
- **Public writing:** `publicWriting()` in `lib/public/publicWritings.js` is the one query for writing anyone may read: what a school published, and what a student without a school made public while their profile is public. The home page, Student Voices, the writing page, its share picture, search and the sitemap use it, so writing without a school is now on all of them. The school a student typed is never shown.
- **Star Students:** `lib/public/starStudents.js` chooses the writer of the week (last full week, Sunday to Saturday in Nepal, from 2026-12-20), up to three new writers, or the latest writers in a quiet week. 10 points a piece (two at most), 10 for also writing in the three weeks before, 5 for a first writing; eight weeks' wait after a win. Winners are worked out again each time and not stored; part 2 (alerts, portfolio badge) must store them.
- **Super Admin:** Star Students in the menu, with Hide and Show again for any student (`Student.hiddenFromStars`, recorded in Activity).
- **Student Home:** an invitation to write; not for students who left school.
- **Found while checking:** a server page called a function from a browser-only file, which tests do not notice; `writtenIn` moved to `lib/writing/writtenIn.js`.
- **Not verified:** the signed-in screens, and a real public piece by a student without a school (none exists yet).

## T-018 - Organisations on the public pages - 2026-12-26

Status: verified locally. Not committed, not released.
- **Requested by:** owner, 2026-12-26: use the left side of the home page for outside organisations that register, with their logos. A free listing; paid sponsors were discussed and left for later.
- **Public:** `lib/public/publicOrganisations.js` lists organisers that are approved, active and not hidden; one without a logo shows its first letter. On the home page they stand under the menu on a wide computer and in a sliding row below the writing elsewhere, six at a time, taking turns by day. `/organisations` lists all; `/organisations/[id]` shows logo, type, place, about, website and public events, never the contact person, phone or email. Organiser trainings have no public page, so they are not shown.
- **Logo with the application:** optional, made small in the browser and sent with the form. It stays private, for Super Admin only, until approval copies it to the public store under the new account; a declined one is deleted (`lib/media/applicationLogo.js`). A storage failure never stops an application or an approval.
- **Super Admin:** Hide from public / Show to public on each active organiser (`User.organizationHidden`).
- **Corrected by the owner, same day:** no "Register your organisation" button on these pages, because a school could register there by mistake; every registered organisation is shown.
- **Not verified:** a real upload to storage, and the signed-in screens.

## T-019 - Organisation profiles, step 1 - 2026-12-26

Status: verified locally. Not committed, not released.
- **Requested by:** owner, 2026-12-26: connect an organisation with a profile that promotes it, with its Google map (as schools have) and its speciality.
- **Changed:** `/organisations/[id]` also shows speciality, map with directions, the trainings Praavyo approved (title, for whom, number of schools; never who took part) and winners of its events with public results. Empty parts are left out. "Held by" on a public event opens the profile.
- **Organisation:** Manage profile has Speciality (up to 8) and Location map; the map is checked by the same code as a school's. Home lists what is missing; My Profile has Copy public link. A new organisation starts with the talents of its application as its speciality.
- **New look (owner: "looks very normal, beautify this"):** a navy banner with the Praavyo sun and feathers (`FeatherBanner`), larger logo, the website as a button, About with a larger first paragraph, speciality tiles with pictures (`SpecialityTiles`), and the map beside the text on a computer. Same for every organisation.
- **Inside dashboards:** the "By ..." box also shows speciality and map, and students can open it, without contact person, phone or email.
- **Shared:** `components/public/PlaceMap.js` (schools and organisations), `lib/public/publicWinners.js` (Winners page and profile).
- **Next, planned:** step 2 cover, photos and Promote; step 3 a contact form.
- **Not verified:** the signed-in screens; no organisation has events, trainings or winners yet, so those parts were checked with sample data.

## T-021 - An organisation's events on its profile - 2026-12-26

Status: verified locally. Not committed, not released.
- **Requested by:** owner, 2026-12-26: events a company organises should show on its profile.
- **Found:** approval and every later edit kept these events `INVITED`, so they never reached the profile, the Events page or public results.
- **Changed:** an approved organisation event is `PUBLIC` like Praavyo's own (`organizerReviews.js`, `PUT /api/events/[id]`). Joining still goes through a school that said yes. Events of a blocked or hidden organisation leave the public lists. No stored event was changed; the three old ones belong to inactive test accounts.

## T-020 - Schools earn their place, and search engines read each page - 2026-12-26

Status: verified locally. Not committed, not released.
- **Requested by:** owner, 2026-12-26: schools should work to bring their school to the top; "professional, like Google".
- **Points:** `lib/schools/schoolScore.js` (pure rules) and `schoolScoreFacts.js` (records): teachers 25, results 25, student writing 20, events and trainings 15, public page 15. Shares not numbers, a most for each, old work fades by half. Never marks, number of students or notices. Nothing is stored.
- **Used for:** the logos on the home page, the Schools page, and the featured writing (new writing of the first three schools). Visitors never see points. A school sees only its own, on Home (`/api/school/score`).
- **School Spotlight:** `/api/admin/spotlight` lists every school with its points; the only control is Hide / Show again (`SchoolShowcaseProfile.hiddenFromHome`). The hand-picked switches, `school-promotions` API and `lib/schools/schoolPromotions.js` are removed; old records and their click links are left.
- **Search engines:** the root layout gave every page the canonical address of the home page; removed, and public pages name their own. schema.org data on home, schools, school, organisation and event pages. Events have a title and description. `robots.txt` allows `/api/media/` (logos). The sitemap leaves out schools that are not active and `/notices`, which only redirects.
- **Next (planned):** School of the month, Most improved and a certificate, once about 10 schools are active.
- **Not verified:** the signed-in screens with a real login.


## T-022 - Organisers could not sign in - 2026-12-26

Status: verified locally with automated tests; not committed or deployed.

- Cause: since commit 88db36d (2026-12-24) the `STARTING_PASSWORD` import in `packages/auth/authOptions.js` sat inside the opening comment. An organiser with the right password and no `mustChangePassword` flag got "STARTING_PASSWORD is not defined", shown as "Sign-in is temporarily unavailable". Other roles never reach that line.
- Change: the import is with the other imports and the comment is restored. New test `apps/pravyo/tests/lib/organizerSignIn.test.js`, which fails without the fix.
- Checked: all 2,329 web tests; eslint `no-undef` over packages, app, lib, components and models finds no other missing name. No account data was changed.
- Unknown: a real organiser sign-in on the live site after deploy.

## T-023 - Organisation's own profile: new look and a place for every part - 2026-12-26

Status: verified locally with tests and pictures; not committed or deployed.

- My Profile (`app/organizer/profile/page.js`) shares its look with the public page (`OrganisationTop`, `AboutText`, `SpecialityGrid`, `SocialLinks`, `PhotoGallery`). Each part has Edit, or Add when empty, which opens that part of Manage profile (`#about`, `#photos`, ...). Each part of the form has its own Save; Save sends the whole form.
- New on the organisation's User record: `organizationCoverUrl`, `organizationPhotos` (12 at most), `organizationSocial` (Facebook, Instagram, YouTube, TikTok; only links to those sites, `lib/talent/socialLinks.js`). New picture uses `ORGANIZER_COVER` and `ORGANIZER_PHOTO`. A replaced or deleted picture's file is deleted.
- Visitors see the cover, photos and social pages on `/organisations/[id]`; schools and students see the social pages under "By ...". Nobody checks photos first; Hide from public removes the whole profile.
- Live data: ECA Academy's four social links, copied from its own website at the owner's request.
- Unknown: a real upload and a signed-in screen.

## T-024 - One Praavyo address: info@praavyo.com - 2026-12-26

Status: verified locally; not committed or deployed.

- The owner uses only info@praavyo.com for now. It replaces contact@praavyo.com as the built-in support address (`InfoPageShell.js`: Contact, Privacy, Terms; `packages/platform/webPush.js`). `NEXT_PUBLIC_SUPPORT_EMAIL` still overrides it.
- Unknown: whether mail from the live site goes out through Zoho; that needs the SMTP settings in Vercel and a redeploy.

## T-025 - Welcome email for schools - 2026-12-26

Status: verified locally; not committed or deployed.

- New `lib/infrastructure/schoolWelcomeEmail.js`: the email a school gets when it is approved, with a plain-text copy. Emails now say Praavyo, not Pravyo.
- The approval and registration routes wait for their email; before, Vercel could stop the send halfway.
- Checked: all web tests, pictures at phone and computer size, one real test to info@praavyo.com through Zoho.
- Not done: the schools approved before this have not been sent it; that waits for the owner's yes.
- Later the same day: the email also has "Download the app" and links to the site. They need the new public page `/install` (steps for Android, iPhone and computer; an Install button where the browser allows it), which answers only after a deploy.

## T-026 - School emails in Nepali or English - 2026-12-26

Status: verified locally; not committed or deployed.

- The welcome and "registration received" emails are written in English unless the school chose Nepali (`User.emailLanguage`; not set means English; the first version, live for a few hours, was the other way round). Both share one design in `lib/infrastructure/schoolWelcomeEmail.js`.
- A school chooses "Language of our emails" when it registers and in Settings, School profile.
- The link at the top of each email opens the same email in the other language at `/welcome?mail=welcome|received&lang=ne|en`. That page names no school and is not indexed.
- Sent once in Nepali, at the owner's request, to three approved schools; one address (Pashupati Academy Sunsari) does not exist. Other emails (password reset, notices) are still in English.

## T-027 - Google Search numbers in Super Admin - 2026-12-26

Status: verified locally with tests and sample data; not committed, deployed or connected to Google.

- New `/admin/google-search` (Platform menu): clicked, seen, average place, a chart, searches, pages, countries, devices and the sitemap for 7 days, 28 days or 12 weeks; "Pages in Google" asks about each sitemap page.
- The owner presses Connect Google once. `GET /api/admin/google-search/connect` and `/callback` use an OAuth client with read-only permission (`webmasters.readonly`). The lasting permission is stored encrypted in `GoogleSearchLink`, with a key made from the client secret: a new secret means connecting again. A service account was tried first; Search Console refuses new ones ("email not found", a Google fault).
- Needs `GOOGLE_SEARCH_CLIENT_ID` and `GOOGLE_SEARCH_CLIENT_SECRET` in Vercel. `.gitignore` skips `client_secret*.json`.
- Unknown: a real connection and real numbers.
- Connected by the owner on the live site the same day. First look: 20 of 31 sitemap pages are in Google; no sitemap was submitted in Search Console. Fixed after it: `/student/login` and `/student/register` were in the sitemap but closed by robots; `/trainings` was missing; fixed pages no longer claim to change every day.

## T-028 - Google audit - 2026-12-26

- New Audit tab in Super Admin > Google Search: `GET /api/admin/google-search/audit` opens every sitemap page, ten at a time, and `lib/googleSearch/pageAudit.js` checks 13 things. Nothing is stored.
- Live site before the work, measured on a computer with phone settings: speed 90, accessibility 100, best practices 100, SEO 100.
- Every public page now has its own title, description, canonical address and sharing title (`lib/public/pageDescription.js`). Student writing tells Google it is an article (`writingData`).
- Fonts are served by Praavyo (`app/fonts.css`, `app/fonts/`), not by Google Fonts, which held back the first screen by about 1.25 s.
- Left for people: two long writing titles, two writings that begin with the same text, "Muncipality" in one school's place.
- Unknown: the speed after deploy, and the Audit tab on the live site.

## T-029 - Google Search dashboard - 2026-12-26

- Four tabs: Overview (what to do), Performance, Pages (why Google does not have a page, `indexReasons.js`) and Audit (15 checks a page, 7 for the whole site, links that lead nowhere).
- The last check of each page is kept in `SearchPage`, written only by `lib/googleSearch/searchPages.js`. A page is checked again after a day, or with Check again. `POST /pages` checks one page; `GET /site` checks the site. The old `/audit` route is gone.
- A Speed tab (PageSpeed Insights, with its own key) was live for a short time. The owner had it removed the same day.
- Google gives no program its lists of links, penalties, security warnings and removals: the Overview links to them.
- Found and fixed with it: the sitemap listed four school events that the Events page does not show, and missed the trainings; nothing linked to `/install`; `/login` had no heading for a search engine; short training introductions.
- Unknown: saving on the live site.

## T-030 - Praavyo Desk - 2026-12-26

Status: verified locally with tests and sample data; not committed or deployed.

- One post a day by "Praavyo Desk" on the home page and on every student's Home (`components/desk/DeskCard.js`), in English with Nepali one tap away. A riddle's answer comes out the next day. "Write yours" opens a new piece with the title and the task (`/student/writing/new?desk=<id>`); a visitor goes to the student sign-in.
- Since 2026-12-27 it also stands on top of the student's School Wall.
- Super Admin > Praavyo Desk (`/admin/dashboard?tab=desk`): on/off, coming and shown posts, add, edit, move, delete. `POST /api/admin/desk` takes one change at a time.
- One `Desk` document holds the switch and all posts, written only by `lib/admin/desk.js`. Days are Nepal days, set by `lib/desk/deskPlan.js`; reading never writes. While off, posts wait. With no new post, the last one stays three days.
- `lib/desk/readyPosts.js` is made from `docs/praavyo-desk/posts-*.md` by `node scripts/maintenance/desk-posts.mjs`. Super Admin adds them with one button, each once.
- Unknown: saving on the live site.

## T-031 - Parent's phone is optional at sign-up - 2026-12-26

- Owner's decision: a student without a school joins with an email; the parent's phone is optional. Joining an event or making the profile public still needs it, and a saved number can be changed but not removed.
- Same day: an optional middle name at sign-up and in the student's own details, part of the full name. Schools write the full name in one box, so connecting a school clears the separate middle name.

## T-032 - The Wall is the student's first screen - 2026-12-27

- Owner's decision: students have no Home. After sign-in they see Wall & Magazine, with today's Praavyo Desk post on top. It is the first item of the menu and of the phone's bottom bar. `/student/dashboard` only leads there.
- A student without a school has the same screens, filled with the writing and magazines that everyone may read (the student reading routes, when `student.school` is empty). Roll numbers are left out for them.
- What Home held: the result is under My Result, trainings are on Events, certificates and (without a school) "Waiting for you" on My Profile. The highlight, star invitation and result cards of Home were removed.

## T-033 - Every new account gets a welcome email - 2026-12-27

- A student who joins without a school gets one straight after joining (sent after the answer, so a slow mail server never holds up sign-up). An organisation gets one when Praavyo approves it, in place of the plain approval message; the starting password is still not in it. Schools keep theirs, unchanged.
- One design in `lib/infrastructure/welcomeEmailPage.js`; the words are in `schoolWelcomeEmail.js` and `memberWelcomeEmail.js`. English first; the link at the top opens the Nepali one at `/welcome?mail=student|organisation&lang=ne`.
- Accounts that existed before get nothing. One account gets one welcome, ever: a school keeps `welcomeEmailedAt`, so blocking and opening it again sends nothing.

## T-034 - Fault Report - 2026-12-27

- Super Admin, Platform, Fault Report (`/admin/faults`): emails that did not leave, screens that crashed and errors on the server, in plain words. The same fault is one line with a count. "Copy report" copies the open ones; a fault marked as fixed opens again by itself if it returns.
- Collected by itself: `instrumentation.js` starts `lib/faults/faultLog.js`, which hears every `console.error("...", error)` of the routes and every error none of them caught; `app/error.js` reports crashed screens to `/api/faults`; `emailService.js` reports failed emails.
- Personal data is taken out (`lib/faults/faultText.js`), except the address of a failed email, which is needed to correct it. Faults are written only by the live site and removed 90 days after they last happened.
- Not seen: an email the mail server accepted and later returned. That message comes to info@praavyo.com.

## T-035 - Praavyo Desk posts up to three times a day - 2026-12-27

- Super Admin chooses 1 to 3 posts a day (`perDay` on the desk). The posts of the last seven days stay on the home page and the student Wall: a sliding row on a phone, two by two on a computer. An answer appears on its own post from the next day.
- "Write yours" works for any post still on show. Every student menu also has Certificates.

## T-036 - Students are told about Praavyo Desk posts - 2026-12-27

- One alert a day for all of the day's posts, to every student with or without a school: the bell, the dot on the Wall and the phone (`lib/desk/deskAlert.js`). Opening the Wall reads it.
- Sent by the daily job in `vercel.json` (about 8 in the morning in Nepal), or by the first student who opens the Wall, or when Super Admin turns the desk on or changes the pace. `alertedDay` on the desk keeps it to once a day; nothing rings before 7 or after 20.

## T-037 - Every new account gets its welcome email - 2026-12-27

- New: students and teachers added by their school, one by one or from a file (`sendAddedBySchoolEmails`), and an organisation Super Admin creates directly. Already there: students who join alone, and schools and organisations when Praavyo approves them.
- Sent once, when the account is made, in English with a link to the Nepali one. No password is in it. Nobody without an email address, and no teacher who already had an account, gets one.

## T-038 - Desk Studio: videos made only from code - 2026-12-27

- New top-level folder `desk-studio`, separate from the app: neither uses the other, and deleting the folder removes it. No package is installed; it uses the Edge or Chrome already on the computer. Guide: `desk-studio/README.md`.
- First sample film: `kite` ("A kite rises against the wind."), 16 seconds, 1080 x 1920, English and Nepali, with sound made in code.
- Finished videos stay in `desk-studio/output`, outside Git. Nothing is posted by it; the owner first marks the good quotes in `docs/praavyo-desk/quotes-01.md`.

## T-039 - Praavyo Desk: posts, posters and videos - 2026-12-27

- Super Admin > Praavyo Desk has three sections. The 30 quotes wait as drawn posters (`PosterArt.js`, nine pictures) and the films wait as videos; "Good, post it" is needed before anyone sees one. Then one poster and one video go out a day, beside the posts.
- No video file is stored. `public/desk-films` holds each film as code (about 12 KB sent) and a cover; the reader's device draws it on play (`lib/client/deskFilm.js`, `FilmPlayer.js`) with less detail on a slow one. Download makes the MP4 in Super Admin's own browser.
- `node desk-studio/make.mjs <film> app` copies a film in. The app never imports `desk-studio`.

## T-040 - Praavyo Desk: moving posters that show what the quote means - 2026-12-27

- Owner: the poster pictures must be more meaningful, realistic and animated, and explain the quote.
- Quotes 31 and 32 are the owner's own words, added the same day with their scenes.
- Quotes 1, 10, 11, 13, 16, 29, 31 and 32 have their own moving scene (`desk-studio/posters`). `node desk-studio/make.mjs posters app` copies code and small pictures to `public/desk-films/posters` and writes `lib/desk/readyScenes.js`. A poster's `look` is either a still picture (`DESK_LOOKS`) or a scene's name. Other quotes keep the still picture for now.
- `DeskScene.js` shows a still at once and moves only while on the screen; less motion or saved data gives a play button. `lib/client/deskScene.js` draws smaller and calmer on a slow device.


## T-041 - Praavyo Desk as stories, and Learn with video - 2026-12-27

- Owner: the desk row should be small like Facebook stories, open full screen, and go on by a swipe or tap; posts become "Students reply", posters "Motivation", videos "Learn with video"; Learn takes Result's place in the phone bar and Result stays under More.
- `DeskFeed` draws small cards for the home page and the student Wall; `DeskStories` is the full-screen viewer. `useLayer` lets the phone's Back button close the topmost layer only. What was seen, and which lessons were finished, is kept on the device (`useDeviceList`), never in the database.
- New desk kind `lesson` (packages/db/models/Desk.js). A lesson is a film with questions in its `words.json`; `playFilm` stops at each. Lessons come out the moment Super Admin marks them good, and stay on `/student/learn` after their week and while the desk is off. The page is open to students without a school.
- The kite film is a quote, so it stands under Motivation; its saved record was not changed.
- First three: right triangle (Maths), the Moon's shape (Science), Arniko (History). Sources for Arniko differ on his age (16 or 17), and the lesson says so.
- Checked in a browser at 360 px and on a computer with a temporary page: swipe, taps, Back, Close, a lesson to its end. Not checked: a real phone, and signed in as a student or Super Admin.

## T-042 - Every desk post rings students and schools - 2026-12-27

- Before: one alert a day, to students only, so whatever Super Admin posted after the morning alert rang nobody.
- Now each post, poster, film and lesson is told once (`told` in packages/db/models/Desk.js, `lib/desk/deskAlert.js`); what comes out together is one alert. Quiet from 20:00 to 7:00 in Nepal; the morning job tells the rest.
- Schools get the bell line, the device alert and `/school/desk`, where the week's posts open.
- Tested with stand-ins only: no real alert was sent from development, which uses the live data.

## T-043 - One page for all projects - 2026-12-27

Status: documentation only; no application change.

- The owner asked to keep track of every project inside the documents. New [projects.md](projects.md): status, folder, next step, what may be pushed, and what waits for the owner. Linked from both README files.
- The 3D lesson (`lesson-3d`) is recorded there but stays out of Git until the owner likes the first film. `video tools` and VoiceStudio are never pushed.

## T-044 - Learn like reels, and the first 3D lesson - 2026-12-27

- `/student/learn` shows one lesson on a screen (`LessonReels.js`): swipe up for the next, arrows on a computer, only a Share button. After the first tap each lesson plays by itself.
- Every lesson asks its questions only after the film, as the owner asked. `FilmScreen.js` is the one player for the reels and the full-screen film.
- A shared link opens `/learn/<lesson>`, without signing in; only lessons that are out. Signed-in students go to that lesson in their own Learn screen.
- First 3D lesson, "A journey through your heart", from `lesson-3d` (`tools/app.mjs` copies it). Drawn live; under 1.5 MB in all; no video file, so Super Admin has no Download for it. It waits in "To check".
- Its voice is Google's free Nepali one (CC BY-SA 4.0, `voice-credit.txt`), because VoiceStudio's own voice is non-commercial. "धड्किन्छ" became "चल्छ": no free voice says it clearly.

## T-045 - Forgot password emails a new password - 2026-12-27

- The owner asked for the password itself by email, with a suggestion to change it, never forced. Saved passwords are hashes, so a new one is made.
- Students, teachers, schools and organisers (`/forgot-password?as=...`, linked from each sign-in form). Not Super Admins; parents use their card.
- The old password works until the emailed one is used, so nobody can lock another person out (`packages/auth/emailedPassword.js`). It lasts 24 hours, and ends when the password is changed another way.
- A student without a confirmed recovery email gets it at their registered email. Super Admin's button for students without a school sends the same email.
- Same day: the live site's emails were refused by Zoho ("Sender is not allowed to relay emails"), because the sender was not the mailbox it signs in to. `emailService.js` now always sends as that mailbox. Found through the Fault Report.
- Same day: a sign-in form no longer disappears when someone is already signed in on the device. It shows who that is, with Continue, above the form; signing in as somebody else signs the first one out.
- Same day: the email shows the sign-in ID with the password, and its "Sign in" button signs in by itself (`/login/email#<key>`, `openEmailedLink`). The link holds a random key, never the ID or password; it ends after 24 hours or when the password changes. Not for blocked accounts or Super Admins.

## T-046 - Three cards, three times a day, then Learn - 2026-12-27

- The owner's plan. The Wall, the home page and the school's Praavyo Desk page show one card for each kind: Learn with video, Motivation, Students reply. A card opens only its own posts, from the first unseen one, and closes after the last. A gold ring means something unseen.
- Posts follow the finger and the next one slides in (`DeskStories.js`); a "Swipe" hint shows until the first swipe. No sliding on devices set to less motion.
- One post at 7 (motivation), 13 (lesson) and 18 (students reply), Nepal time: `DESK_TIMES` in `lib/desk/deskPlan.js`. An empty kind is replaced by the one with the most waiting. "Good, post it" takes the next free time. The choice of posts a day is gone.
- After 24 hours a post leaves the Wall and stays in Learn for good, which has Videos, Motivation and Students reply; Write yours works there too. A shared lesson opens in Learn at once.
- Each time has two jobs in `vercel.json`, because the free plan starts a job at any minute of its hour; nobody is told twice.
- Posts now have an `hour` beside their `day`. Those saved without one get theirs when read (`withHours`); live data was not changed.
- Same day, the owner asked to fill Learn with everything made so far. A post marked `early` is in Learn at once and still takes its turn on the Wall. All posts, quotes, films and lessons of that day are marked so, on the owner's word "post everything we have"; nobody was alerted for it. New things follow the normal rule.
- Same day, the owner did not want tabs in Learn: "everything should come under one by one on scroll". `DeskReels.js` mixes a lesson, motivation and one to reply to in turn, one on a screen. What the device has not shown yet comes first. The school's page shows the older posts as one grid (`DeskShelf.js`).

## T-047 - Students without a school may be in Grade 11 or 12 - 2026-12-27

- The owner's decision. The grade list at sign-up, in the student's own details and in Super Admin's filter now goes from Nursery to Grade 12 (`SELF_SIGNUP_GRADES`).

## T-048 - Super Admin is told when somebody registers - 2026-12-27

- A new school and a student who joins without a school now ring every Super Admin device (`lib/notifications/adminNotifications.js`), sent after the answer so a registration never waits or fails for it. An organisation's application already did.
- The menu shows how many new students joined since the Independent Students list was last opened. Schools and organisations stay counted in Approvals and Talent Organisers until decided.
- When this was built no Super Admin device had alerts turned on; the owner turns them on per device.

## T-049: a popup asks to allow notifications after signing in (2026-12-27)

- Every role gets it on the first screen after signing in, when alerts are not on for the device (`components/notifications/AlertsPopup.js`). It replaces the one-line banner that showed only on Home. Parents read it in their own language.
- "Not now" hides it until the next sign-in or until Praavyo is opened again. It never shows when alerts are on, were turned off in Settings, cannot work in the browser, or on a shared family phone.
- Super Admin was missing from the roles whose devices are registered outside Settings; it is included now.

## T-050: a certificate always prints on one page (2026-12-27)

- Cause: the sheet was fixed at the full height of A4. A printer that keeps a strip of the paper free (Microsoft Print to PDF, most real printers) pushed the bottom onto a second page and the dates onto the blue band. T-009 was checked only on paper without such a strip.
- The sheet now shrinks to the space the printer gives and is printed in one piece (`cas.css`), for every certificate and for many at once.
- The QR code is drawn as solid squares; some programs drew the library's thin lines too faintly to scan.
- Checked with sample data: computer, phone, a 4.6 mm strip, three at once, inside the dashboard window with real Chrome, and the download. The QR code was read from print and download. Not checked: a real printer, iPhone.

## T-051: no parent's phone needed, Praavyo reads the writing (2026-12-27)

- The parent's phone is optional everywhere for students without a school: joining an event, a public profile, and it can be taken out again. Email stays compulsory. Organisers without a number are pointed to info@praavyo.com.
- New or changed public writing by these students rings Super Admin and stays "To read" (`checkedAt`) until it is opened. It is counted beside Independent Students, with a button to list only those students and a mark on each piece. It still appears at once; there is no approval step.
- Checked with sample data at phone size. Not checked: a real alert, signed-in accounts.

## T-052: phone numbers in a student's words are hidden (2026-12-27)

- Owner: writing keeps appearing at once with an alert, and numbers stay private.
- A phone number typed into writing, a headline, "About me" or a portfolio entry shows as "[number hidden]" on public pages and the students' Wall (`lib/writing/hidePhones.js`): Nepali mobiles and landlines, English and Nepali digits. The student and Super Admin still see the words as written.
- Not covered: numbers in pictures or written as words, and magazines, which a school edits before publishing.

## T-053 - Free UI/UX training - 2026-12-28

Outcome: a pop-up once a day, a countdown strip and the page `/free-training`; students register themselves (30 seats in order of registering, then a waiting list); Super Admin list with the class link; a "get ready" notice in every bell; an email of its own, also to each new person who joins, until registration closes.

Data: one document in `freetraininglists`. It holds the registered students, the class link, and hashes of the addresses already written to. No migration.

Checks: full test suite, lint, structure check and production build before pushing; pictures at 360 px and on a computer with a pretend clock. Emails go only to domains that accept mail, because most stored parent addresses are placeholders.

Left: class hour and link, the two later notices (each after the owner's yes), attendance and certificates.

## T-054 - Praavyo Khoj, student points and the locked picture - 2026-12-28

Outcome: a camp without an end date where any student saves old words with their meanings. A word is public at once, Super Admin is alerted to each one and removes bad ones afterwards. Three removed words pause a student for 3 hours, every three more for a day. Levels at 10, 50 and 100 words; the last two give a certificate that `/verify` knows. Khoj has Learn's place in the phone menu; Learn with video is under More.

Points: one total from old words (10), published writing (20), events and trainings (30), prizes (50 more) and verified portfolio items (20). The same for every student; counted from the records, never stored; shown on My Profile, `/student/journey/points` and the public profile. A profile picture opens at 100 points, checked on the server too. A picture a student has stays. Students who left school are not locked. The school still approves pictures of its own students; Praavyo does not approve those of students without a school (owner's choice).

Data: collections `khojwords`, `khojmembers`, `khojcamps`. No migration.

Checks: full test suite, lint, structure check, production build; the camp from start to certificate with pretend students in a private database; pictures at 360 px. Not checked: a real phone alert.

Known: the word CERTIFICATE prints small on every other certificate (`cas.css`); only the Khoj one is corrected, until the owner decides about issued ones.

## T-055 - Who has the app, and a pop-up that offers it - 2026-12-28

- Updates shows "Devices with the app", and of each kind of person how many use it beside everyone who came since 2026-12-28. A device counts when the app is installed or Praavyo is opened from it (`SiteVisit.app`). No names. Not visible: the app being removed, and anything before that day.
- Signed-in people without the app get a pop-up on their first screen, once a Nepal day: an install button where the browser offers one, the steps on an iPhone, with "I have added it" to stop it. In Nepali for parents who chose it. It never comes in the same opening as the free training pop-up (`lib/client/popupTurn.js`).
- The iPhone version of the notifications pop-up was removed; the app's pop-up says the same.
- Checks: full tests, lint, structure check, production build; the pop-up and the count tried with pretend accounts and a pretend install question. Not checked: a real phone.

## T-056 - Khoj asks only for the word and its meaning - 2026-12-28

Owner: "Who told you?" and "District" were unnecessary. Both are gone from the form, the posts, the numbers on top and the admin list. The one word saved before keeps them in the database, unseen. Full tests, lint, structure check and production build passed.

## T-057 - One point for writing and for an old word, with congratulations - 2026-12-28

Owner: points should not be easy. A published piece of writing and a saved old word now give 1 point each (they gave 20 and 10). Events and trainings (30), prizes (50 more), verified portfolio items (20) and the 100 points for the profile picture are unchanged. Points are counted from the records, so every total changed at once; a picture a student already has stays.

The student is congratulated for each point in the bell and on their devices (`lib/notifications/pointNotifications.js`): when a student without a school posts publicly, when the school or class teacher publishes a piece, and when a Khoj word is saved. Once per piece and per word; editing, hiding or saving again rings nobody. Drafts and pieces waiting for the school say nothing.

Checks: full tests, lint, structure check, production build. No migration.

## T-020 - Independent student writing - 2026-12-29

Status: implemented locally; browser and release verification pending. F-17, F-21, S-02.
Requested: independent students post public writing directly with a single Post button and manage it later. Existing non-school writing should be public; production data changes are not authorized by repository operating rules.
Starting state: clean worktree. Scope: writing editor, student writing API, independent visibility and media policy, public feeds and focused tests. Exclude school writing, profile visibility, deployments and database mutations. Preserve author, deletion and blocked-account checks, school provenance and media access controls. Validate with focused tests/lint, structure and tracking checks, isolated build and browser where available. Existing private drafts and intentionally hidden writing are indistinguishable; do not silently expose them.

Completion: independent creation uses one Post button and always creates approved writing; public writing and media no longer require a public profile. Own hide/show/delete remain available, and school publishing and blocked/deleted account filters remain. Existing approved school-null pieces are visible under the new policy; existing private drafts/hidden pieces remain unchanged. No data operation, deployment or notifications were performed. Public home, Student Voices and writing detail use cached content, so hiding may not be reflected immediately; browser and live verification remain outstanding.

Validation: focused Jest suites for public home, independent writing, writing options, student writing and magazine APIs: 53 tests passed. Structure and tracking checks passed; focused app lint passed. Root-config eslint invocation failed because it cannot parse app JSX; corrected with the app lint command. Isolated production build passed with disposable local MongoDB. Authenticated browser and visual checks were not run. Next: agree a safe one-time treatment of existing private/hidden writing, verify cache behavior and authenticated browser flow, then release through the owner's normal process.

## T-021 - Student Wall feed layout - 2026-12-29

Status: implemented locally; browser acceptance pending. F-17, F-21, S-04. Outcome: LinkedIn-inspired single-column student Wall cards with prominent covers and a desktop sidebar collapse/reopen control; preserve links, feed content, school/teacher views, mobile navigation, sidebar items and all backend behavior. Expected files: student Wall page and feed, optional WritingCard display variant, opt-in DashboardLayout control, tests and task records. Shared consumers: WritingCard and DashboardLayout across roles; changes must be opt-in. Checks: targeted app lint/tests, structure and tracking, isolated build, browser at desktop/mobile if available. No data writes or deployments.

Implementation: the student Wall opts into centered feed cards with large covers and a desktop sidebar toggle; the existing teacher wall and shared card default remain unchanged. The sidebar contents and mobile menu are untouched. Files: student Wall page and feed, opt-in DashboardLayout and WritingCard variants, and writing-card test. No backend or data changes.

Validation: focused writing-card, phone-layout and student reading surface tests passed (33 before the additional card test; 14 writing-card tests after). Structure and tracking checks passed. Authenticated browser/visual checks were not run; they remain required for desktop, mobile and keyboard toggle acceptance. Focused app lint and the isolated production build passed. No deployment performed.

## T-022 - Recovery email confirmation - 2026-12-29

Status: fixed locally; live verification pending. F-01, S-04, I-01/I-03/I-04/I-06. Outcome: a student can confirm their own recovery email with a valid, unexpired code and receives useful errors otherwise. Expected scope: recovery email route and focused regression tests; exclude other account features, production writes and real emails. Preserve session ownership, expiry, attempt limit and code secrecy. Reproduce with synthetic data and disposable loopback MongoDB, then run focused tests, lint, structure/tracking checks and isolated build if rendering/imports change. Browser and live mail require separate evidence.

Finding: MongoDB rejected the confirm lookup because its projection included both the parent `recoveryPending` and its nested code hash, causing the generic 500 shown in the screenshot. Explicit leaf projections avoid the collision and keep the hash excluded from ordinary reads. A synthetic local MongoDB reproduction confirmed both the original failure and the corrected confirmation save.

Changed: recovery-email route, focused recovery route tests, tracking and generated inventory. Valid and leading-zero codes, wrong/expired/locked codes, missing student, send and delivery failure are covered. 20 focused tests, targeted lint, structure and tracking passed. No real emails or production data were touched; deployed version and authenticated browser were not checked. Build was not rerun for this query-only change. Next: release through the owner's normal process, then confirm with an approved test account and inbox.

## T-023 - Student Wall writing previews - 2026-12-29

Status: implemented locally; browser acceptance pending. F-17. Outcome: on the student Wall, shortened writing previews visibly end in an ellipsis and Read more; short content is not presented as truncated. The existing whole-card link opens the same full writing. Scope: feed-layout variant of WritingCard and focused tests; preserve other card consumers, student/teacher walls, backend, and navigation. Public feed excerpts arrive capped at 260 characters, so preview length must be lower. Validate focused tests and lint, structure/tracking, isolated build for rendering and browser at mobile/desktop if available; no live data changes.

Implementation: feed cards truncate at 220 characters, visibly append an ellipsis and display Read more within the existing card link; short writing has no cue. Removed the line clamp that could visually hide the ellipsis. Other card variants and backend remain unchanged. Existing public feed excerpts are limited to 260 characters, making the shorter card limit necessary for detecting truncation.

Validation: 25 focused writing-card/reader tests, targeted lint, structure and tracking passed. Authenticated browser/visual acceptance remains unverified; no deployed behavior or production data was checked. The isolated production build passed.

## T-024 - Independent bachelor students - 2026-12-30

In progress. Outcome: independent signup and details support bachelor years 1�4. Expected: independent grade rules, student fields, grade normalization, focused tests and tracking. Excludes institutional enrollment, access, historical records and signup launch switch. Shared consumers: admin filters, profiles and events. Checks: focused tests, lint, structure, tracking, isolated build and browser where available. Starting worktree: clean.

Implemented: signup and editable details select Bachelor then a required year; full year label is validated and preserved by the student schema, and admin grade filters include the four years. School grade catalog, signup switch, access and existing records remain unchanged. Focused signup tests: 33 passed, including actual schema normalization; app lint, structure and tracking checks passed. Initial root-context Jest and ESLint attempts failed due to configuration and were rerun successfully in the app workspace. Browser/preview and bachelor event eligibility remain unverified; no deployment or production data changes.
Isolated production build passed with disposable local MongoDB. Diff checked; no file paths added or removed.

## T-025 - Compact Khoj word list - 2026-12-30

In progress. Approved clean-list reference: one compact divided surface, words and meanings left, author details right, responsive on phones; compact student toolbar. Scope: KhojFeed and WordCard, shared by student and public Khoj. Preserve existing data, visibility, save/report/delete, loading and empty states, hero and other features. Checks: focused Khoj tests, lint, structure, tracking, isolated build, desktop and phone browser where feasible. Starting worktree includes T-024 changes and is preserved.

Implemented the approved divided word list and compact student toolbar in KhojFeed and WordCard; public Khoj shares the list. Preserved existing initials, privacy, count and actions. Focused Khoj tests: 21 passed; app lint, structure and inventory checks passed. Browser visual and authenticated interaction checks not performed; desktop/phone and preview acceptance remain pending. No deployment or production data changes.
Isolated production build passed using disposable local MongoDB. Task diff reviewed; existing T-024 edits preserved.

## T-026 - Daily class attendance - 2027-01-01

In progress. Outcome: one daily register per class, entered and corrected by its active class teacher. Scope: teacher attendance screen, API, app-owned record, navigation, focused tests and tracking. Existing assignments, exam attendance and published snapshots remain unchanged; additional attendance permissions are deferred. Protect school/teacher/grade access and concurrent edits. Check focused tests, lint, structure, tracking, isolated build and browser where feasible. Starting worktree: clean.

Implementation: teacher daily attendance screen and API, one record per school/class/day with deterministic identity and revision checks. Active class teachers can mark present or absent and correct saved entries. New registers start on the current Nepal date; saved days can be reopened. Past rosters are snapshots, independent of exam attendance. Other roles and additional permissions are deferred. Focused tests: six passed. Targeted app-workspace ESLint, structure and tracking passed. Browser and deployment acceptance not checked. Isolated production build passed with disposable local MongoDB. No production data, deployment, or assignment changes.

## T-027 - School IEMIS in admin list - 2027-01-01

In progress. F-02/F-03. Outcome: show each school's saved IEMIS number, or that it is not set, in Super Admin's Schools list. Expected: schools list API, school account mapping/list and focused tests. Shared consumers: school approvals and organiser account list; preserve their behavior, authorization and edit flows. Excludes changing IEMIS values or other screens. Starting worktree includes T-026 attendance and tracking changes; preserve them. Checks: focused tests, lint, structure, tracking, isolated build and browser where possible.

Implemented: Super Admin school list loads each school's IEMIS number from SchoolConfig and shows it beneath the name, or Not set. Organiser rows and editing remain unchanged. Validation: 18 focused tests, targeted lint, structure, tracking and isolated production build passed. Authenticated browser and deployed acceptance remain unverified. No production data or deployment changes. Reviewed task paths and preserved the pre-existing T-026 worktree.

## T-028 - School support overview - 2027-01-01

In progress. F-02/F-28/F-29/S-01. Outcome: Super Admin can identify school sign-ins, recent activity and support follow-up from school list and a school detail view. Scope: admin-only read projections, school-level signals, support follow-up records and admin UI/tests/tracking. Preserve existing sign-in, feedback, privacy boundaries, school/organiser list actions and uncommitted T-026/T-027 work. Exclude messages, private student content, automatic outreach and production data changes. Checks: scoped tests for access, correct attribution and validation, lint, structure/tracking, isolated build and browser where possible.

Implemented: school list shows recorded school-admin sign-in, approximate school community activity within 30 days, new school-to-platform feedback and open follow-up counts. Support dialog includes editable school-scoped cases, notes, owner, status and follow-up date, recent platform feedback and school-filtered activity/sign-in links. Last visit is not live presence. Existing failed sign-in events carry no school association, so school-specific failure counts show unavailable; global faults cannot be attributed automatically. Super Admin-only APIs validate input and protect concurrent edits with revisions. Focused suites: 40 tests passed with mocked services/routes; targeted lint, structure, tracking and isolated production build passed. Browser, real database behavior, aggregate query scale, note retention and deployed acceptance remain unverified. T-026/T-027 work preserved; no production data or deployment changes.

## T-029 - Finish daily attendance, school IEMIS and school support - 2027-01-01

F-02/F-28/F-29/F-30. Finished the three tasks above (T-026, T-027, T-028), which were left uncommitted. Approved with the student side plan (docs/product/student-side-plan.md, phase 1).

Changed: a student who joins after the day was saved is added to today's list (older days keep their own list); attendance and school support use the shared calendar field, lists and plain words; broken "?" signs removed. Fixed two tests that were behind the app (teacher menu count, the "Post" button) and told ESLint to skip the copied Three.js file. Added scripts/verification/preview-isolated.mjs: it runs the last isolated build on an empty local database with invented people.

Checked: all web tests (2,541), ESLint, structure, tracking and the isolated build passed. In a real browser on the local database: a class teacher marked and saved a day, and a Super Admin opened a school and added a follow-up, at 390 and 1366 pixels. Not done: failed sign-ins still cannot be tied to one school.

## T-030 - The school reads one and the same piece - 2027-01-01

F-20/F-21. Phase 2, part 1 of docs/product/student-side-plan.md. A student chooses who can read a piece: Only me, My school, Everyone, or the school magazine. Up to Grade 10 the school or the class teacher reads it first and can publish it (never for more readers than the student asked), send it back with a comment, correct the text, or hide it. The student changes the same piece and sends it again; comments stay with it and changed words are marked. Grades 11 and 12 share at once. Students without a school can again keep a piece private.

Rules: lib/writing/readers.js (who), lib/writing/schoolReview.js (school decisions), lib/writing/changes.js (marked words). New fields on SchoolMagazineArticle: wantedReaders, comments, sentBack, beforeSchoolEdit. The last three are left out of every query unless asked for, so they cannot reach a public page. Older pieces need no change. This replaces the rule of 2026-11-22 (two switches, School wall and Global wall) on the Publishing Desk; the magazine flow is unchanged.

Checked: 2,556 web tests, ESLint, isolated build, and the whole journey in a real browser on a throwaway database: write, send, send back, change, correct, publish for the school, ask for everyone.

## T-031 - Research topics in Khoj - 2027-01-01

Status: verified locally. Owner request: apply the agreed student design in phases (phase 2, part 2 of docs/product/student-side-plan.md).

- New `KhojTopic`. A school or class teacher gives a topic to its own students (a teacher only to own grades), Praavyo and organisations to everyone, and a student starts one with a piece of writing. An organisation's topic, new or changed, waits for Praavyo.
- Students add research with the ordinary Write page (`SchoolMagazineArticle.topic`), so the school's review is unchanged. A topic lists only what the reader may read: their school's wall and what is for everyone.
- A student may now open another school's piece when it is for everyone; roll numbers are left out there.
- New upload purpose `KHOJ_IMAGE` for topic pictures, with a credit line. Not tried with a real upload: the preview has no picture storage.
- Only a school's own topic alerts students. Topics by Praavyo and organisations alert no student.
- No database change is needed: the new fields are optional.

Checks: see verification.md. The journey (give, approve, add, review, publish, read at another school, close, reopen, and the refusals) ran in the isolated preview; screens were seen at 390 and 1366 px.


## T-032 - My Profile is a career page, and a visitor sees one page - 2027-01-01

Status: verified locally. Owner request: "continue" with phase 3 of docs/product/student-side-plan.md.

- One loader (`lib/portfolio/careerPage.js`) and one component (`components/career/CareerPage.js`) draw both the student's own page and `/students/[id]`, so they cannot differ. Only `owner: true` adds next steps, waiting items and edit buttons.
- New optional fields in `Student.publicProfile`: dreams, lookingFor, after10, after12, best. The question follows the grade (enjoy, curious about, want to become).
- A school's own event certificate, and a public Praavyo one, now show on a public profile by themselves. Performance and organisation-training certificates stay private unless the student adds them, and never link.
- New `Recommendation`: a student asks a teacher of their own schools, the teacher writes or says no under Students > Verifications, and it shows only after the student says yes. The words are never edited.
- Points and Khoj words left the visitor page. The page and its share picture no longer say "Verified".
- One part that cannot be read no longer empties the page; the student is told which part.
- When a school joins a student's own account to its record, recommendations move too, and the student's own words (headline, About me, direction, best work) are kept where the school's record has none. Before, they were lost.
- No database change is needed: the new fields are optional. Who can see a profile is unchanged (phase 4).

Checks: see verification.md.

## T-033 - The student side looks like the demo: top bar, Wall with side cards, My School - 2027-01-01

Status: verified locally. Owner: the app did not look like the demo for a signed-in student. Phase 5 of docs/product/student-side-plan.md, before phase 4.

- Students only: no side menu on a laptop; the screens are a row in the navy top bar (`StudentTopNav`). Phone bar: Wall, Khoj, My School, My Profile, More; Events takes the place of My School for a student without a school. Every other role is unchanged.
- New My School (`/student/my-school`): Today, Notices, Results, Events (`/student/school-events`). Today shows only what is new (30 days) or waiting, and says whose turn it is. No Attendance tab before phase 6.
- Wall: "Write something" on top; on a laptop the student's card on the left, events to join and school news on the right (asked for only on a wide screen).
- Magazine is a menu item of its own inside More. Progress opens from Results, for a student who has CAS results.
- Found and fixed: the student's Events screen received only the 12 oldest events, so a school's newest ones were missing. Now up to 200.
- Found and fixed: the "See all" button in the alerts box was drawn wrongly for every role.
- No database change.

Checks: see verification.md.

## T-035 - The rest of the student side: who sees a profile, likes and comments, attendance, events, mistakes - 2027-01-01

Status: verified locally. Owner: complete everything that is in the demo and missing in the app. Phases 4, 6, 7 and 8 of docs/product/student-side-plan.md.

- Who can see a profile: Everyone on Praavyo, The whole internet (a parent says yes in their own account), Only me. Nobody's page opens by itself; a student who never chose is asked once. Pages that were public stay public. A student without a school still decides alone (owner, 2026-12-23). For a school's student without a parent account, Everyone on Praavyo is the widest choice.
- `/people/[id]` for signed-in people; organisers can invite through the school there. Student search in the top bar finds open profiles and readable writing.
- Likes, ready sentences, own words after the writer's yes, sharing on the school's Wall, and reports that hide a comment at once. The school decides on its own students' writing, Praavyo on the rest.
- Attendance tab for students and screen for parents. I will be absent: the parent says yes, the class teacher accepts, the day is Leave.
- Events say who runs them and are grouped: my school, Praavyo, organisations.
- Report a mistake on a certificate or a result goes to who issued it; the answer comes back. The student's Feedback is now Write to my school, with one box.
- Found and fixed before release: an organiser's request list used a function that was not imported.
- No database change is needed: new fields are optional and new collections start empty.

Checks: see verification.md.

## T-036 - My CV and new certificate cards - 2027-01-01

Status: verified locally. Owner: My CV was empty, must start filled with real data and be changeable; the certificate cards did not look good.

- My CV was a list of portfolio entries only. It is now made from the whole profile: school, prizes, projects, roles, skills, writing and recommendations.
- The student changes the words beside it, adds languages, interests and contact details, and chooses what to show. Empty parts show a marked example on the screen, never in the PDF.
- Certificates: a small copy of the real certificate, one View button, Download, and the rest behind three dots.
- No database change is needed: the new field is optional.

Checks: see verification.md.
- Also fixed: a certificate said "School" when the student had no saved school history; it now shows the real name.

## T-037 - Five CV designs - 2027-01-01

Status: verified locally. Owner: did not like the plain CV; asked for research, five designs (Sajilo CV as reference) and then to apply them in the app.

- Sidebar (first choice), Classic, Header, Journey and Showcase, each in navy, green, wine red or black. Changing the design never changes the words.
- The screen shows the real A4 pages. Text is made a little larger or tighter to fit one page; a longer CV goes on, never cut through one thing.
- Each skill shows what proves it. A tick marks results that can be checked through the code, only on a public profile.
- The PDF was only a picture. It now also holds the words and links, so it can be searched and read by a computer (Latin letters; Nepali stays in the picture).
- The site-wide transition rule made a changed design measure wrongly; it is off on the CV paper.

Checks: see verification.md.

## T-038 - The school answers absence notes too - 2027-01-01

Status: verified locally. Owner: the school must be able to approve an absence note, and the student is then marked automatically.

- Inbox has a new tab, Absences: notes of every class that wait for an answer, and who answered the last ones. Home and the menu count those waiting.
- The class teacher or the school accepts; the first answer counts. The days become Leave by themselves, also a day already saved as Absent.
- A grade without a class teacher could not send a note. Now it goes to the school, whose bell and devices ring.
- Tabs with four or five names stay in one row on a phone.

Checks: see verification.md.

## T-039 - The attendance register in one row per student - 2027-01-01

Status: verified locally. Owner: names on the left, Present / Absent on the right, Save at the end, and attendance can be changed later.

- Present is green, Absent red, Leave yellow. On a phone the choices stay beside the name.
- After saving, the screen says that attendance is saved and can be changed later; the button becomes Save changes.

Checks: see verification.md.

## T-040 - Fill in a forgotten attendance day - 2027-01-01

Status: verified locally. Owner: said yes to filling in a forgotten day, for the last 7 days only.

- The teacher chooses the day; the screen says that it is not saved yet.
- Older days that were never saved stay closed, on the screen and on the server.

Checks: see verification.md.

## T-041 - Emails in the Free Training list - 2027-01-01

Status: verified locally. Owner: the class time is not fixed; will email the registered students.

- The list shows each student's email, or "No email". Copy emails takes those with a seat and reminds to use Bcc.
- The notice "Registration is open" was sent the same day with the owner's yes: 488 alerts.

Checks: see verification.md.

## T-042 - Messages between classmates - 2027-01-01

Status: verified locally. Owner: students of a school can message their class, make groups and write one to one in their grade; text only for now.

- From Grade 6 (owner). Only the same grade of the same school. No phone numbers, links or bad words; at most 500 letters.
- On a laptop Messages is a small window in the bottom corner of every student screen (owner); on a phone the sign beside the bell.
- A reported message is hidden at once. The school deletes it, keeps it, or stops that student for 7 days, and can turn messages off.
- Phones ring once per unread chat, never with the words, and not from 20:00 to 7:00.

Checks: see verification.md.

## T-043 - Following and messages without a school - 2027-01-01

Status: verified locally. Owner: independent students can follow each other and then text, like LinkedIn.

- "Anyone can text anyone" was narrowed to "both follow": nobody checks the age or identity of someone who joins alone.
- Grades 6-8, Grades 9-12 and bachelor are kept apart. No groups, phone numbers, links or names of other chat apps.
- A No is never told, and the same person cannot ask again. At most 20 new follows a day.
- Praavyo sees reports, can stop a student for 7 days, and can turn it all off.

Checks: see verification.md.

## T-044 - Students to follow as a list - 2027-01-01

Status: verified locally. Owner: it should be in a list, like on LinkedIn.

- Messages shows who followed, the chats, and then students to follow, each with a Follow button. On a wide laptop the Wall shows three of them too.
- Same grade first, then the newest; followed and not answered yet is last. At most 30; search finds the others.
- A student with a closed profile is asked to open it first.

Checks: see verification.md.

## T-045 - Share writing in Messages - 2027-01-01

Status: verified locally. Owner: students can share in Messages as well.

- Share on a piece of writing has "Send in Messages": one Send button for each chat and friend.
- The chat shows a card with the title and the writer. It opens the writing inside Praavyo.
- Only writing that others may read. Still no pictures, files or outside links.

Checks: see verification.md.

## T-046 - Search a student and follow - 2027-01-01

Status: verified locally. Owner: students need to search and follow.

- Search results have Follow, Follow back or Message beside each student one can follow. They stand first.
- Before anything is typed, the search screen shows students to follow.

Checks: see verification.md.

## T-047 - Three dots in Messages - 2027-01-01

Status: verified locally. Owner: three dots in Messages, with making a group behind them, and make it clear.

- On top of the list: a search box for chats and classmates, and three dots with "Make a group".
- No demo page this time: the owner does not need one for each change.

Checks: see verification.md.

## T-048 - Number of likes for everyone - 2027-01-01

Status: verified locally. Owner: let them see the count of likes as well.

- Under each piece: "12 likes: You, Asmita and others". It changes at once with a tap.
- How many read it stays with the writer. Likes give no points.

Checks: see verification.md.

## T-049 - ID to share, and easier search - 2027-01-01

Status: verified locally. Owner: show each student's ID on the profile, to share and to search, and make search easier.

- The Praavyo ID signs in, so it stays private. Profiles show a new short ID that only finds people.
- Search takes an ID, words of a name in any order, a grade, or words from the line under the name.
- On a phone the Wall has a search box on top.

Checks: see verification.md.

## T-050 - Connections, step 1: open profiles and search by ID - 2027-01-02

Status: verified locally. Owner: profiles open by default, and easy to find by ID ([plan](../product/connections-plan.md)).

- Every new student starts open to signed-in people (`openAtStart`, `openByDefault`), never on the internet. A card says so once, with a way to change it.
- Older profiles stay closed until the owner says yes: `scripts/database/open-student-profiles.mjs`. It leaves everyone who may have chosen, and can be undone.
- A parent's phone is not shown to organisers while only the default opened the profile.
- Search takes a part of an ID, and says when the profile behind a right ID is closed. The public search finds IDs too, and no longer needs public writing.
- Every student gets the ID when they open the Wall.

## T-051 - Connections, steps 2 and 3, for students without a school - 2027-01-02

Status: verified locally. Owner: leave students of a school as they are, and fix the rest: one place for following, numbers, Follow on the Wall, a calmer Wall.

- `/student/connections`: New, Followers, Following, Find; in the bottom bar in the place of Events, which is under More. Search and the answers left Messages and the menu.
- Following counts at once, in any grade. "Not now" keeps the follower. Remove, Block and Report (to Feedback, and Super Admin rings) are never told to the other one.
- Messages did not open wider: both follow, one level, from Grade 6.
- Numbers on every profile of a student without a school; signed-in people open the lists, where a closed profile is counted but not named.
- Wall: the writer's name opens the profile, Follow beside it; new writing (14 days) by followed people first. The search box left the phone's Wall and the profile card is small.
- New followers of one day are one alert; no ring from 20:00 to 7:00.
- `StudentTie` keeps one row for each two people; no row existed on the live site, so nothing was moved.

## T-058 - Software Requirements Specification (SRS) - 2027-01-02

- The owner asked for an SRS of Praavyo. New: `docs/product/SRS.md`, linked from `docs/README.md`. Documentation only; no app code changed.
- Written from the feature map, access rules, current code and the audit of 2027-01-01. Each feature is Working, Partly or Planned. Statuses come from reading the code, not from trying every feature on the live site.
- Later the same day the owner asked for very fast pages and a website that is always available. QU-11 (answer within 1 second, main part within 2.5 seconds on a 4G phone) and QU-12 (99.9% of each month) were added; the numbers were suggested by the assistant. Public pages measured within 0.7 seconds; signed-in pages, phones and availability are not measured.
- Not decided: number of users at one time.

## T-059 - Absent alert for parents and attendance for the whole school - 2027-01-02

- Parents get an alert, in their language, when the class teacher marks their child absent today. Once for each change; not when the parent already sent or agreed to an absence note; not for an earlier day filled in later. If the teacher corrects the mark to Present, the same families are told.
- School menu, Attendance: **Day** (each class, saved or not, totals, who is absent and how many school days in a row, Remind the class teacher once a day) and **Month report** (one class, each student, printable).
- No stored data was changed. Waiting, as the owner said: an accepted admission that becomes a student. Not built: attendance list and certificates of the free training; holidays other than Saturday.

## T-060 - Clear student screens and the attendance list of the free training - 2027-01-02

- The owner asked to look at Praavyo as a student of 10 to 14 years. Each student screen now has its own picture, colour, name and one short line on top; the same colours are in More (`lib/students/screenLooks.js`, `components/student/ScreenHead.js`).
- Wall: search is a sign on top, writing comes first, the profile card is small. My Profile up to Grade 9: one thing to do at a time, Add and Edit, the rest behind the three dots, CV and Talent Discovery folded under "For later". Empty screens say what to do next. Older students keep their profile page.
- Writing editor: only its own back arrow is left, the one that asks before unsaved words are lost. The count of letters shows only near the limit.
- Free training: Praavyo marks who came, day by day, from the first class (4 January). Certificates are not built.

## T-061 - Message on every student profile - 2027-01-02

- The owner asked for a message option inside every profile. Each open student profile now has Message, for every student who reads it. On the public page it asks to sign in first.
- Who may write to whom did not change (T-043, T-051). Where two students may not write, the button says why: `whyNotWrite` in `lib/chat/chatRules.js`; `startChat` still decides.
- On a profile, Following now stays visible beside Message. Teachers, schools and organisations have no Message button.

## T-062 - Search followers in Messages - 2027-01-02

- Students without a school had no search in Messages. Now they have it, and it also finds followers they cannot write to yet, with Follow back beside the name (`circleAlone`, `FollowersFound`). Without a search the followers stand in Connections only. Who may write to whom did not change.
