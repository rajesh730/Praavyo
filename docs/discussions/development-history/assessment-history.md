> Historical record: paths, counts, plans, and verification claims below describe their original date. Start with the [current documentation index](../../README.md) for today's setup and architecture.

# Praavyo CAS memory

Newest sections first. Where sections disagree, the newer one wins.

## External organiser password management - 2026-12-12

External organiser accounts now start with `password@123` when created directly
by a super admin or approved from an application. Organisers can change their
password from `/organizer/settings` through `POST /api/organizer/password`,
which requires the current password and a strong replacement. Super admins can
reset only `ORGANIZER` accounts from the Talent Organisers page through
`POST /api/admin/talent-organizers/[id]/password`; the reset sets
`password@123` and increments `User.authVersion`, revoking existing sessions.

The reset/change routes have focused authorization and behavior tests. Full
verification on 2026-12-12: **148 Jest suites / 1,162 tests passed**, lint
passed with zero errors and warnings, and the production build passed. The
default is intentionally predictable per owner instruction; organisers should
change it immediately after the first sign-in.

## Release-readiness check and external event registration - 2026-12-11

The external-organization event flow now requires an event date, supports an
optional registration deadline, and lets the owning organizer or a
`SUPER_ADMIN` close registration early. Registration automatically expires at
the end of the deadline day, or at the end of the event date when no earlier
deadline is set. Organizers can reopen only their own manual closure while both
dates are still active. UI labels distinguish open, closed, and expired states;
the server enforces the same rule for participation, parent registration, and
school approval requests. Closing or reopening is persisted before affected
school administrators are notified by Web Push.

Organizer events use a four-step submission flow and can target all Nepal,
province, district, municipality, or selected schools. Events remain pending
until super-admin approval, after which matching schools receive invitations.
The lifecycle was checked against synthetic music and AI/programming organizer
scenarios; no real external organization was contacted or modified.

Verification on 2026-12-11:

- `npm test`: **147 suites passed, 1,159 tests passed**.
- `npm run build`: passed, including `/api/events/[id]/registration` and the
  organizer event routes.
- Targeted ESLint for changed event, organizer, school, parent, and test files:
  passed.
- Full `npm run lint`: passed with zero errors and zero warnings. Legacy client
  data-loading effects now have narrow, documented rule exceptions where the
  React Compiler rule conflicts with intentional server-to-local-state hydration.
- Mobile browser check reached the unauthenticated role chooser for
  `/organizer/events`, showing `Club / organiser`. Authenticated multi-role
  click-through and real push-device permission testing still require staging
  credentials and devices.

Remaining release work is operational rather than a failing local build: run
authenticated role-by-role staging UAT, verify Web Push on real Android/iPhone
devices, and confirm Vercel production configuration (MongoDB, Redis, VAPID,
mail, domain and indexes). The repository still has longer-term architecture
backlog around route-boundary validation, pagination/analytics scale, and
merging duplicate Wall/Magazine surfaces; these are not blockers for the
external-event registration lifecycle itself.

## Internal Exam completed, CAS corrections, maps - 2026-11-18 to 2026-11-20 (read first)

Everything decided and built since the 2026-11-17 section. It replaces the
older "Internal Exam module (built 2026-11-03)" section wherever they differ
(access, full marks, pass %, "theory/internal split not built").

### Internal Exam: what it is now (Grades 1-10, school's own papers)
- **Screens (school):** `/school/internal-exam/` Mark Entry (`marks`),
  Attendance & Activities (`attendance`), Manage Exams (`exams`), Results
  (`results`), Published Results (`published-results`, print at
  `print/published`). Menu in `casNavigation.js` (`INTERNAL_NAV_LINKS`).
  **Teacher:** `/teacher/exams/internal` (Mark Entry only).
- **Code:** service `packages/cas/lib/internalExamService.js`; maths
  `packages/core/internalExamResult.js`; structure rules
  `packages/core/internalMarkScheme.js`; activities
  `packages/core/internalActivities.js`; card
  `packages/cas/components/report/InternalExamReport.js`, drawn from the same
  parts as the CAS card (`report/gradeSheet.js`, owner 11-19: "theme must be
  same"). Endpoints shared by both doors: `apps/pravyo/lib/exams/internalExamEndpoints.js`.
- **Models** (`packages/db/models/cas/`): `InternalExam` (one row per grade,
  see "school-wide exams"), `InternalExamMark` (theory + `internal{fieldId}` +
  absent + `revisions`), `InternalExamRecord` (attendance + `activityMarks`),
  `InternalExamReport` (frozen card), `InternalMarkScheme` (structure),
  `InternalActivitySet` (activity list). Teacher access comes from
  `TeacherTeachingAssignment` (Teachers page), see below.

### Launch lock: added 11-18, removed 11-20
- 11-18 the owner asked to lock Internal Exam ("not ready"): a Super Admin
  switch returned 423 from every internal route. **Commit 53c74df (11-20)
  removed it** (`PlatformSetting` field, settings switch and
  `InternalExamLocked` screen are gone). `lib/exams/internalExamLock.js` now
  only re-exports `handler` / `teacherHandler` under the old names
  (`internalExamHandler`, `internalExamTeacherHandler`). New internal routes
  still use those names.

### TH / INT marks structure (owner spec 11-19, Internal Exam only, CAS untouched)
- **One structure for the whole school** (every grade, every exam): owner
  "assessment will be global, we don't need filter there". Stored as one
  `InternalMarkScheme` with grade `SCHOOL_WIDE_GRADE` ('*'); an older per-grade
  record applies only until the school-wide one is saved. No per-subject overrides.
- Manage Exams > **Assessment**: the school types Full marks and TH; INT = Full
  minus TH (never typed); internal fields (Weekly Test, Assignment, any name,
  max 12) must add up to INT. No fields = one INT mark. Marks are typed against
  real full marks (no rescaling); INT = sum of fields; total = TH + INT,
  worked out on the server. Blank is never zero; `AB` = absent.
- Marks are stored by stable field id (`FIELD_ID_PATTERN`), never fixed columns.
- Saving a structure is refused while marks already entered would not fit (a
  removed field, or full marks lowered below a typed mark).
- **Publishing pins the structure** onto the exam (`InternalExam.markScheme`).
  Unpublishing switches back to the current structure when the marks fit;
  otherwise the exam keeps its pinned one and Manage Exams shows "Use current
  structure".
- **Grading** (owner 11-19): CAS bands 90% A+ 4.0 down to 35% D 1.6, below 35%
  = NG with grade point 0.0, which counts in the GPA (internal only; CAS's NG
  rule is untouched). TH, INT and final are each graded on their own
  percentage; grades are never averaged. Manage Exams > **Grading scale** shows
  the owner's 50-mark table (`gradeScaleForMarks(50)`) and the percentage
  scale, display only. No pass % anywhere.

### Attendance & extra activities (internal only)
- Activities are per school: the default eight (Discipline, Personal Hygiene,
  Class Work, Home Work, ECA, Art & Craft, Handwriting, Project /
  Presentation, each /10) until the school saves its own in Manage Exams >
  **Extra Activities** (add, remove, rename, change full marks). Marks are kept
  by activity id. Old text values ("9") still read. The card prints `9/10`.
- Lowering full marks below an entered mark in an unpublished exam is refused.
- CAS never shows attendance/activities (since 11-06); `casSupplementary`
  ECA fields are untouched.

### Editing and publishing rules
- **Unpublished = everything editable** (owner 11-19): marks, attendance,
  activities, structure. The old "activities saved once become read-only" rule
  was removed. Publishing is the only lock; unpublish (Manage Exams) deletes
  the cards and reopens everything.
- Publishing needs every mark entered or the student marked absent (whole grade).
- Mark corrections are audited (`InternalExamMark.revisions`, last 20).

### School-wide exams (owner 11-20)
- "If I create First Terminal Exam it should apply to every grade, like CAS."
  Creating an exam on any grade makes it for **every grade** in
  `SchoolConfig.grades`. Edit (name, term, issue date) and delete act on all
  grades. Both are refused while any grade's copy is published (the message
  names those grades).
- Stored as **one `InternalExam` row per grade, grouped by school + academic
  year + name (case-insensitive)**, because each grade still enters marks,
  publishes and locks on its own and every mark, record and card points at
  that grade's exam id. A grade added later gets the school's exams the first
  time its exam list opens (`syncGradeExams` in `listExams`, school admin only).
  Exams made per grade before this change were spread to every grade the same way.
- **Exam names are typed, not chosen (owner 11-20):** "keep the CAS exam and
  internal exam separate… I want to write my own". Internal exams no longer
  have a Term (the fixed First/Second/Third/Final list came from CAS's
  `casExamTerms.js`, which internal code no longer imports). The form has
  three fields like CAS's: **Exam name** (listed on every screen), **Report
  title** (`InternalExam.reportTitle`, the heading at the top of the card;
  empty = the exam name) and **Issue date**. All three are shared by every
  grade. Snapshot: `examTitle` = report title or name, plus `examName`. `InternalExam.term`
  is optional and kept only on older exams; the API accepts and ignores a
  `term` from an old open page. Published Results orders exams by creation
  date (`examCreatedAt`), not term. CAS terms are untouched.
- **Create from any Exam picker (owner 11-20):** the Exam dropdown on Mark
  Entry, Attendance & Activities and Results ends with "+ Create exam" for the
  school (not teachers). It opens `InternalExamCreateDialog` and then selects
  the new exam. The form fields live once in `components/InternalExamForm.js`,
  which Manage Exams uses too.

### Teachers enter internal marks for the subjects they teach (owner 11-20)
- **Source = the Teachers page, nothing else.** A `SUBJECT_TEACHER` row in
  `TeacherTeachingAssignment` (grade + subject) gives that teacher that
  subject in **every** internal exam of the grade, automatically, on both the
  Theory and Internal / Practical tabs. Nothing else opens marks; a
  class-teacher row alone opens nothing (`subjectTeacherRows` / `examAccess`
  in `internalExamService.js`; grades match case-insensitively).
- History: earlier the same day I built per-exam ticks in Manage Exams
  (`InternalExamTeacherAssignment`, like CAS's exam access). The owner
  rejected it: "for Grade 10 it's English, but from Manage Exams this teacher
  can be ticked for Nepali, and English is not shown on the dashboard, not
  appropriate". That model, its POST route and its cleanups were removed
  before any commit. A dev session may have written a few rows to the
  `internalexamteacherassignments` collection; nothing reads them.
- Manage Exams > **Teachers** on each exam row is now **read-only**
  (`InternalExamTeachersPanel.js`, `GET /api/cas/internal-exams/teachers` →
  `listExamTeachers`): each subject with its teachers from the Teachers page,
  a warning badge when a subject has none (then only the school enters it),
  and a link to the Teachers page (`/school/dashboard?tab=teachers`).
- Teacher: grades = `teacherGradeScope().internal` (subject-teacher grades
  only); exams = every unpublished exam of those grades; sheet = only their
  subjects (other marks never sent); another subject returns 403 ("You are
  not assigned to enter Mathematics marks"). Removing the subject on the
  Teachers page removes access at once; marks stay.
- Marks are the same records (one service, two doors). Every save publishes
  `CAS_ASSESSMENT_CHANGED` on `cas-assessment:<school>`, so open school and
  teacher screens re-fetch live. `publishCasChange` covers teacher paths
  (`/api/teacher/exams/`) too.
- Teacher dashboard > Exams: the Internal Exam card shows "N subjects open for
  marks" = subjects taught × unpublished exams of that grade in the active
  year (`internalOpen` from `/api/teacher/workspace`).
- CAS is unchanged: CAS mark entry still uses its own per-exam "Exam access"
  (`CasExamTeacherAssignment`).

### Teacher dashboard has no Results tab (owner 11-20)
- "Remove this result from the teacher section": the teacher's **Results**
  tab is gone (nav entry in `TEACHER_NAV_LINKS`, `ResultsTab.js` deleted,
  `?tab=results` now opens Overview). Overview lost its "Published Results"
  number card and "Latest published results" list. `/api/teacher/workspace`
  no longer reads or sends published cards (`publishedResults` removed); it
  still checks CAS publication so "Open for marks" hides locked exams.
  Teachers keep Student Progress in the CAS workspace.
- Phone-only spacing fixes the same day: internal mark sheet pins only the
  Student column below `sm` and shortens long names; Exams cards tighter;
  filter-bar buttons side by side on phones.

### Shared screen pieces (11-19/11-20)
- `ui/StudentSearchBox.js`: one box to pick or type a student (name, roll).
- Mark entry student status everywhere: green = all marks entered, yellow =
  some, red = none, with counts as filter chips.
- Sections show only when `SchoolConfig.gradeSections` lists them for the grade.
  Enrollments carry stale sections ("A" on Green Villege Grade 1), so never
  print `enrollment.section` raw. Identity on cards is read live (`casBranding`).

### CAS changes in the same days
- **CAS card columns (owner 11-20, "last and final change"):** the Classic
  card's subject table no longer prints **Outcomes Assessed** or
  **Achievement**. It is S/N, Subjects, Credit Hour, Grade Point, Grade,
  Remarks; the Overall row is credit hours + GPA + Average Grade. The data
  stays in the snapshot. Absent subjects still read "Not attended exam" in
  Remarks. Nothing else on the card changed (`report/ClassicReport.js`).
- **Scores editable until publish (owner 11-18).** "What if a teacher enters
  marks by mistake": a changed regular score is a correction (old value kept
  in the attempt's `revisions`). Clearing the regular score clears the outcome;
  clearing extra support removes every reassessment. Cleared attempts move to
  `CasAssessment.removedAttempts` with who and when. A regular 4 cannot carry
  extra support (409). `acceptedLevel` may be null after a clear. The
  published-exam lock is unchanged.
- CAS student dropdown shows green/yellow/red per student over every theme of
  the chosen exam (`markProgress {assessed,total}` from `/students?exam=`).
- AssessmentBook semantic buttons (11-19).

### Rest of the platform, 11-17 to 11-19
- **School map (11-18):** Settings > Contact & Location takes Google Maps
  "Embed a map" code or link. Only a checked `https://www.google.com/maps/embed`
  URL is stored (`User.schoolMapEmbedUrl`, rules in `lib/googleMapEmbed.js`,
  field `components/settings/SchoolMapField.js`) and shown on `/schools/[id]`.
  CSP gained `frame-src https://www.google.com`.
- **Stay inside the dashboard (tightened 11-19):** the school Trainings card
  had a "Public page" link; removed. Rule: no dashboard link to `/trainings`,
  `/events`, `/schools`, `/students`, `/writings`, `/magazines`, `/notices`
  and no `target="_blank"` to them. Share with `PublicShareButton` ("Copy
  public link"). `lib/dashboardLinks.js` maps every public path to the role's
  dashboard; `proxy.js` redirects other arrivals.
- **Certificates (11-17):** fonts are local woff2 via `next/font/local`
  (`components/certificates/fonts/`); `next/font/google` crashed certificate
  pages in dev. Public certificate page bug fixed (`lib/certificates.js`).
- **Deploys:** Vercel Hobby blocked every push while the repo was private
  (11-17/18; live stayed on 38ef501). The repo is now public. Blocked
  deployments never rerun, and empty commits are skipped ("Not affected").

### Dev-server traps seen again
- 11-20: `CLIENT_FETCH_ERROR … "<!DOCTYPE" is not valid JSON` = every `/api`
  route 404. Cause: a production build in `apps/pravyo/.next` (from 11-19
  16:05) next to the dev files. Fix: stop `npm run dev`, delete
  `apps/pravyo/.next`, start again. Never run `next build` in this checkout
  while the owner's dev server may run.
- New models or fields need a dev-server restart before they show.

### Tests (11-20)
- `npm test` (packages/cas) 129 pass with
  `CAS_TEST_MONGOD="C:/Program Files/MongoDB/Server/6.0/bin/mongod.exe"`
  (integration included; without it the DB tests are skipped). `npm run
  test:pravyo` 864 pass. `internalExam.integration.test.mjs` covers the full
  flow, school-wide exams, typed names and report titles, and subject-teacher
  access (theory and internal).

### Open questions for the owner
- Combine terminal exams into a final result? (Still not built.)
- TH pass rule (fail a subject on a low theory mark even if the total passes)?
- Should a class teacher read the whole grade's internal marks again (removed 11-20)?

## Students, parents, teachers and IEMIS - 2026-11-04 to 2026-11-17 (read first)

Everything decided and built since the 2026-11-03 section. Owner = the person
running live Praavyo; they want clean, single-source designs and say so often.

### Rules carried over from 2026-11-04 .. 11-13 (not written here before)
- **Whole-grade CAS publishing (11-13):** a CAS result publishes for the whole
  grade at once, never per student. Missing marks are listed; "Publish anyway"
  applies the exam's missing-marks rule (`CasExam.missingWork`: ABSENT or a
  default level). One path: `publishGradeResults` in `casReportService.js`.
- **Published = locked** (11-10) and **unpublish deletes cards** (Manage Exams).
  The CAS save lock (`isPublishedForExam`) entered the code on 11-13; saves made
  before that could still touch published exams (see "Data findings").
- **Current exam (11-10):** `CasExam.isCurrent`, set in Manage Exams; every CAS
  exam picker falls back to it.
- **No public pages once signed in (11-13, tightened 11-19):** a signed-in
  person never sees the public site, not even in a viewer. Every public page
  maps to the same service in the role's dashboard
  (`dashboardHrefForPublicPath` in `lib/dashboardLinks.js`): clicks via
  `DashboardLinkProvider`, any other arrival via `proxy.js` redirects. Only
  certificates and `/verify` (documents) open in the viewer, `embed=1`, with
  no public navigation. Dashboard screens share public pages with "Copy public
  link" (`PublicShareButton`), never open them.
- **Trainings (11-06):** Platform Events = Competitions + Trainings; per-school
  attendance, certificates for students or teachers (`lib/trainings.js`).
- **Media reads never delete (11-04, 11-06):** the stale old-domain deployment
  wiped logos via a reconcile step; read routes must have no side effects.
- **BS dates are fully Nepali (11-06):** `packages/core/nepaliDate.js`.
- **Theme library sync (11-04):** new library subjects reach schools
  automatically when they open CAS (`syncDefaultCurriculum`).

### Student writing editor (student dashboard)
- Order: Send to (School wall / School magazine) first, then title. The type
  dropdown (Blog, Poem...) shows only for the School wall; a magazine piece is
  labelled "For the magazine" on its card.
- One row: Add a photo, Add Cover Image, Add Tags; thumbnails above it with
  remove buttons; the write box is 340px tall. The "Creative Writing Studio"
  hero and the "Writing Workflow" cards were removed (slim "Writing" header +
  New Writing button).
- `ImageUploadField` gained `hint` (null hides the WebP note) and
  `buttonClassName`. Cover + photo upload/save/edit/delete verified end to end.

### Student sign-in and passwords
- Students sign in with **IEMIS number + password** (`/student/login` sends
  `loginScope: "student"`; `findStudentForLogin` in
  `packages/auth/authOptions.js`). The old username still works as a temporary
  fallback the owner will switch off later (delete one branch).
- Every student starts with **`password@123`** (`DEFAULT_STUDENT_PASSWORD`,
  `lib/passwordGenerator.js`): registration (single, bulk, CSV), school reset
  and fix-credentials. On 2026-11-17 **all 336 existing students were reset** to
  it at the owner's request. Students change it at **/student/account**
  (`POST /api/student/password`, matched by student id only). Editing a
  student's name no longer resets their password.

### IEMIS is the identity (see apps/pravyo/docs/IEMIS_IDENTITY.md)
- Student IEMIS (unique platform-wide, follows the student) and school IEMIS
  (`SchoolConfig.iemisNumber`) are the identity used everywhere.
- One module: `packages/db/iemisFormat.js` (pure rules, browser-safe, re-exported
  as `@/lib/iemis`) and `packages/db/iemis.js` (lookups, `syncStudentIemisOnLinks`).
- `ParentStudentLink.studentIemisNumber` and `StudentTransfer`
  `studentIemisNumber` / `fromSchoolIemisNumber` / `toSchoolIemisNumber` are
  filled by model pre-save hooks. Backfill
  `apps/pravyo/scripts/backfill-iemis-identity.mjs` was **applied 2026-11-17**
  (367 links filled; Green Villege's 139 links stay empty because its students
  have no IEMIS). Guardian roster, transfer lists and the parent's school
  picker show and search by IEMIS.
- Scripts that load models must connect with `{ autoIndex: false }`: one test
  script without it created the index `parentstudentlinks.studentIemisNumber_1`
  on production (harmless, non-unique, declared by the schema; kept).

### Parents
- One `Parent` account can hold any number of children at any schools
  (`ParentStudentLink` per child; school read from the child). Today a second
  school links an existing parent only when phone/email AND exact name match at
  registration, or when staff use "Existing guardian" with the Parent ID.
  Proposed, not built: Parent ID field at student registration, phone
  normalisation, "same parent?" prompt, merge tool, "My children" overview.
- **Parent IDs are unique across all schools:** unique index `parentId_1` (now
  also created by `npm run db:ensure-indexes`, which previously skipped
  Parent, ParentStudentLink and StudentTransfer); Parent ID sign-in refuses if
  two rows ever match; every parent creation/rotation goes through
  `createParentWithUniqueId` / `saveParentWithUniqueId`
  (`packages/db/parentIdentity.js`), which retry on a same-instant ID clash.

### Teachers: their own area and API (owner: "teacher gives marks from their own API")
- Flow: teacher dashboard **Exams** (chooser) -> CAS `/teacher/exams/cas`
  (+ `/progress`) or Internal Exam `/teacher/exams/internal`, in the full-screen
  workspace like the school's; menus link CAS <-> Internal Exam
  (`TEACHER_CAS_NAV_LINKS`, `TEACHER_INTERNAL_NAV_LINKS`). The old in-dashboard
  CAS list (`?tab=assessment`, AssessmentTab) is gone; that URL maps to Exams.
- Two doors, one set of rules: school API `/api/cas/*` (casRoute `handler`,
  SCHOOL_ADMIN only) and teacher API `/api/teacher/exams/*` (`teacherHandler`,
  TEACHER only) serve the same endpoint definitions in
  `apps/pravyo/lib/exams/casEndpoints.js` / `internalExamEndpoints.js`, so a
  teacher's marks are the records the school, results and cards read. Screens
  use `useCas().api` (CasLayout `audience="teacher"`), never a literal path.
- Teacher filters: only their grades (context `teacherGrades`), only exams
  opened to them **and not yet published** (CAS and internal), only subjects
  opened to them in the chosen exam. Teacher assignments have no section field.
  *(Internal exams: subject teachers from the Teachers page, every exam of the grade, since 2026-11-20; see above.)*
- Teachers are kept out of `/school/*` (`lib/teacherAreaRoutes.js` + proxy +
  school CAS/internal layouts) except `/school/events/*` and `/school/messages`.
  The student-summary API now limits teachers to grades they teach.
- Overview "Open for mark entry": an exam counts as published for a grade as
  soon as any card for it is published (whole-grade publishing).

### Transfer out to a school not on Praavyo (2026-11-17)
- Students -> row action **Transfer out** (`TransferOutDialog`,
  `POST/DELETE /api/students/[id]/transfer-out`, rules in
  `lib/studentTransferOut.js`). Needs the new school's name; IEMIS, address,
  date, TC number and reason are optional.
- Effect: status **TRANSFERRED_OUT** (`packages/db/studentStatus.js`; details in
  `Student.transferOut`), current enrollment closed as TRANSFERRED (roll
  freed), off every roster, class list, exam, notice and sign-in, writing off
  the school walls, record read-only for the school (edit, reset, status and
  delete refused). Guardians keep view-only access (notices, messages, events
  and consent switched off on their links). A COMPLETED `StudentTransfer` with
  `externalSchool` shows in Student Transfer history. "Undo transfer" reverses
  a mistake (reopens the same enrollment, restores guardian defaults, marks the
  transfer CANCELLED). Shared `OFF_ROSTER_STATUSES` replaced seven copies of
  the "not on roster" list. Verified end to end on test student Aarav.
- Not covered yet: the transferred student cannot sign in to their portfolio;
  a Praavyo school registering them later hits the IEMIS-taken message
  (re-admission by IEMIS would be the next step).

### Student Progress / extra support
- Extra support = REASSESSMENT attempt; Accepted = best attempt. Live audit
  2026-11-17: 0 integrity issues in 8,684 Green Villege records (433 with
  extra support); published cards match live marks on 4,568 of 4,570 outcomes.
- Bug fixed: an outcome with several records (1,664 Grade 3 records predate
  exams; 1,638 outcomes also have First Terminal records, 864 differ) showed
  whichever record came last. `pickProgressRecords` (casSheetService) now
  prefers the theme's assigned exam, then the newest exam record, then the
  pre-exam record.
- Teachers, parents and students see Student Progress from published results
  only; the school sees live marks.

### Data findings needing an owner decision
- Green Villege Grade 3 First Terminal: a published card (2026-10-12) shows
  level 3 on two English outcomes that got an extra-support 4 on 2026-11-10
  (before the lock existed). Unpublish + republish that exam to refresh it.
- Green Villege and Mothers Tongue have no school IEMIS; Green Villege's 148
  students have no student IEMIS.

### Dev-server notes
- Models now drop a stale cached copy on hot reload when the schema changed
  (Student, ParentStudentLink, StudentTransfer). If a model change still seems
  ignored, restart `npm run dev`.
- On Windows the Next child process can outlive the parent; stop the process
  listening on port 3000 to really stop a server.

### Open questions for the owner
- Section-level teacher assignment (Grade 3 Section A only)?
- Should teachers see their own unpublished marks in Student Progress?
- When to switch off the student username fallback?
- Which multi-child parent features to build first?

## Exams = CAS + Internal Exam, result rules - 2026-11-03 (read first)

Owner decisions made over one long session. Supersedes anything older about
report formats, unpublishing and the Grades 6–10 gap.

### Two result tracks
- **CAS** — the government continuous assessment, **Grades 1–5 only**, by
  theme and learning outcome, exactly as before. Calculation unchanged (demo
  PDF rules, `packages/cas/lib/casResultSheet.js`).
- **Internal Exam** — the school's own written papers, **Grades 1–10**, plain
  marks per student per subject.
- Grades 1–5 therefore get **two report cards a term**; Grades 6–10 get one.
  The two publish **separately** (neither waits for the other); parents see
  both under Student Result, labelled "CAS" / "Internal exam".
- School sidebar item "CAS" was renamed **Exams** → `/school/exams`, a chooser
  page with two cards (CAS → `/school/cas/assessment`, Internal Exam →
  `/school/internal-exam/marks`). Both workspaces share the CAS shell
  (`CasLayout`, prop `area="cas" | "internal"`) and link to each other in the
  sidebar. Teachers see CAS Assessment + Internal Exam mark entry only; their
  dashboard Assessment tab has an "Internal exam marks" card.
- In the CAS area `school.grades` is filtered through `usesResultSheet`
  (Grades 1–5) inside `CasLayout`, so every CAS dropdown hides 6–10. The super
  admin's theme library keeps its own grade list.

### Report formats (owner's naming wins over the code's old names)
- The owner calls the blue-header outcome sheet **Classic** and the grade
  sheet with Attendance/Extra Activities "modern". The code had these
  inverted (`CLASSIC` used to render `ModernReport.js`).
- Now `components/report/ReportCard.js` **always** renders `ClassicReport.js`
  for every CAS card, ignoring the stored `format`, on every screen, print
  route and the parent/student portal. No format dropdown anywhere
  (Student Result, Published Results). `ModernReport.js` is unused by CAS.
  The Classic sheet has **no Attendance / Extra Activities section** — the
  data is still saved; owner was asked whether to add it back (open).
- The **Modern** card is the internal exam's own:
  `components/report/InternalExamReport.js`.
- Classic card layout changes: signatures (Class Teacher, Principal,
  **Issue Date**) sit at the foot of the A4 page (`cas-a4-fit` +
  `cas-a4-foot`); the long "Achievement levels run from 1 to 4…" note, the
  credit-hour note and "Published report. Figures are fixed…" were removed.
  Only an unpublished preview still says "DRAFT — not published".

### Report-card data comes from the database at read time
`packages/cas/lib/casBranding.js` (`loadReportBranding` / `withBranding`)
attaches, whenever any CAS or internal card is read:
- `logoUrl` — Public Profile school logo (`schoolshowcaseprofiles.coverImageUrl`);
- `reportImageUrl` — Settings → Report card images (`SchoolConfig.reportCardImageUrl`);
- `principalName` — school account (`User.principalName`), live; the snapshot
  copy is only a fallback;
- `classTeachers` — `{ grade: names }` from `TeacherTeachingAssignment`
  `CLASS_TEACHER` rows, only teachers with an ACTIVE membership.
So changing the logo, principal or class teacher shows on every card without
republishing. Internal-exam remark is derived from the result (grade band's
words if passed, else "Needs improvement in: <subjects>"), not fixed text.

### Issue date
- Set per exam in **Manage Exams** (CAS: `CasExam.issueDate`; internal:
  `InternalExam.issueDate`). The Classic card labels it "Issue Date".
- `updateExam` in `casExamService.js` now also rewrites
  `snapshot.issueDate` on every CasReport of that exam (published included),
  so a later change reaches existing cards. Whole-year (exam-less) cards take
  the latest exam's date at generation and only change when regenerated.

### Publishing and unpublishing CAS results (owner rule)
- **Published = locked (owner rule, 2026-11-10).** Once a student's card for
  an exam is PUBLISHED, nobody (teacher or school) can change that student's
  marks for that exam: `saveSheet` refuses with 409 and `loadStudentSheet`
  returns `locked: true` (`isPublishedForExam` in `casSheetService.js`).
  Adding/removing a theme on a published exam is refused too. Legacy
  whole-year cards (`exam: null`) do NOT lock. To correct a published result:
  the school unpublishes the exam in Manage Exams, edits, and publishes again.
- **Publish / Unpublish live in Manage Exams** (since 2026-11-10), per exam
  for the selected grade: `GET|POST /api/cas/results/exam-publishing`
  (`loadExamPublishing` / `changeExamPublishing`). Publishing there uses
  Student Result's default scope (exam, all its themes for the grade, CLASSIC)
  through `publishGradeResults`, so both screens build identical cards.
  Student Result still publishes ticked students; it has no unpublish.
  Internal exams: Publish / Unpublish buttons on their Manage Exams too (the
  Results screen keeps its own). The teacher dashboard shows each exam as
  Published · locked / partly published, with "View marks" instead of
  "Enter marks" when locked.
- Published Results no longer has an Unpublish button (removed 2026-11-05).
- **Unpublish = delete.** `unpublishExamResults` (`casReportService.js`, route
  `POST /api/cas/results/unpublish` with `{ academicYear, grade, exam }`)
  deletes every CasReport for school + year + grade + exam (any status) and
  the `UserNotification`s pointing at them. Nothing is kept as DRAFT; the
  assessments remain, so the school simply publishes that exam again from
  Student Result to rebuild the cards. Owner's reason: kept drafts are an
  extra burden on the database.
- Old behaviour left DRAFT rows behind from earlier unpublishes; they were NOT
  cleaned from production (would need the owner's go-ahead).

### Internal Exam module (built 2026-11-03)
*Superseded in part by the 2026-11-18..20 section: TH/INT structure, no pass %,
school-wide exams, and teacher access from Teachers-page subject teachers only (class teachers no longer read the grade).*
- Models (`packages/db/models/cas/`): `InternalExam` (school, academicYear,
  grade, term FIRST/SECOND/THIRD/FINAL, name, `fullMarks` default for every
  subject, `subjectFullMarks` overrides, `passPercent` default 35, issueDate,
  publishedAt), `InternalExamMark` (exam + student + subject unique; `marks`
  or `absent`), `InternalExamReport` (frozen snapshot per student).
- Service `packages/cas/lib/internalExamService.js`; routes under
  `/api/cas/internal-exams` (list/create/update/delete, `sheet`, `marks`,
  `cards`, `publish` with `{ exam, publish: true|false }`).
- Maths `packages/core/internalExamResult.js`: subject % = marks ÷ full marks,
  so out-of-50 and out-of-100 grade on one scale; same `GRADE_BANDS` as CAS;
  absent = 0 and fails; GPA by credit hours, or equal weights when the grade
  has no credit hours at all. Tests `packages/cas/tests/internalExamResult.test.mjs`.
- Screens: Manage Exams, Mark Entry (grid student × subject, `AB` = absent,
  Enter moves down, live total/%/GPA/grade, per-subject entered/expected),
  Results (preview cards → Publish; publish blocked until every mark is
  entered; publishing locks marks; Unpublish deletes the cards and unlocks).
- Access: school admin edits everything; a teacher edits only subjects they
  hold as `SUBJECT_TEACHER` on the Teachers page; a `CLASS_TEACHER` reads the
  grade's grid. Subjects come from the subject register (`CasSubject`,
  examined, active); optional subjects only for assigned students.
- Not built (owner: later): theory / practical / internal-assessment split,
  combining terminals into a final result, guardian notification on publish.

### Student Progress for teachers and parents (owner rule)
- Everyone sees CAS progress, but only their own students
  (`packages/cas/lib/casProgressAccess.js`):
  - school admin: every Grades 1–5 student and subject;
  - teacher: only grades they teach — `CLASS_TEACHER` (Teachers page) sees
    every subject of the grade, a subject teacher (`SUBJECT_TEACHER` or a CAS
    exam assignment) only their subjects; enforced on the server in
    `loadStudentSubjectProgress` (`assertProgressAccess`), and the screen's
    dropdowns come from `GET /api/cas/progress/options`;
  - parent: only their own linked child (`requireParentChild`, portfolio
    permission) via `GET /api/parent/progress` → `loadChildProgress`, which
    returns each subject the child takes, theme achievement and the level per
    outcome — nothing internal (no remarks, attempts or dates).
- Teachers reach Student Progress from the CAS sidebar and a card on their
  dashboard Assessment tab. Parents reach it from the Learning tab:
  "Results | Progress" switch (`/parent/learning/cas`, `/parent/learning/progress`).
- Progress is live (updates as teachers assess) and Grades 1–5 only; a
  Grades 6–10 child sees a note pointing to Results.

### IEMIS numbers are compulsory (owner rule)
- **School:** registers with its government IEMIS number — field "School
  IEMIS Registration Number *" on `/register` (replaced the unused
  "Registration Number" field) → `SchoolConfig.iemisNumber`. Compulsory and
  unique across schools; Settings can change but never clear a saved one.
- **Schools registered before the rule:** a pop-up on the dashboard
  (`components/school/IemisReminder.js`, mounted in `DashboardLayout` for
  SCHOOL_ADMIN) asks for the number; "Later" hides it for the browser session
  (sessionStorage) and it returns on the next visit until saved. Saves via
  `PATCH /api/school/settings/iemis`. Settings keeps the field, and a school
  with no number yet can still save its other settings ("add it later").
- **Student:** "Student IEMIS Number *" on single registration, the CSV
  import (`IEMISNumber*` column) and the edit form. Compulsory and **unique
  across the whole platform** (it follows the student between schools); the
  same number twice in one import file is refused.
- One server rule for all paths: `apps/pravyo/lib/iemisRegistry.js`
  (`checkStudentIemis`, `checkSchoolIemis`; format in `lib/iemis.js`:
  letters, digits, hyphens, ≤ 50). Applied in `/api/register`,
  `/api/school/settings`, `/api/students` (bulk + single),
  `/api/students/register`, `/api/students/bulk-register`, `/api/students/[id]`.
- Uniqueness is checked in the app, not by a database index (no index was
  created on the live database).
- Live data on 2026-11-03: 3 schools, 148 students, **none** had an IEMIS
  number. Existing records keep working (logins, results); a student must get
  a number before their record can be edited again.
- **Report cards** (CAS Classic and internal exam) always print "Student IEMIS
  No." and "School IEMIS No.", read live via `withBranding`
  (`schoolIemis`, `studentIemis`), so numbers entered later appear on cards
  made earlier; "—" until entered.

### Tejaswee Pathshala roster imported (production, 2026-11-03)
- Owner's request. Source: government IEMIS "Control List Report" sheets
  `grade 1.xlsx` … `grade 5.xlsx` (repo root). Script
  `scripts/import-tejaswee-students.mjs` (`--dry-run` / `--apply`; refuses if
  the school already has students or any IEMIS number is taken).
- Written: school IEMIS **26011002772**; **188 students** (G1 42, G2 41,
  G3 40, G4 40, G5 25) enrolled in year 2026-27 (2083), roll number = S.N. of
  the sheet (alphabetical), student IEMIS = sheet "Student Id", gender, DOB
  (B.S. → A.D.), username `firstname.gN.roll`, random password; no section,
  no registration number (not in the sheets). **367 guardians**: father as
  primary (184), mother as second guardian (183), view + notices only, no
  Parent Access Card issued, no contacts. Five students had no parent names
  in the sheet (Reyansh Awal G2, Aayan Giri G3, Pratik Karki G3, Anushka
  Kumari G5; Amit Kumar Jaiswal G4 has no mother).
- Siblings were NOT merged into one guardian (no phone numbers to match on;
  same rule as `lib/guardianLinking.js`).
- Student passwords were given to the owner once in a credentials CSV (not
  in the repo). Tejaswee's CAS subjects exist for Grades 1–3 only (library);
  Grades 4–5 need subjects before CAS or internal exams can run there.

### Smaller fixes the same day
- CAS filter rows always show **Section** (disabled "No sections" when the
  grade has none) on Assessment, Attendance/Extra Activities and Student
  Progress, so every grade's row looks the same.
- `useCasQuery` (`lib/client/useCas.js`) keeps showing the current data while
  the same URL reloads (`loading` = first load only, new `refreshing` flag).
  Fixes Manage Exams' theme panel collapsing on every tick (a reload swapped
  the list for a spinner). Internal Mark Entry swaps in the saved sheet
  before clearing drafts.
- Teacher Login Card QR now signs the teacher in by itself
  (`packages/auth/teacherCardToken.js`, HMAC of teacher id + `cardVersion`
  with NEXTAUTH_SECRET; teachers at several schools get a username-only card).
  "Reset password" sets `password@123` and bumps `cardVersion` (old cards stop
  working). Teachers change their password on My Profile.
- Green Villege's logo field is empty (latest SCHOOL_LOGO asset, uploaded
  2026-11-01 09:04, was marked DELETED at 11:41 the same day). Note:
  `app/api/media/r2/[id]` auto-clears a logo when storage reports the file
  missing, without revalidating the public page — a cached public profile can
  still show a logo the database no longer has. Cause not confirmed.

### Tests
- `packages/cas` unit tests: 72 pass. Integration tests need
  `CAS_TEST_MONGOD="C:/Program Files/MongoDB/Server/6.0/bin/mongod.exe"`;
  2 of 13 fail **before and independent of these changes** — their fixtures
  assess without an exam, which the app now requires ("Exam unavailable",
  NOT_ASSESSED). The preview/unpublish test was updated to the new
  exam-wide delete behaviour but cannot reach those lines until its fixture
  creates an exam first.

## Project scope and phases - 2026-11-01 (read first)

- **Phase 1 — Grades 1–5 (built).** CAS = curriculum (subjects → themes →
  learning outcomes), exams, assessment, results, report cards for Grades 1–5.
- **Phase 2 — Grades 6–10 (not built).** A different exam and assessment
  process. Do not stretch Grades 1–5 logic (theme library, result calculation,
  report formats) over Grades 6–10; wait for the agreed Phase 2 design.
  *(2026-11-03: Grades 6–10 now get results through the Internal Exam — see
  the section above. CAS itself stays Grades 1–5.)*
- Live at https://www.praavyo.com (formerly pravyo.infobytesnepal.com). One
  Next.js app at `apps/pravyo`; CAS domain code in `packages/cas`, shared
  models in `packages/db`, shared helpers in `packages/core`.

## Default curriculum for every school - 2026-11-01

- **One global default, one local copy per school.** The super admin maintains
  the default library at `/admin/theme-library` (stored under the reserved
  school id `LIBRARY_SCHOOL_ID` in `packages/core/themeLibrary.js`; editor is
  limited to `LIBRARY_GRADES` = Grades 1–5). Today it holds Grades 1–3 (English,
  Mathematics, Nepali, Our Surroundings); Grades 4–5 are still to be entered.
- **Provisioning.** `provisionDefaultCurriculum` in
  `packages/cas/lib/casLibraryService.js` copies every library subject the
  school has not received yet — subject, credit hours, all themes and outcomes —
  linked via `CasSubject.librarySubject`, each theme carrying
  `sourceThemeKey`/`sourceHash`. Runs automatically when a super admin first
  approves a school (`apps/pravyo/app/api/schools/[id]/status/route.js`).
- **Each library subject reaches a school at most once.** Received ids are kept
  in `User.casDefaultSubjects` (school account). So a subject the school deletes
  never returns, and Grades 4–5 added later still reach earlier schools.
- **School's choice afterwards.** Copies are local: edits, archiving and
  deletion affect only that school. Library changes appear as "Update
  available" and are applied only if the school chooses. A grade the school set
  up with its own subjects (e.g. Green Villege Grades 1–3, the library's source)
  is skipped entirely. Library grades outside 1–5 are never copied.
- **After adding a grade to the library** (e.g. Grade 4 finished), run
  `npm run provision:curriculum -- --dry-run`, then `-- --apply`, to deliver it
  to already-approved schools. Safe to re-run.
- Tests: `packages/cas/tests/casLibrary.integration.test.mjs` (run with
  `CAS_TEST_MONGOD="C:/Program Files/MongoDB/Server/6.0/bin/mongod.exe"`).
- **Applied on production 2026-11-01** (owner's request): Mothers Tongue
  Secondary School and Tejaswee Pathshala each received 12 subjects, 115
  themes, 1,439 outcomes (Grades 1–3), all linked to the library and recorded
  in `User.casDefaultSubjects`. Green Villege Secondary School (the library's
  source, own Grades 1–3 + Grade 10) was skipped and unchanged. A re-run
  copies nothing.
- The approval hook only works once the code is deployed. A school approved
  before that deploy gets its copy from the next
  `npm run provision:curriculum -- --apply`.
- Is giving the default to every school a problem? No: copies are per school,
  schools with their own setup are skipped, edits stay local, and updates are
  opt-in. The cost is about 1,440 outcome rows per school for Grades 1–3.

## UI refresh and visible rebrand - 2026-10-13

- Product-facing branding is now **Praavyo**. The change is intentionally
  limited to visible text, metadata, PWA naming, accessibility labels,
  certificates, public pages, auth surfaces, parent surfaces and the CAS
  navigation. Legacy identifiers, package names, file names, imports, API
  routes, database values and environment keys remain `pravyo` where they are
  part of the application's technical contract.
- The old 4,179-line global CSS cascade and the unused legacy
  `packages/ui/theme.css` have been removed. `apps/pravyo/app/globals.css` is
  the rebuilt Tailwind v4 foundation, using Plus Jakarta Sans (with Noto Sans
  Devanagari fallback), school-focused surfaces, navigation, forms, status
  states, tables, modal/focus treatment and responsive breakpoints. It includes
  a narrow mapping for named legacy Tailwind colour utilities while components
  are migrated, so older route markup receives the new palette without any
  logic or behavioural change.
- `components/parent/ParentDesign.module.css` was also rebuilt so the parent
  experience is a calmer, short-path workspace rather than an inherited
  dashboard-card treatment. `app/cas.css` keeps its A4/print rules because
  report-card pagination and paper output are functional requirements.
- `apps/pravyo/components/brand/PravyoLogo.js` now presents the existing icon
  alongside the visible Praavyo wordmark for wordmark/lockup variants. The
  CAS sidebar has matching visible Praavyo CAS and Back to Praavyo labels.
  The image files and component identifiers retain their old names to avoid
  breaking imports.
- Read-only visual verification on the authenticated local CAS Student Result
  screen confirmed the refreshed sidebar, active navigation, filters, cards,
  page heading, controls and Praavyo labels render correctly. No school data
  was submitted or modified.
- Verification after the replacement: the authenticated local CAS Curriculum
  workspace rendered after hot reload, its navigation/controls/table remained
  present, `npm test` passes 66/66, the changed web files pass focused ESLint,
  and `npm run build` completes successfully for all 131 generated routes.
  Repository-wide `npm run lint --workspace @pravyo/web` still fails with 58
  pre-existing React hooks/ref errors across unrelated screens (plus five
  load-test warnings); it is not a clean project-wide lint baseline.

## Published Results workspace - 2026-10-13

This is the current source of truth for the school-side published-results
experience. It deliberately separates preparing a result from reviewing report
cards that are already visible to students and guardians.

- CAS now has a `Published Results` sidebar item in
  `packages/cas/components/navigation/casNavigation.js`, routed by
  `apps/pravyo/app/school/cas/published-results/page.js` to
  `packages/cas/components/PublishedResultsPage.js`.
- `Student Result` remains the preparation/publication workspace. The old
  embedded published-history control is not rendered; the legacy JSX is still
  behind `false &&` in `StudentResultPage.js` and should be deleted, not
  re-enabled, when that file is next cleaned up.
- Published Results renders the actual stored `ReportCard` documents directly
  below its filters. It is intentionally not a table of links. A filtered set
  can be printed with `window.print()`; controls, filter summary and optional
  theme summaries use `cas-print-hide`, so the printed output is the official
  report cards only.
- Available filters are academic year, grade, section, exam, report format,
  and student name / roll number / result-title search. `Show assessed themes`
  is off by default. When enabled it displays the `snapshot.selectedThemes`
  saved at publication above each card; it never derives themes from the live
  curriculum, which could have changed after publication.
- The list API is still `/api/cas/reports`, but its GET handler now requires a
  `SCHOOL_ADMIN` and accepts `status`, `section`, `exam`, `format`, and
  `search` in addition to academic year and grade. `loadReports` always scopes
  by `actor.school`, applies search as an escaped regex against the stored
  snapshot, orders newest publication first and caps the response at 500.
  The Published Results page always requests `status=PUBLISHED`; no student or
  parent data path was changed.
- Read-only database diagnosis for the Grade 3 pilot: all 72 report documents
  still exist. For snapshot year `2083/84`, 18 are `PUBLISHED` and all are
  `CLASSIC`; 36 are `DRAFT` and `CLASSIC`. The older snapshot year `2026-27`
  has 17 `PUBLISHED` and one `DRAFT`, also all `CLASSIC`. A `MODERN` format
  filter therefore correctly returns no Grade 3 published cards. No database
  records were changed during this diagnosis.
- Validation recorded during this work: the CAS domain suite passes 66/66 and
  `npm run lint --workspace @pravyo/web` completes successfully after the
  presentation work. The protected Published Results URL was not separately
  rechecked in the authenticated browser in this pass; do not claim an
  end-to-end Published Results visual verification until that route is opened.

## Teacher exam assignment - audited 2026-11-02

Checked end to end from code; no app run or test run in this pass. The flow is
complete: school creates exam → assigns teacher per exam + grade + subject →
it shows on the teacher dashboard → that teacher enters marks and reassessments.

- `CasExamTeacherAssignment` (school, academicYear, exam, grade, subject,
  teacher) is the single source of truth. Two admin screens write it: Manage
  Exams (`/api/cas/exam-teachers`, `casTeacherAssignmentService`) and the
  teacher detail panel (`/api/teachers/[id]/exam-access`, current academic year
  only, and only for subjects the teacher teaches or was already granted).
  Saving replaces the scope; marks already entered are never deleted.
- Teacher dashboard "Exam mark entry" card lists exam · grade · subject and
  links to `/school/cas/assessment` (`/api/teacher/workspace`, active year only).
- Server enforcement: `assertTeacherExamAssignment` (exact exam+grade+subject)
  guards `loadThemes`, `loadStudentSheet` and `saveSheet`; reassessment goes
  through `saveSheet`, so the same guard covers it. `listExams` and
  `loadCurriculum` filter to the teacher's grants; the roster needs
  `assertTeacherGradeAssignment`. The legacy outcome sheet / `recordLevel` and
  student progress are admin-only. Teachers see only the Assessment CAS nav link.
- Test: `casSheet.integration.test.mjs` "permits an assigned teacher…" (assigned
  saves, unassigned gets 403). No teacher-reassessment-specific test.
- Known UX gaps (not security holes, not fixed yet): the Assessment Grade
  dropdown shows every school grade to a teacher (an unassigned grade shows the
  misleading "Create an exam…" warning); the Subject dropdown is not filtered by
  the selected exam (a subject granted only for another exam errors with 403);
  the Attendance/Extra Activities tabs still show for teachers.

## Current exam and curriculum workflow - 2026-09-27

This section is the current source of truth for CAS exam/theme assignment. It
supersedes older sections below that describe theme-level assessment status or
the "Mark for assessment" toggle.

- `CasExam` is global to a school and academic year. A new academic year gets
  new exam documents (the same title is allowed again); old years are retained.
- `CasThemeExam` is the sole assignment source, scoped by school, academic year,
  grade, subject, theme key and exam. Curriculum checkboxes write these records.
  Assessment lists only themes assigned to the selected active exam.
- Archived exams and their assignments remain readable for historical results.
  They cannot be selected for new assessments. Cumulative results include
  assigned themes through the selected exam; merged results use assignments
  across the selected academic year. Progress also keeps themes with saved
  marks visible if assignments are later adjusted.
- Do not add a second theme-level publish/status workflow. The old embedded
  `CasSubject.themes[].assessmentStatus` / `publishedAt` schema keys are kept
  only for backward-compatible preservation of existing stored values (no
  default for new themes); application services and UI do not read or write
  them. `setThemeAssessment` and `/api/cas/curriculum/theme/publish` are gone.
  No destructive migration is needed to ignore legacy values.
- The old toggle was already behind `false &&` in the checked-in component,
  while obsolete publish/status logic remained in services and copy. Therefore
  a clean render should show only the exam checkboxes. A toggle seen before a
  hard refresh indicates a stale Fast Refresh/client bundle (or a different
  served build), not a valid current UI path. Restart the dev server and hard
  reload if that old markup remains after source changes; verify the served
  checkout/port before changing the component again.
- Core files: `packages/cas/components/CurriculumThemeTable.js`,
  `apps/pravyo/app/school/cas/curriculum/page.js`,
  `packages/cas/lib/casExamService.js`, `packages/cas/lib/casSheetService.js`,
  `packages/cas/lib/casReportService.js`, `packages/db/models/cas/CasExam.js`,
  `packages/db/models/cas/CasThemeExam.js`, and `packages/db/models/cas/CasSubject.js`.
- Existing grade-specific exam data needs the separately prepared
  `scripts/migrate-cas-global-exams.mjs` consolidation migration. It groups only
  within school + academic year + normalized name, remaps references and keeps
  duplicate exam documents as aliases. Previous connection attempt stalled in
  read-only mode; migration has NOT been applied. Never report it as applied.
- No database writes were done for the UI cleanup. The verified same-checkout
  Next dev server on port 3000 was restarted; `/login` returns 200 and the
  curriculum route redirects to login without a school-admin browser session.
- Verification on 2026-09-27: `npm test` passes 66/66; curriculum Mongo
  integration tests pass 4/4 on the isolated loopback replica set; changed JSX
  parses. Production build is blocked by unavailable Google Fonts downloads
  (Cinzel, EB Garamond, Great Vibes); ESLint is blocked because
  `eslint-config-next` is missing from the installed dependencies. No claim of
  authenticated visual verification: the browser session reached the login
  screen only.

## CAS merged into Pravyo — 2026-09-23

This section supersedes every statement below about CAS being a second app.
There is now ONE Next.js app. `apps/cas` is gone; CAS is a feature of Pravyo.

Why: CAS never had its own identity — it reused Pravyo's accounts, database and
NextAuth secret. Keeping it as a separate deployment bought nothing and cost a
shared-cookie domain, a cross-origin redirect allow-list, a second login page
and duplicated report layouts that had already drifted apart. The boundary was
not real, so it was removed rather than worked around.

Layout:
- `packages/cas` (`@pravyo/cas`) — services (`lib/`), UI (`components/`), tests.
  Internal imports are RELATIVE and carry an explicit `.js`: webpack and the
  native `node --test` runner both resolve them, `@/` in a package would not.
- `apps/pravyo/app/school/cas/*` — thin route files. Next requires route files
  under `app/`; they hold no logic.
- `apps/pravyo/app/api/cas/*` — thin route handlers. `/api/cas-published`
  (parent/student read path) is unchanged and still separate.
- Screens moved from `localhost:3001/x` to `/school/cas/x`. Nav entry is
  "Continuous Assessment" in `SCHOOL_NAV_LINKS`.

Traps that will break this silently if forgotten:
- `apps/pravyo/app/globals.css` MUST keep `@source "../../../packages/cas"`.
  Tailwind infers its scan root from `.git`; when that inference misses, zero
  utilities are generated for the package and CAS renders unstyled with no
  error anywhere.
- Do NOT add `"type": "module"` to `packages/cas/package.json`. Node prints a
  MODULE_TYPELESS_PACKAGE_JSON warning asking for it; adding it breaks
  next-auth's CJS default import, and only in `next build`.
- `npm run dev` / `build` at the root now target `@pravyo/web`. `npm test`
  still targets `@pravyo/cas` (the domain suite); `npm run test:pravyo` is Jest.
- `packages/cas` is outside apps/pravyo's eslint base path, so `npx eslint`
  from the app does not cover it — same pre-existing gap as the other packages.

Adding a school sidebar link takes TWO edits, not one. `SCHOOL_NAV_LINKS` in
`components/navigation/appNavigation.js` defines the link, but
`SCHOOL_NAV_GROUPS` in `components/Sidebar.js` selects links into sections BY
NAME — an unlisted name was filtered out and rendered NOWHERE, with nothing
failing and nothing logged. The CAS link was invisible for exactly this reason
until 2026-09-23. `Sidebar.js` now routes unmatched links into a trailing
"More" group so a new link can never silently vanish again, but keep the two
name lists in sync anyway.

CAS is a FULL-SCREEN TAKEOVER, not a panel inside the Pravyo dashboard. The
school sidebar's "CAS" entry goes to `/school/cas`, and from there the Pravyo
chrome is gone entirely — `CasLayout` renders its own fixed sidebar and the
only way back is the "Back to Pravyo" link at the bottom of `CasSidebar`.
This works because there is NO `apps/pravyo/app/school/layout.js`: Pravyo's
chrome comes from each page importing `DashboardLayout` itself, so nothing
under `/school/cas` inherits it. If a `/school/layout.js` is ever added, CAS
will start rendering inside Pravyo's sidebar and this breaks — put CAS in a
route group outside it if that happens.

Report formats — ONE implementation, in `packages/cas/components/report`:
- `ReportCard.js` is the only place a stored format becomes a layout. Both the
  school's A4 print route and the guardian's portal render through it.
- `REPORT_FORMATS` is the single source for the dropdown labels AND the
  renderer, so they cannot disagree.
- **Format 1 `CLASSIC`** = blue-header continuous-assessment sheet.
  **Format 2 `MODERN`** = the school's own grade sheet (GRADE-SHEET table,
  Attendance, Extra Activities, Grading Scale, Remarks, four signatures).
- This INVERTS the earlier coding, where `CLASSIC` was the grade sheet. Rows
  published before 2026-09-23 store `format: 'CLASSIC'` and will now render as
  the blue-header layout. No data was migrated; confirm with the school before
  rewriting any stored `format`.
- The grading scale printed on the sheet is derived from `GRADE_BANDS` in
  `@pravyo/core/casGrading`, not retyped, so the key cannot drift from the
  arithmetic above it.
- `teacherComment` / `teacherCommentNe` removed from model, validation, service
  and the published projection. Reports generate automatically; there is no
  comment step. Existing documents keep the field; nothing reads it.

Publication is unchanged and already did what was wanted: a future publish date
keeps a report hidden in the parent portal until that day (`resolvePublishAt`,
Kathmandu midnight), guardians are only notified once the date arrives, and
`publishedAt` is the date the sheet prints. Guardians reach ALL their children
through Pravyo's existing `ChildSwitcher`; per `ParentAppContext`, §36 forbids
mixing school context between children, so results deliberately do not merge
siblings into one list.

Verification on 2026-09-23: 50 domain/validation tests pass, the production
build compiles with all 15 CAS API routes and 8 screens present, and app-level
lint is clean. `apps/cas` is fully deleted; `apps/` holds only `pravyo`.

A CSS bug that `next build` did NOT catch was found and fixed by running the
dev server: the Devanagari `@import url(...)` was placed after
`@import "tailwindcss"`, which expands in place into ~6300 rules, so the font
import landed at line 6336 of the generated CSS. Turbopack failed EVERY route
with "@import rules must precede all rules" — `/` and `/login` included —
while the webpack production build compiled clean. The font import now sits
as the first line of `globals.css`, above the Tailwind directive, and must
stay there. Never put a font `@import` in `cas.css`; it is inlined and fails
the same way. Always run `npm run dev` after touching CSS; a passing build
proves nothing about import ordering.

Runtime check on 2026-09-23 (dev server, unauthenticated): `/` and `/login`
200; `/school/cas`, `/school/cas/parent-report`, `/school/cas/assessment`,
`/school/cas/curriculum`, `/school/cas/progress`, `/school/cas/students` and
`/parent/learning/cas` all 307 to login; `/api/cas/context` 401. Tailwind
scanning of `packages/cas` confirmed working — `border-double` (used only in
ModernReport.js) and both arbitrary `grid-cols-[...]` classes are present in
the built CSS. Note Tailwind escapes arbitrary values, so grep the escaped
form (`0\.88fr`) or a plain class; a substring search for `0.88fr` returns
nothing and looks like a scanning failure when nothing is wrong.

Format 2 was rendered and visually compared against the school's supplied
marksheet on 2026-09-23, via a throwaway `/cas-preview` route screenshotted
with headless Edge (`msedge --headless=new --screenshot`), then deleted. It
matches. Two fixes came out of that comparison: the issue date must print as
numeric Bikram Sambat (`formatBsNumeric`, e.g. 2083/04/10) because an AD date
reads as the wrong year to the parent holding the sheet; and the title bar
prints `academicYear.label` alone, since the school titles it with the exam
("First Terminal Examination 2083"). Re-use that screenshot technique for any
future layout work — Edge is installed, no puppeteer/playwright in the repo.

Known honest gap in Format 2: the "TH Grade" and "INT. Grade" columns always
print "-". CAS records ONE achievement figure per subject and has no
theory/internal split, so there is nothing truthful to put there. Do not
invent values to fill them; either the school supplies that split or the
columns stay empty.

NOT done, and deliberately so:
- No SIGNED-IN check with REAL data. Routes respond correctly logged out and
  Format 2 was verified with fixture data, but no real report has been
  generated end to end. Sign in, open `/school/cas/parent-report`, generate a
  draft, then use the A4 button.
- Format 1 CLASSIC has never been visually checked and no reference for it was
  ever supplied; it is the inherited blue-header layout.
- No database was read or mutated. Reports published before this change store
  `format: 'CLASSIC'` and now render as the blue-header layout instead of the
  grade sheet they were published as. The user was offered the rewrite on
  2026-09-23 and DECLINED it, so published snapshots stay as stored. Do not
  rewrite them without asking again.

## Current student-book implementation — 2026-09-21

This section's architecture statements are superseded by the merge above; its
assessment and sheet behaviour still holds. The workspace
used apps/cas plus shared packages/db, auth, core and ui; it no longer uses
CasPlan. Assessment is Grade → Subject → Student, then a theme from that
student's book. AssessmentBook renders the supplied nine-column reference,
including grouped date/score headings, source working hours where verified,
totals, percentage, grade and blank signature lines. Dates are explicitly AD.

POST /api/cas/sheet takes academicYear, grade, subject, themeKey, student and
rows with revisions. Save is an atomic Mongo transaction. Regular attempts
are immutable; support results append; current notes use sheetRemarks. The
highest earned level is retained. Empty outcomes are excluded from percentage
and reported separately in coverage. Existing school-admin write/teacher-read
permissions remain. Published reports are locked, and changed existing draft
reports require regeneration before publication.

Client queries hide stale student/year/subject data immediately; page-local
drafts survive switching selections and save errors. The server returns the
canonical saved sheet before success is shown. No school data was mutated
while implementing/testing this change. Existing curriculum transcription is
partial; no extra textbook themes or invented outcomes were added.

Verification: 44 domain/validation tests and 10 real database integration
tests passed on an isolated loopback MongoDB replica set. Lint and production
build passed. Final browser visual verification was blocked by repeated
browser-extension timeouts; do not claim a visual check completed.

## Scope
User requests student results only, existing database reuse, minimum code and cleanup. Existing Pravyo checkout is `../schoolproject`. Original CAS folder was an unauthenticated HTTP/JSON demo with missing seed/database files.

Implemented Next.js 16 / React 19 with delivery (`app`) → domain (`lib`) → persistence (`models`). Three CAS collections instead of seven: CasPlan embeds periods, versioned outcomes and multi-teacher assignments; CasAssessment embeds historical membership and append-only attempts; CasReport stores draft/published snapshots. UI: Assessments, Results, school-only Setup.

## Database inspection — 2026-09-18, read-only
- 120 students, 120 parents, 120 guardian links, zero teachers, three User documents, two academic years and two school configs.
- Schools are SCHOOL_ADMIN User records, not a School collection. Teachers, students and parents have separate collections.
- Academic years: ACTIVE, 2026-27, canonical yearStart 2026, AD. `startedAt` is lifecycle metadata, not an authoritative school-year start date.
- Historical enrollments include school, grade, rollNumber, academicYearStart, academicYear, status, startedAt and endedAt. No section field.
- Populated student grades: 5–10; configured grades: 1–10. No CAS collections, outcomes, marks or assessment periods existed.
- Guardian access requires active ParentStudentLink with canViewPortfolio and matching school/student. Parent IDs are credentials; never log them.
- Student records alone cannot produce genuine results. School must supply verified outcomes and enter assessments.

## Invariants
- Shared NextAuth provider/session callbacks are synchronized from Pravyo; source hashes in integration/pravyo/manifest.json. No password code reimplemented or hashes copied. CAS uses host-scoped sessions with the existing credentials.
- CAS DB adapter omits Pravyo's development admin seed and automatic master-model indexing.
- Unique assessment and report keys include school/plan/student/period. Revision conflicts return 409. Every assessment/publication transaction writes the same plan to prevent stale snapshots.
- Accepted result never decreases; missing outcomes are excluded from achievement, counted in coverage. No rankings or letter grades.
- Publication requires all outcomes and at least one reassessment for regular level 1/2. Below-3 results remain valid honest results with follow-up indicated; no artificial passing requirement.
- Published snapshots/assessments are locked. Teacher consolidated access/publication requires corresponding access across every subject.
- Use actual school-confirmed academic-year/period dates, canonical AD inputs, Kathmandu day boundaries, existing AD/BS display.

## Cleanup
Removed old server.js, reset-data.js, start-mac-linux.sh, public/app.js, public/index.html, public/theme.css, unused demo-school logo and obsolete README. Kept source PDF, secrets and user tool configurations. No database records deleted/reset.
Added secret/build ignores; trimmed .env.example. Local origin changed to http://localhost:3001 without exposing secrets.

## Main Pravyo changes
Installer adds /api/cas-published, parent/student learning list/detail routes, published-report reader and lib/casPublished.js. Existing files modified: components/navigation/appNavigation.js and app/parent/page.js. Reads the same casreports, enforces published-only visibility and identity/relationship checks. Both checkouts need deployment; no deployment or actual notifications performed.

## Verification
15 result/access-policy tests passing, including exhaustive maximum-level sequences through six attempts, impossible/future dates, coverage, multiple teachers, tenancy and parent/student draft denial. Dependency installation initially hit ECONNRESET; lint/build/runtime verification ongoing (update before completion).

## Educational / operational decisions
School must confirm curriculum source and actual dates. No unverified publisher content activated. Current publication rule permits a below-3 result after required reassessment; ongoing intervention remains visible. Published corrections need a future explicit revision policy; snapshots cannot be overwritten. No sections until Pravyo provides historical section membership.

## Login investigation - 2026-09-27
- School sign-in uses shared NextAuth credentials in `packages/auth/authOptions.js`; user lookup depends on MongoDB being reachable.
- The initial DNS failure was from the restricted process context, not a bad Atlas hostname. A direct Atlas handshake succeeded when run with outbound access. The actual local blocker was the Next.js dev server started without MongoDB network access; server logs showed Mongo connection `ETIMEOUT`.
- Restarted the local dev server with outbound DB access. Verified read-only that the configured `SUPER_ADMIN` exists, is `APPROVED`, and the local configured password matches its stored hash. An end-to-end credentials callback issued a `SUPER_ADMIN` session and `/admin/dashboard` returned HTTP 200.
- Database connection failure returns a sanitized auth-service error. The login page distinguishes invalid credentials from service unavailability (`apps/pravyo/lib/authErrorMessage.js`); it also times out after 20 seconds to release a stuck form. Focused error-message tests pass.
- The local dev server is running at `http://localhost:3000` with DB access. If restarted in a network-restricted process, MongoDB auth will time out again. Never log or paste the URI/password into project notes or chat. If a real credential was exposed in IDE selection/screenshots, rotate it.

## Stale UI across refreshes - 2026-09-27
- CAS has a single `CasLayout`, `CasSidebar`, dashboard route and static `CAS_NAV_LINKS` source. The current source includes `Manage Exams`; there is no alternate old dashboard implementation to remove.
- Seeing that link absent before refresh but present afterward is evidence of client/server version skew (an already-open client bundle/router using an older deployment), not a conditional role or data path. Next.js 16's `deploymentId` provides version-skew detection, deployment cache-busting and a full navigation on mismatch.
- `apps/pravyo/next.config.mjs` now sets the ID from `NEXT_DEPLOYMENT_ID`, Vercel/release environment IDs, or a per-process development ID. Custom production hosting must provide a unique ID per release and share it across instances; documented in `apps/pravyo/README.md` and `.env.example`.
- A tab loaded before this safeguard may need one hard reload to receive the new ID; subsequent release mismatches reload automatically.
- Verified the running development HTML contains the deployment marker and authenticated CAS navigation shows exactly one Manage Exams link; soft navigation to Manage Exams and back to Dashboard succeeds.

## Super Admin account lifecycle - 2026-12-12
- Super Admin can view and edit company details for external organisers, including organisation type, contact, phone, location and website.
- External organiser phone is required at creation, application approval, admin updates and login. Existing organiser sessions are revoked when account status or required account data changes.
- Super Admin can reset organiser passwords to `password@123`, activate/deactivate organiser access, and request deletion. Deletion is blocked when events, notices, rounds, invitations, trainings or talent-discovery requests exist; deactivation preserves the history.
- Super Admin school management now displays phone and location, supports editing school details, requires school phone before activation, and supports deactivate/reactivate plus a guarded delete. School deletion is blocked when students, teachers, events, notices, settings, showcase/inquiry/API-key, participation or training records exist.
- Guarded deletion is account-level only; no linked institutional history is cascaded or silently removed. API responses do not expose password hashes.
- Verification on this change: `npm run lint` passed; `npm run build` passed and included `/api/admin/talent-organizers/[id]` and `/api/schools/[id]/status`; the existing organizer-password test path remained green. Full browser/UAT and real database delete execution were not performed.

## Organisation-owned opportunities and events - 2026-12-12
- External organisations apply through `/organizer/apply`; Super Admin reviews the application and approves the account. The Super Admin workspace no longer presents direct account creation as the normal path.
- Approved organisations own their workspace: they publish talent opportunities and events, choose a geographic or selected-school audience, close registration, and see school/student response status.
- A published talent opportunity creates durable notifications for matching school admins and eligible students, plus linked-parent inbox/push notifications. Repeated publish/retry calls are deduplicated before device push.
- Schools do not expose anonymous student search to organisers. A school selects a matching student only when the talent profile is discoverable through school approval plus student permission, then the student confirms participation.
- Organisation events are published immediately, sync school invitations, and notify the targeted student and linked-parent audience. Event registration can be stopped manually and expires at the configured deadline/event date.
- Verification after this change: full workspace lint passed; production build passed; `npm run test:pravyo` passed with 148 suites / 1,162 tests; root `npm test` passed with 95 CAS tests. Authenticated role-by-role staging UAT with real push-enabled devices remains operational follow-up.

## Lean talent organiser model - 2026-12-12
- The organiser scope is intentionally limited to Events, Talent search, Opportunities, and Settings.
- Super Admin organiser management now follows the registered-school pattern: searchable/filterable table, pending application review, reset password, edit, deactivate/activate, and guarded delete. There is no direct account-creation workflow in the admin UI.
- Organiser talent search is privacy-safe: matches are anonymous, showing approved talent areas, grade, and school/district context. The organiser can request an introduction; student identity remains hidden until the existing school/student approval flow allows it.
- Organiser opportunities use the simple publish flow: title, talent/category, description, date, deadline, and audience. Existing notification, school nomination, and student confirmation safeguards remain server-enforced.

## Live organiser/event QA - 2026-12-12
- Ran an authenticated HTTP/database end-to-end flow with synthetic organiser data: register, Super Admin approve, reset to the default temporary password, organiser login, publish a Chess competition, target Green Villege Secondary School only, register one Green Villege student, publish results, issue a certificate, and search approved Chess talent.
- Tejaswee Paathshala was not selected and had no event invitation. The final live run passed all checks: organiser/event management, Green Villege school invitation and durable alert, student event alert, student certificate and alert, activated-parent certificate alert, and anonymous talent search.
- Fixed a real gap in `lib/eventInvitations.js`: newly invited schools now receive a durable `UserNotification` row as well as the existing device push. Dedupe is per event and school, and the notification appears in the school notification surface.
- Fixed organiser ownership authorization for event management/results/round routes and added the organiser event-management page. Organisers can manage only their own platform events.
- The QA required resetting the Green Villege school admin and selected student to the temporary QA password so their real role-scoped consent/approval paths could be exercised. Do not reuse that password operationally; the school/student should change it.
- Push delivery was routed through the existing push service; the live check verified durable notification records. Actual handset delivery depends on an enrolled browser/device push subscription and was not claimed as a handset test.
