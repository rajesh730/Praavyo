# Current project memory

Last updated: 2026-12-26, task `T-019`. This is the compact whole-project handoff. Detail belongs in the registers and [audit log](audit-log.md), not a growing conversation transcript.

## Current focus

- T-026: daily class attendance implemented locally for active class teachers; independent of exam summaries. Browser and deployment acceptance pending. See audit log.

- T-023, student Wall previews: shortened feed posts show an ellipsis and Read more locally; browser and deployment acceptance remain unverified. See [audit entry](audit-log.md#t-023---student-wall-writing-previews---2026-12-29).

- T-022, recovery email confirmation: fixed a MongoDB projection collision locally; synthetic database reproduction and focused route tests passed. Live deployment, email delivery and authenticated browser verification remain pending. See [audit entry](audit-log.md#t-022---recovery-email-confirmation---2026-12-29).

- T-021, student Wall feed: single-column, prominent-cover layout and an opt-in desktop sidebar toggle implemented locally. Browser and deployment acceptance remain unverified; see [audit entry](audit-log.md#t-021---student-wall-feed-layout---2026-12-29).

- T-020, independent writing: Post-only editor and public reading independent of profile visibility implemented locally; existing private/hidden records not changed. Cached public surfaces, authenticated browser and deployment require verification. See [audit entry](audit-log.md#t-020---independent-student-writing---2026-12-29).

- T-019, organisation profiles step 1 (speciality, map, trainings, winners): built and locally verified, not committed. Steps 2 (cover, photos, Promote) and 3 (contact form) are planned. See the [audit entry](audit-log.md#t-019---organisation-profiles-step-1---2026-12-26).
- T-018, organisations with logos on the public pages: built and locally verified, not committed. See the [audit entry](audit-log.md#t-018---organisations-on-the-public-pages---2026-12-26).
- T-017, Star Students part 1 on the home page: built and locally verified, not committed. Parts 2 (alerts, badge) and 3 (Achievers, Meet a student) are planned. See the [audit entry](audit-log.md#t-017---star-students-part-1---2026-12-26).
- T-016, school logos on top of the home page: built and locally verified, not committed. See the [audit entry](audit-log.md#t-016---school-logos-on-top-of-the-home-page---2026-12-26).
- T-015, Nepali by default for parents, and BS dates written in the language of the screen: built and locally verified, not committed. See the [audit entry](audit-log.md#t-015---nepali-by-default-for-parents---2026-12-26).
- T-014, updates by day, week, month and year, with charts: built and locally verified, not committed. It replaces parts of T-012 and T-013. See the [audit entry](audit-log.md#t-014---updates-by-day-week-month-and-year---2026-12-26).
- T-013, clean Activity & Sign-ins lists: built and locally verified, not committed. See the [audit entry](audit-log.md#t-013---clean-activity-and-sign-in-lists---2026-12-26).
- T-012, Daily Update for Super Admin: built and locally verified, not committed. See the [audit entry](audit-log.md#t-012---daily-update-for-super-admin---2026-12-26).
- T-011, one organised page for an independent student: built and locally verified, not committed. See the [audit entry](audit-log.md#t-011---one-organised-page-for-an-independent-student---2026-12-26).
- T-010, every document on a complete A4 page: built and locally verified, not committed. See the [audit entry](audit-log.md#t-010---every-document-on-a-complete-a4-page---2026-12-26).
- T-009, certificates print and download like the screen: built and locally verified, not committed. See the [audit entry](audit-log.md#t-009---certificates-print-and-download-like-the-screen---2026-12-26).
- T-007, animated app opening and longer About me: committed and live (`79e6e82`); T-008, no still logo and better app icons: committed and live (`7a2427c`). See the [audit entry](audit-log.md#t-007---animated-app-opening-and-longer-about-me---2026-12-26).
- T-006, phone layout of every screen: built and locally verified, not committed, not released. Read [the phone rules](design.md#phone-rules) before changing a screen; what is not verified is in the [audit entry](audit-log.md#t-006---phone-layout-of-every-screen---2026-12-25).
- T-004, results plan of three phases: phase 1 (correct cards) and phase 2 (T-005: one publishing page per exam, reminders, one-student correction, one alert per family) are built, locally verified, committed and pushed (`88db36d`); whether they are live was not checked here. Phase 3: the owner adds the Grade 5 outcomes later; the local subject waits for the owner's go. Rules: [NG and GPA](decisions.md#2026-12-23-ng-and-gpa-in-both-exams), [publishing](decisions.md#2026-12-23-publishing-correcting-and-announcing-results).
- T-003, independent students: all five parts are built and locally verified, not released. Sign-up is switched off until the owner finishes the launch checklist in the design. Start from [the design](../product/independent-student-accounts.md).
- The tracker covers 29 product feature areas, six shared/operating areas, 11 integration responsibilities, and public/admin/school/teacher/student/guardian/organiser surfaces.
- Current [project status](project-status.md): feature source is present/indexed; full current browser/deployed acceptance remains unverified. There is no meaningful completion percentage or launch date in the supplied evidence.
- T-001/T-002 are complete: 21 tracking documents cover the whole project, with automated source-path inventory refresh and a read-only freshness gate in root checks/CI.
- T-002 edits documentation and inventory verification tooling/root commands only. It does not change product runtime, schemas, school data, hosting, or Git history.
- Broad pre-existing restructure/app edits remain in the worktree. Preserve them and distinguish their evidence/ownership from tracking tasks.

## Find the relevant context

- Status/ownership/source: [project status](project-status.md), [feature map](feature-map.md), generated [inventory](repository-inventory.md). Search the relevant row/path; do not read the entire index by default.
- Data/roles/services: [data/access](data-and-access.md), [integrations](integrations.md), [architecture](architecture.md).
- Evidence and remaining work: [verification](verification.md), [gaps/backlog](risks-and-backlog.md), [phases](phases.md), [release gates](go-live-checklist.md).
- Scope control: [rules](rules.md), [change brief](change-template.md), [requirements](product-requirements.md), [decisions](decisions.md).

## Stable context

- Visible brand: **Praavyo**. Technical namespace: `@pravyo/*`.
- One Next.js app: `apps/pravyo`. CAS and internal exams are features in that app, sharing identity and persistence.
- Run installation and routine commands from the repository root. One root lockfile; local environment only at `apps/pravyo/.env.local`.
- Browser-safe rules: `packages/core`; shared server services: `packages/platform`; shared schemas: `packages/db`; app-specific helpers/models stay in the app.
- App database access uses `apps/pravyo/lib/infrastructure/db.js`, which performs app-specific initialization.
- Preserve tenant/role/parent-child access, institutional registration, historical enrollment, provenance, and published report snapshots.
- Existing features include guardians, portfolios, writing, events, CAS, and internal exams. Historical documents are not evidence that these are absent.

## Evidence and unknowns

- T-002 indexes current paths and selected policy/schema/adapter contracts; it is not a full runtime audit.
- T-002 passed 22 tooling tests (none skipped), focused lint, inventory freshness, structure/links, and content/ID/scope review. Inventory: 1,405 maintained paths, including 132 pages and 317 API routes. App/CAS tests, app build, browser, and live checks were not rerun for this tooling/documentation task.
- The [2026-12-21 architecture review](../operations/architecture-review-2026-12-21.md) records earlier aggregate app/CAS/build verification; retain it as historical evidence, not current per-feature sign-off.
- Hosted CI results, live deployment configuration, recovery drills, current authenticated browser journeys, and operating costs have not been verified by this task.
- Launch readiness is **unverified**; see [release gates](go-live-checklist.md). Existing production availability, if any, does not establish readiness for the next release.

## Resume here

1. For the next request, name affected F/S/I IDs, write a brief, inspect relevant source/consumers, verify, and update affected status/evidence plus memory.
2. Regenerate paths with `npm run docs:refresh` after additions/deletions/renames; `npm run check:tracking` is read-only and included in root `check`/CI. Semantic progress is updated by the task, not inferred by the generator.
3. Keep unrelated gaps visible without implementing them incidentally. No additional feature priority or release operation is authorized by the baseline.

- T-024: independent student signup and details support bachelor years 1–4 locally; signup availability remains governed by the existing switch. Browser and deployed acceptance remain unverified.

- T-025: approved compact Khoj list and toolbar implemented locally for student and public feeds. Browser and deployed acceptance remain unverified.

- T-027: Super Admin school list shows the saved school IEMIS number or Not set locally; browser and deployment acceptance pending.

- T-028: admin school list and school support view implemented locally. Recent activity is an approximate visit signal; failed sign-ins cannot be attributed to a school from current records. Browser and deployment checks remain pending.

- T-029: attendance (T-026), school IEMIS (T-027) and school support (T-028) finished and checked in a browser on a local database. The student side is now being built in phases: docs/product/student-side-plan.md.

- T-030: student writing has three readers (Only me, My school, Everyone); up to Grade 10 the school reads the same piece first, with comments. Rules in lib/writing/readers.js and schoolReview.js.
- T-031: Khoj has Old words and Research. Topics come from a school, class teacher, organisation (Praavyo approves), Praavyo or a student; research is ordinary writing with a topic.
- T-032: My Profile and the visitor page are one component with one loader. School certificates show by themselves; Khoj and points are not on the visitor page. Recommendations come only from teachers the student asked.
- T-033: a student has no side menu; the top bar (laptop), phone bar and More come from `NAV_LAYOUT.STUDENT` (`tabs`, `top`, `groups`). Notices, Results and school events are tabs of My School.
