# Project map

Current organization: 2026-12-21. Start with the [system architecture](system-architecture.md) and [environment guide](../setup/environment.md). Historical decisions and detailed older workflows are indexed in [discussions](../discussions/README.md).

## The short version

Praavyo is one Next.js application and a set of internal npm workspaces. A request usually follows this path:

```text
URL -> apps/pravyo/app/ page or API route
    -> apps/pravyo/components/ (screen UI) and/or apps/pravyo/lib/ (feature rules)
    -> apps/pravyo/models/ or packages/db/ (MongoDB models)
    -> packages/platform/ (shared server services, when needed)
```

`packages/core/` contains browser-safe domain logic; `packages/cas/` contains reusable CAS and internal-exam features and services. Neither package is a separately deployed application. Paths in this guide are relative to the repository root unless identified as app-relative.

## Repository at a glance

| Location | What it contains |
| --- | --- |
| `apps/pravyo/` | The single Next.js application: URL routes, UI, app-specific feature services and schemas, public assets, and app tests. |
| `packages/` | Internal npm workspaces for CAS, domain rules, database access, authentication, server platform services, and browser/PWA helpers. |
| `scripts/` | Curriculum, database, import, diagnostic, maintenance, and verification tools. These are operational tools, not app routes. |
| `data/` | Curriculum source and generated data plus narrowly scoped seed inputs. Data files are not application code. |
| `docs/` | Current setup and architecture guides, product notes, historical discussions, references, and archives. |
| `README.md` | Repository overview and common commands. |
| `package.json` | Root npm workspace declaration and supported commands. Run these from the repository root. |
| `package-lock.json` | The one lockfile for the root and all workspaces. |

## Application folders and key files

All paths in this table start at `apps/pravyo/`.

| Path | Responsibility |
| --- | --- |
| `app/` | Next.js App Router. Each URL is represented by folders and special files such as `page.js` (screen), `route.js` (HTTP endpoint), and `layout.js` (shared wrapper). |
| `app/layout.js` | Root HTML/layout, metadata, global styles, providers, and app-wide browser helpers. |
| `app/globals.css`, `app/cas.css` | Global visual tokens and base styles; CAS-specific styles are kept separate. |
| `app/providers.js` | Client-side providers shared by routes, including session, notifications, and dashboard navigation context. |
| `app/(auth)/` | Route group for authentication pages; parentheses organize routes without adding a URL segment. |
| `app/api/` | HTTP endpoints. Subfolders organize endpoints by feature; dynamic folders such as `[id]` provide URL parameters. |
| `app/admin/`, `app/school/`, `app/teacher/`, `app/student/`, `app/parent/`, `app/organizer/` | Role-specific screens. Public-facing routes also live at the `app/` root and in folders such as `schools/`, `students/`, and `events/`. |
| `components/` | Screen and reusable UI, grouped by feature. `layout/`, `navigation/`, `shared/`, and `ui/` contain cross-feature composition or visual building blocks. |
| `lib/` | Feature rules and orchestration, grouped by domain. Route handlers and pages should delegate reusable work here. |
| `lib/infrastructure/` | App-level adapters for database initialization, API responses, shared route handling, email, realtime, and push. |
| `models/` | App-owned Mongoose schemas and deliberate compatibility exports for shared schemas. |
| `tests/api/`, `tests/lib/` | Jest tests for HTTP route behavior and application helpers/domain behavior. |
| `public/` | Static browser-served assets. |
| `load-tests/` | k6 smoke and load-test scripts; distinct from unit/integration tests. |
| `proxy.js` | Navigation-level session/role gates and redirects. It is not a replacement for authorization inside server routes and helpers. |
| `next.config.mjs` | Next.js configuration, including workspace transpilation and deployment/build behavior. |
| `jsconfig.json` | `@/` import alias for app-root paths. |
| `jest.config.js` | App Jest setup; test discovery is under `tests/**/*.test.js`. |
| `package.json` | App workspace identity and app scripts/dependencies. Use root scripts for routine work. |
| `.env.local` | The canonical local environment file; ignored by Git and must not be committed. |

### Reading routes

The route folder is where a URL and its entry point live, not necessarily where all its business logic lives:

- `app/school/students/[id]/summary/page.js` renders the school-facing printable student summary.
- `app/api/school/students/[id]/summary/route.js` loads its data, checks the session and school/teacher access, and returns the response.
- The route uses feature helpers under `lib/` and models from `models/` or `@pravyo/db`.

For a change, begin at the relevant `page.js` or `route.js`, follow its imports into `components/`, `lib/`, and models, then check the corresponding tests. A `proxy.js` redirect only controls navigation; sensitive data access still needs server-side authorization.

### App routes in detail

These are folders under `apps/pravyo/app/`. A page's URL is formed from its folders, except for route groups such as `(auth)`. Dynamic folders such as `[id]` provide values to the page or handler.

| Route folders | Used for |
| --- | --- |
| `(auth)/`, `forgot-password/`, `reset-password/` | Sign-in, account registration, and password recovery. |
| `admin/` | Platform-wide administration, diagnostics, feedback, events, settings, and organizer management. |
| `school/` | School dashboard, students, teachers, guardians, events, notices, exams, and settings. |
| `teacher/` | Teacher dashboard, assigned exams, student journey, notices, and school-facing work. |
| `student/` | Student account, learning/results, events, writing, magazines, notices, and journey. |
| `parent/` | Guardian account, child selection, learning, messages, notices, events, transfer, and journey. |
| `organizer/` | External organizer's events, settings, talent discovery, and application flow. |
| Public folders such as `events/`, `schools/`, `students/`, `teachers/`, `writings/`, `magazines/`, `trainings/` | Public listings and detail/profile pages. Other top-level public pages include `search/`, `notices/`, `verify/`, and `student-voices/`. |
| `api/` | HTTP handlers grouped by feature and caller. Examples include `api/parent/`, `api/school/`, `api/student/`, `api/teacher/`, `api/events/`, `api/portfolio/`, and `api/cas/`. |

`page.js` renders a screen; `route.js` handles HTTP methods; `layout.js` wraps child routes. The route file is an entry point, so follow its imports to find the work itself. API routes are grouped by domain and role, not by the React screen that called them.

### Application feature folders and key files

Paths in this table are relative to `apps/pravyo/`. File examples are landmarks, not a complete file listing.

| Area | Folder | Key files / responsibilities |
| --- | --- | --- |
| Academic years and grades | `lib/academics/` | `academicYear.js` builds school-year values; `schoolGrades.js` and `gradeSections.js` normalize and configure grade/section structures; promotion helpers handle corrections and undo. |
| Platform administration | `lib/admin/` | `activityLog.js` and `trackingQuery.js` support administrative activity and tracking views. |
| School admissions | `lib/admissions/` | Inquiry intake, forms, limits, and admission workflows. |
| Authentication and authorization | `lib/auth/` | `authOptions.js` configures app authentication; `authz.js` resolves API sessions, roles, school scope, and record-level checks; other files handle credentials, recovery, rate limiting, and setup. |
| Browser-side hooks | `lib/client/` | Client-only hooks and state for notifications, realtime, push, calendars, and work indicators. Keep browser code separate from server/database code. |
| Events and certificates | `lib/events/` | Event catalogue, capacity controls, participation workflows, round/competition logic, certificates, and event notices. `competitionFlow.js` derives round and participant state; shared pure dates/workflow rules live in `@pravyo/core`. |
| Assessment route adapters | `lib/exams/` | App-side CAS and internal-exam endpoint adapters, publishing tracking and teacher mark reminders (`marksReminder.js`); assessment implementation is primarily in `packages/cas/`. |
| IEMIS identity | `lib/identity/` | IEMIS registry lookups and identity matching. |
| App infrastructure | `lib/infrastructure/` | `db.js` wraps the shared connection with app initialization; `apiResponse.js` creates HTTP response shapes; `routeHandler.js` offers route plumbing; other files adapt email, realtime, and push. |
| Location | `lib/location/` | Nepal location data and safe map-embed helpers. |
| Media | `lib/media/` | Upload/storage adapters, parent uploads, and cleanup. |
| Messaging | `lib/messaging/` | Conversation merging, message grouping, channels, and parent messaging rules. |
| Navigation | `lib/navigation/` | `dashboardLinks.js` and `teacherAreaRoutes.js` map public destinations and teacher/school navigation. |
| Notices | `lib/notices/` | Notice audiences, translation, and language handling. |
| Notifications | `lib/notifications/` | Feature-specific notification generation, delivery, realtime events, and push coordination. |
| Parent and guardian domain | `lib/parents/` | Parent identity, access, linking, status, home data, notices, and journey behavior. `parentJourney.js` derives a student's timeline from source records. |
| Portfolios | `lib/portfolio/` | Portfolio rules, export, verification, and public student/teacher profiles. `portfolio.js` validates and serializes portfolio entries. |
| Public and external APIs | `lib/public/` | Public feed/event services and the school website API, including its authentication and shared response kit. |
| School features | `lib/schools/` | School audience rules, feeds, galleries, and promotions. |
| Settings | `lib/settings/` | Settings audit helpers. |
| Shared app utilities | `lib/shared/` | Reused formatting, validation, lifecycle, pagination, date, image, QR, and archive helpers. |
| Students and enrollment | `lib/students/` | Student identity and duplicate checks, current enrollment, transfer workflows, and transfer-out behavior. `studentEnrollment.js` centralizes enrollment-history operations; `studentTransfers.js` handles family-side transfer state. |
| Talent and organizers | `lib/talent/` | Talent catalogue/discovery, opportunities, and organizer branding. |
| Teachers | `lib/teachers/` | Teacher account setup, cards, and record sharing. |
| Training | `lib/trainings/` | Training registration and public training data. |
| Writing and magazines | `lib/writing/` | Student writing, media, markup/provenance, magazine issues, and teacher/student magazine desks. Writing has no category; `@pravyo/core/writingSource` tells the school wall from the magazine. |

### UI components

Paths are relative to `apps/pravyo/components/`. Components render the interface; they should call route APIs or reusable client helpers rather than own server persistence.

| Component folders | Responsibility |
| --- | --- |
| `layout/`, `navigation/`, `dashboard/` | Main dashboard shell, sidebar, tab navigation, role dashboards, and dashboard-link context. |
| `ui/`, `shared/`, `common/`, `brand/` | Reusable visual controls, empty/loading states, dates, dialogs, formatting components, and Praavyo brand elements. |
| `admin/`, `auth/`, `school/`, `teacher/`, `student/`, `parent/` | Role-specific screens and workflows. `parent/` includes the parent shell, child context, journey, messaging, and navigation pieces. |
| `events/`, `programs/`, `certificates/`, `cas/` | Event management/participation, program displays, certificate printing, and app-level CAS result surfaces. |
| `notices/`, `notifications/`, `feedback/` | Notice composition, notification inbox/push settings, and feedback surfaces. |
| `writing/`, `portfolio/`, `public/`, `talent/`, `trainings/` | Public profiles and discovery, portfolio views, content authoring/readers, talent, and training UI. |
| `location/`, `media/`, `pwa/`, `work-indicators/` | Location inputs, upload controls, service-worker registration, and background-work status. |

Visual primitives belong in `components/ui/`; app-wide composition belongs in `components/layout/` or `components/shared/`. Feature-specific views should stay in their corresponding feature folder.

### Application and shared models

There are two model locations, with different ownership:

| Location | Ownership |
| --- | --- |
| `apps/pravyo/models/` | Application schemas such as events, notices, conversations/messages, media, training, school settings, and transfer records. Some files intentionally re-export shared schemas for compatibility. |
| `packages/db/models/` | Schemas shared across workspace packages, including users, students, teachers, enrollment/identity, portfolios, and CAS records under `models/cas/`. |

Examples of app model families include `Event*`, `Notice*`, `Parent*`, `Conversation.js`/`Message.js`, `AcademicYear.js`, and `StudentTransfer.js`. A model name's location alone is not enough to decide where its schema belongs: check whether the app file defines the schema or re-exports a shared model before editing it. Keep one schema implementation per entity and preserve model-registration imports required by Mongoose `.populate()`.

The app's `lib/infrastructure/db.js` calls the shared `@pravyo/db` connection, then performs app-only initialization. It is not interchangeable with importing the shared connection directly into app routes.

### Three end-to-end examples

**Parent requests a student transfer**

```text
app/parent/transfer/page.js
  -> app/api/parent/transfer/route.js
  -> lib/parents/parentAccess.js (confirm access to this child)
  -> lib/students/studentTransfers.js (load/request/cancel/choose destination)
  -> models/StudentTransfer.js and student/school records
  -> tests/api/student-transfer.route.test.js
```

School-side release/admission actions are handled separately by `app/api/students/transfer/[id]/route.js`. That route uses `lib/students/studentEnrollment.js` to keep enrollment history consistent and has route coverage in `tests/api/students-transfer-id.route.test.js`.

**Parent views a child's journey**

```text
app/api/parent/journey/route.js
  -> lib/parents/parentAccess.js (require the relevant child permission)
  -> lib/parents/parentJourney.js (derive timeline entries from source records)
  -> source models such as achievements, magazine articles, and participation
  -> tests/lib/parentJourney.test.js
```

The journey is derived from source records rather than stored as duplicate timeline records. That means changes to source records are reflected in the journey without a second write path.

**Teacher enters CAS marks**

```text
app/teacher/exams/cas/page.js
  -> packages/cas/components/assessment/AssessmentPage.js
  -> app/api/teacher/exams/cas/sheet/route.js
  -> packages/cas/lib/http/casRoute.js (teacher API gate and error envelope)
  -> apps/pravyo/lib/exams/casEndpoints.js
  -> packages/cas/lib/assessment/casSheetService.js
  -> packages/db/models/cas/ and packages/core/ domain rules
  -> packages/cas/tests/casSheet.integration.test.mjs
```

The school and teacher APIs are separate entry doors to shared assessment services and records. See the [system architecture](system-architecture.md) for workspace dependencies and authorization boundaries.

## Workspace package guide

| Package | Look here for |
| --- | --- |
| `packages/core/` (`@pravyo/core`) | Pure/browser-safe domain rules: assessment calculations, grade levels, Nepali dates, subject scope, and notification channels. No database or Next.js server code. |
| `packages/db/` (`@pravyo/db`) | Cached MongoDB connection and shared models. `models/` contains shared identity/portfolio models; `models/cas/` contains assessment models. |
| `packages/auth/` (`@pravyo/auth`) | Shared NextAuth setup and access helpers, including `authOptions.js`, parent access/credentials, rate limiting, and teacher-card tokens. |
| `packages/platform/` (`@pravyo/platform`) | Shared server services: API response helpers, parent notifications, realtime bus, and Web Push. |
| `packages/ui/` (`@pravyo/ui`) | Browser/PWA helpers such as install, remembered state, device push, sign-out, and canonical brand assets. |
| `packages/cas/` (`@pravyo/cas`) | CAS and internal-exam components, services, validation, reports, and tests. Its `components/` and `lib/` are further grouped by assessment, curriculum, exams, reports, and related areas. |

Packages are shared code boundaries inside the same app, not standalone apps. Keep pure logic in `core`, shared persistence in `db`, reusable server services in `platform`, and app-owned request/route wiring in `apps/pravyo`.

### Important files inside each workspace

| Workspace | Files and folders to recognize |
| --- | --- |
| `packages/core/` | `casGrading.js` contains assessment grade bands/GPA rules; `casResults.js` holds result helpers; `casDates.js` and `nepaliDate.js` handle date rules; `gradeLevels.js` and `subjectScope.js` hold shared grade/subject rules; other files cover internal-exam rules, themes, and notification channel identifiers. |
| `packages/db/` | `connect.js` owns the cached MongoDB connection; `iemis.js`/`iemisFormat.js` centralize IEMIS identity formatting; `parentIdentity.js`, `studentStatus.js`, and `teacherMemberships.js` centralize shared identity rules; `models/` owns shared schemas. |
| `packages/auth/` | `authOptions.js` configures NextAuth; `parentAccess.js` and `parentCredentials.js` implement shared parent access; `rateLimit.js` and `teacherCardToken.js` support other shared authentication flows. |
| `packages/platform/` | `apiResponse.js` has common response helpers; `parentNotifications.js`, `realtimeBus.js`, and `webPush.js` implement shared server delivery services. |
| `packages/ui/` | `installApp.js`, `rememberedState.js`, `devicePush.js`, and `signOutDevice.js` are browser/PWA helpers; `assets/` contains the canonical brand logo. |
| `packages/cas/lib/` | `assessment/` handles assessment sheets/progress; `curriculum/` handles themes and curriculum libraries; `exams/` handles exam scope/assignment; `http/` handles actor and API boundaries; `internal-exam/` handles internal exams; `report/` builds report data; `validation/` contains request schemas. |
| `packages/cas/components/` | `assessment/` is the CAS mark-entry/result UI; `curriculum/` is curriculum setup; `exams/` manages exams; `internal-exam/` holds internal-exam pages; `report/` and `result/` render reports and results; `layout/` and `navigation/` provide the assessment shell. |
| `packages/cas/tests/` | `.test.mjs` files test rules and services; `.integration.test.mjs` files exercise database-backed flows using test helpers. |

## Scripts, data, and documentation

| Location | How to use it |
| --- | --- |
| `scripts/curriculum/` | Build or provision curriculum content. Generated books come from source files in `data/curriculum/sources/`. |
| `scripts/database/` | Database migrations, backfills, indexes, and cleanup. Inspect the script and [maintenance guidance](../operations/maintenance.md) before running; these can modify data. |
| `scripts/imports/` | School-specific data import tools. |
| `scripts/diagnostics/` | Diagnostic utilities; inspect before running because some can contact configured services. |
| `scripts/shared/` | Shared operational helpers, including environment loading. |
| `scripts/maintenance/`, `scripts/tests/`, `scripts/verification/` | Repository checks, script tests, and isolated build verification. |
| `data/curriculum/sources/` | Human-maintained curriculum transcriptions. |
| `data/curriculum/compiled/` | Generated complete grade JSON; don't confuse this with the selected school seed data. |
| `data/curriculum/school-seeds/`, `data/seed/` | Separate school curriculum and pilot-cleanup inputs. |
| `docs/setup/` | Development, environment, and command guidance. |
| `docs/architecture/` | Current architecture, identity, realtime, and repository maps. |
| `docs/product/` | Product scope, feature behavior, and domain concepts. |
| `docs/operations/` | Backups, maintenance, and operational procedures. |
| `docs/discussions/`, `docs/audits/`, `docs/archive/` | Historical context and prior work. Use these as background; verify current behavior in source. |
| `docs/private/` | Local-only student records, private reports, and rollback material; ignored by Git and absent from a fresh clone. |

### Finding the right test

| What changed | Start with |
| --- | --- |
| An application API handler | The matching test under `apps/pravyo/tests/api/`; filenames commonly identify the route or feature. |
| An application helper/domain rule | The matching test under `apps/pravyo/tests/lib/`. |
| CAS or internal-exam behavior | The focused test under `packages/cas/tests/`; choose a unit-style test or database integration test based on the behavior. |
| A repository script | `scripts/tests/` and the root `test:tooling` command. |

Use the root commands from `README.md`: `npm test` runs the tooling, CAS, and app test groups; `npm run check:structure` checks imports, dependencies, workspace boundaries, and documentation links. For a narrow code change, run the focused test first, then the appropriate broader check.

For setup, commands, and environment guidance, use the links in the [documentation index](../README.md).

## Where to work

| Feature | Main source locations |
| --- | --- |
| Page/API entry points | `apps/pravyo/app/` |
| Dashboard navigation | `components/layout/`, `components/navigation/`, `lib/navigation/` |
| Authentication and recovery | `lib/auth/`, `packages/auth/`, `proxy.js` |
| School grade/year configuration and promotion | `lib/academics/`, `models/AcademicYear.js`, `models/PromotionRun.js` |
| Student records, enrollment, transfers | `lib/students/`, `lib/identity/`, shared `packages/db/models/Student.js` |
| Teacher accounts and records | `lib/teachers/`, shared teacher/membership schemas |
| Guardians and child access | `lib/parents/`, `lib/messaging/`, `components/parent/`, `packages/auth/parentAccess.js` |
| Events, participation, performance programs, certificates | `lib/events/`, `components/events/`, `components/programs/`, event schemas |
| Notices and notification delivery | `lib/notices/`, `lib/notifications/`, `packages/platform/` |
| Writing and magazines | `lib/writing/`, `components/writing/`, `components/student/`, magazine schemas |
| Public school content and website integration | `lib/schools/`, `lib/public/`, `lib/admissions/` |
| Portfolios and public people profiles | `lib/portfolio/`, shared portfolio schemas |
| Organisers and opportunities | `lib/talent/`, `components/talent/`, `app/organizer/` |
| Training | `lib/trainings/`, `components/trainings/` |
| Media and uploads | `lib/media/`, `components/media/` |
| Nepal location data | `lib/location/`, `components/location/` |
| App infrastructure and general helpers | `lib/infrastructure/`, `lib/shared/` |
| CAS and internal exams | `packages/cas/`; app routes under school, teacher, parent, and student areas |
| Curriculum inputs | Root `data/curriculum/sources/`, `compiled/`, and `school-seeds/` |
| Operational scripts | Root `scripts/`; [maintenance guide](../operations/maintenance.md) |

In this table, `app/`, `components/`, `lib/`, and `models/` paths are relative to `apps/pravyo/`; paths prefixed with `apps/pravyo/`, `packages/`, `data/`, or `scripts/` are relative to the repository root.

## Role surfaces

| Actor | Main entry points |
| --- | --- |
| Public | `/`, `/events`, `/schools/[id]`, `/students/[id]`, `/writings/[id]`, `/verify`, `/search` |
| Platform admin | `/admin/*` |
| School admin | `/school/*`, including CAS and internal-exam areas |
| Teacher | `/teacher/*`, including assigned assessment/internal-exam work |
| Student | `/student/*`, including published learning records |
| Parent / guardian | `/parent/*`, with explicitly linked child context |
| External organiser | `/organizer/*`; applications and approval have their own lifecycle |

A school is represented by its school-admin account; do not invent a parallel School collection when following a foreign key. Teacher, student, and parent identity and membership rules have distinct schemas. Read [IEMIS identity](iemis-identity.md), [academic years and portfolios](../product/academic-year-and-portfolio.md), and the current authorization code before changing ownership behavior.

## Deployment record

The repository records Vercel application root `apps/pravyo`, region `bom1`, one MongoDB-backed app, and the public brand origin `https://www.praavyo.com`. Configuration in source is not independent verification of hosting dashboard state. Local settings are in `apps/pravyo/.env.local`; deployed secrets are managed in hosting settings.

Visible brand: Praavyo. Existing technical names remain `pravyo` and `@pravyo/*`.
