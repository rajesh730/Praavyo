# Whole-project status

Baseline indexed 2026-12-21 during `T-002`. This is the current project register. Use [feature-map.md](feature-map.md) for source/test entry points and [repository-inventory.md](repository-inventory.md) for the complete maintained file index. Update the affected row when behavior, ownership, validation, or remaining work changes.

## What the status means

- **Source present**: the current repository has the named routes/helpers/models. It does not mean every requirement or edge case is complete.
- **Local evidence**: an identified command/check passed for a stated revision or worktree. The [verification ledger](verification.md) distinguishes historical results from checks rerun now.
- **Browser verified** and **deployed verified** need their own dated journey/environment evidence. Neither is established for all features by this baseline.
- There is no reliable whole-product completion percentage or release date in the supplied records. Product scope exists; per-feature acceptance and live readiness still need evidence.

## Product feature register

All rows below are **source present** as indexed from the current tree and existing product guides. Current end-to-end/browser/deployed status for every row is **unverified in this register**. Earlier aggregate test/build evidence is `E-ARCH-20261221`, not a per-feature sign-off. The final column is a validation prompt for relevant future work, not an approved implementation backlog.

| ID | Area | Main actors | Next acceptance evidence to record when this area changes |
| --- | --- | --- | --- |
| F-01 | Sign-in, credentials, recovery, institutional registration | All account roles | Allowed/denied sessions, recovery, and institutional identity creation; T-022 recovery confirmation fixed locally, live email/browser acceptance unverified |
| F-02 | School onboarding/approval and platform user management | School, platform admin | Application/approval/status transitions and suspended-school restrictions |
| F-03 | School configuration, grades, sections, subjects, settings audit | School, teachers where permitted | Changed settings persist; unsupported/removed-grade access remains constrained |
| F-04 | Student records, bulk registration, IEMIS identity | School, assigned teachers | Duplicate/identity checks, tenant scope, and linked/history consumers |
| F-05 | Teacher records, memberships, assignments, record shares | School, teachers | Membership scope, assignment updates, and share visibility |
| F-06 | Guardians, links, rosters, cards, imports, assisted access | School, linked guardians | Linked/unlinked child and granular permission cases |
| F-07 | Academic years, promotion, correction, undo | School | Current enrollment and retained historical records after each transition |
| F-08 | Student transfers and transfer-out | School, student, guardian | Request/release/admit/cancel paths and former-school history |
| F-09 | Event discovery, ownership, invitations, capacity, participation | Public, schools, teachers, students, guardians, organisers | Allowed registrations, refusal/no-write cases, and audience/ownership scope |
| F-10 | Competition rounds, submissions, progression, results | Event managers and participants | Round transitions, result permissions, and linked certificates |
| F-11 | Performance programs | School/event managers, students | Program membership, visibility, and certificate behavior |
| F-12 | Certificates, public verification, revocation | Issuers, recipients, public verifiers | Issue/verify/revoke behavior and fixed-format output |
| F-13 | Notices, audiences, receipts/responses, translation | School/platform publishers and recipients | Intended recipients, language/cache behavior, and responses |
| F-14 | School/guardian messaging | Schools, linked guardians | Participant/child scope, message flow, and notification state |
| F-15 | Durable notifications, realtime, push | Authenticated roles and relevant public feeds | Persist-before-delivery, correct recipients, reconnect, and device state |
| F-16 | Work indicators and reading/seen state | School, teacher, student, guardian | Count/seen semantics across navigation, refresh, and devices |
| F-17 | Student writing, free-writing desk, publishing | Students, reviewing teachers/schools, public readers | Author/edit/review boundaries, rendering, and school-era provenance; T-020 independent posting, T-021 student Wall layout and T-023 preview cue changed locally; browser/deployed acceptance and existing private records pending |
| F-18 | Magazines, issues, submissions, editorial desks | Students, teachers, schools, public readers | Submission/selection/publication and issue visibility |
| F-19 | Journeys, lifelong portfolios, verification, export | Students, teachers, linked guardians, permitted viewers | Public/private ownership, source-derived history, and exports |
| F-20 | Public school/student/teacher profiles, showcase, gallery | Public, record owners, schools | Publication/visibility rules and private-field exclusion |
| F-21 | Homepage, search, public feed, events hub, winners, student voices | Public | Published-only content, filters, links, and small-screen behavior |
| F-22 | School inquiries and admissions | Public applicants, school | Intake limits, tenant routing, admission state, and recipient notifications |
| F-23 | Organisers, talent catalogue, opportunities, discovery requests | Organisers, platform admin, schools, students | Approval/ownership, student visibility, and request permissions |
| F-24 | Training and registration management | Public/eligible registrants, schools, platform admin | Registration/management permissions and notification delivery |
| F-25 | CAS: curriculum/themes, exams, assignments, marks, progress, reports | Schools, assigned teachers | Grades 1-5 rules, stale-write/refusal cases, calculations, publication snapshots. NG, GPA and credit-hour rules: T-004, `E-T004-RESULTS`. Publishing, reminders and one-student correction: T-005, `E-T005-PUBLISHING` |
| F-26 | Internal exams: schemes, activities, assignments, marks, publication | Schools, assigned teachers | Grades 1-10 rules, locking, calculations, and published snapshots. NG and GPA rules: T-004, `E-T004-RESULTS`. Publishing, reminders and one-student correction: T-005, `E-T005-PUBLISHING` |
| F-27 | Published learning records and report printing | Students, linked guardians, permitted school/teacher readers | Published-only access, identity/history checks, and print output. Unpublished CAS marks hidden from families: T-004, `E-T004-RESULTS`. One alert per family and corrected cards: T-005, `E-T005-PUBLISHING`; no real device or paper seen |
| F-28 | Platform activity/sign-ins, audit, diagnostics | Platform admin | Privileged gates, filters, Nepal dates, safe details, service diagnostics |
| F-29 | Feedback, FAQs, contact, privacy, terms | Public, authenticated users, platform admin as applicable | Public/private submission/read permissions and correct published information |
| F-30 | Daily class attendance | Active class teachers | Daily roster, school/class access, concurrent corrections; browser and deployment acceptance pending |

## Shared systems and operating responsibilities

| ID | Area and ownership | Current tracked state | Evidence / next check |
| --- | --- | --- | --- |
| S-01 | App shell, navigation, design tokens, print, PWA/offline | Source present. Phone layout of every role: T-006, `E-T006-PHONE` | [Design](design.md), [screenshots](screenshot.md); print, a real phone, and organiser and Super Admin with real records still need a check |
| S-02 | Media, uploads, storage references, cleanup | Source present | [Integrations](integrations.md), [data contracts](data-and-access.md); ownership and lifecycle regression |
| S-03 | Location, Nepal dates, QR, pagination, validation, client state | Source present | Feature consumers and app helper tests; preserve locale/format contracts |
| S-04 | Workspace packages, DB wrapper, auth, HTTP/server transports | Source present; architecture checks have recorded evidence | [Architecture](architecture.md), [data/access](data-and-access.md), [verification](verification.md) |
| S-05 | Root commands, environment isolation, CI, curriculum/data tools, maintenance/imports | Source present; inventory/tooling checks tracked separately | [Inventory](repository-inventory.md), [commands](../setup/commands.md), [maintenance](../operations/maintenance.md) |
| S-06 | Documentation, business material, costs, backups, releases, private records | Current guides and historical records present; live/cost/recovery facts unverified | [Backlog/gaps](risks-and-backlog.md), [costs](accounting.md), [deploy](deploy.md), [go-live](go-live-checklist.md) |

## Current work and outstanding evidence

Task state is in [phases.md](phases.md), changes in [audit-log.md](audit-log.md), unresolved gaps in [risks-and-backlog.md](risks-and-backlog.md), and durable tradeoffs in [decisions.md](decisions.md). Hosting, costs, recovery, hosted CI, and comprehensive role/browser acceptance remain explicitly unverified. Existing restructure edits remain owner work; indexing them does not mark them committed, deployed, or fully reviewed.

When a feature changes, add its task/evidence reference and remaining issue to this register; replace its baseline status with the strongest status actually demonstrated. Add new feature IDs without renumbering existing ones. A new inventory path does not automatically create or complete a product requirement.

T-024 (F-01, F-04): independent signup and self-edit now accept bachelor years 1–4 locally; browser, event eligibility and deployed acceptance require recheck.

T-025 (F-21, student Khoj): compact divided word list implemented locally for public and student readers; phone, desktop and deployed visual acceptance need recheck.

- T-027 (F-02/F-03): school list exposes the saved school IEMIS number to Super Admin; browser and deployed acceptance remain pending.

- T-028 (F-02/F-28/F-29): school support overview and follow-up available locally; school-specific failed sign-in attribution, browser and deployed acceptance remain unverified.

- T-029 (F-02/F-28/F-29/F-30): daily attendance, school IEMIS and school support checked in a local browser at phone and laptop size.

- T-030 (F-20/F-21): the school's review of one and the same piece, checked in a local browser.
- T-031 (F-20/F-21): Khoj research topics, checked in a local browser; a real picture upload was not tried.
- T-032: the career page and recommendations, checked in a local browser; real picture uploads were not tried.
- T-033: the student's top bar, My School and the Wall's side cards, checked in a local browser.
- T-035: who can see a profile, student search, attendance and absence notes, likes, comments and sharing, events by who runs them, and Report a mistake, checked in an isolated preview.
- T-036: My CV (made from the profile, changed beside it, PDF) and the student's certificate cards, checked in an isolated preview.
- T-037: My CV has five designs (Sidebar, Classic, Header, Journey, Showcase) on real A4 pages, and a PDF whose words a computer can read. Checked in an isolated preview.
- T-038: absence notes reach the school (Inbox, Absences); the class teacher or the school accepts, and the days become Leave by themselves. Checked in an isolated preview.
- T-039: the register is one row per student, with Save at the end and a clear note that a saved day can be changed.
- T-040: a forgotten attendance day of the last 7 days can be filled in; older days cannot be started, saved days can always be changed.
- T-041: Free Training shows each registered student's email and copies those with a seat. The class time is not fixed; the owner emails them.
- T-042: students of a school write text messages to their class, in groups they make and one to one. No photos, voice or calls (owner).
- T-043: following and messages for students without a school (owner). Not open to everyone: both must follow, and levels are kept apart.
- T-044: students without a school see students to follow as a list with a Follow button (owner: like LinkedIn).
- T-045: Share on student writing has "Send in Messages" (owner): class chat, groups and friends.
- T-046: a student without a school can search a student and follow from the results (owner).
- T-047: Messages has a search box and three dots with "Make a group" on top (owner); the row in the list is gone.
- T-048: everyone who can read a piece sees how many likes it has (owner; before, only the writer).
- T-049: every student has a short ID on the profile (`kiran-4821`) to share and search (owner). It is not the sign-in ID.
- T-034: the "registration is open" notice of the free training is ready in lib/freeTraining/announceTraining.js (not sent), and the page description follows the day.
