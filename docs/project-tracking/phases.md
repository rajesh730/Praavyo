# Phases and current work

Updated 2026-12-25. The product already has implemented features. These stages organize safe ongoing delivery; they do not claim that development starts from zero or that an existing deployment is launch-ready.

Statuses: `proposed`, `planned`, `in progress`, `blocked`, `verified locally`, `verified on preview`, `deployed`. A stage passes only with its stated evidence. Local documentation completion does not require deployment.

## Existing project baseline

The existing product spans 29 feature and six shared/operating areas in [project status](project-status.md), with source/test ownership in [feature map](feature-map.md). Source is present for these areas; earlier aggregate local tests/build are recorded in [verification](verification.md). Current per-feature browser/live acceptance is not established. The stages below organize further work across this existing product rather than representing its entire development history.

| Stage | Outcome and scope | Owner role | Dependencies | Exit evidence | Status |
| --- | --- | --- | --- | --- | --- |
| P0 - Whole-project context | Maintain feature/shared/service registers, source inventory, task boundaries and evidence. | Coding assistant; owner maintains priorities | Current guides, file tree, and worktree inspected | Source inventory fresh, records linked, tooling checks pass, handoff recorded | Verified locally; T-001/T-002 complete, maintained per subsequent task |
| P1 - Verify one selected journey | Demonstrate the next owner-selected user workflow and its access boundaries on local/test data. | Engineer; owner selects journey | A concrete request and test identities | Relevant tests and browser evidence for that journey; unresolved defects recorded | Proposed; journey not selected |
| P2 - Deliver focused increments | Implement prioritized feature/fix requests without incidental cross-feature changes. | Engineer/design role as needed | Per-task brief and known dependency impact | Acceptance evidence, task diff reviewed, affected docs updated | Proposed; repeats per request |
| P3 - Prepare a release | Verify a particular candidate against [go-live gates](go-live-checklist.md). | Engineer and release owner | Candidate revision, test environment, service/recovery evidence | Dated pre-deployment gate results and rollback plan for that candidate | Proposed; unscheduled, candidate unknown |
| P4 - Release and observe | Perform an authorized release and verify real user journeys and service health. | Release owner | P3 evidence and explicit deployment authorization | Deployment record, smoke checks, monitoring observation, rollback decision | Proposed; unscheduled, no deployment authorized here |

## Current queue

| ID | Outcome | Scope / exclusions | Owner role | Dependency / next action | Acceptance evidence | Status |
| --- | --- | --- | --- | --- | --- | --- |
| T-001 | Make project context and task boundaries reusable. | Tracking docs and three documentation entry points; no runtime edits | Coding assistant | No remaining task step; use the process for the next requested task | [Audit entry](audit-log.md#t-001---project-tracking-folder---2026-12-21) | Verified locally; complete |
| T-002 | Track the whole project and keep the source inventory fresh. | Feature/shared/data/service/test/operations registers, docs and inventory tooling; no product runtime edits | Coding assistant | No remaining task step; keep affected records current with the next request | [Audit entry](audit-log.md#t-002---whole-project-tracking-baseline---2026-12-21) | Verified locally; complete |
| T-004 | Results that families can trust and schools can publish easily. | Phase 1 correct cards, phase 2 easier publishing, phase 3 local subject (Grade 5 outcomes: the owner adds them later); CAS and the internal exam stay separate | Coding assistant; owner checks each phase | Owner checks phase 2; the local subject waits for the owner's go | [Audit entry](audit-log.md#t-004---correct-result-cards-results-plan-phase-1---2026-12-23) | Phase 1 and [phase 2](audit-log.md#t-005---easier-publishing-results-plan-phase-2---2026-12-24) verified locally; phase 3 not started |
| T-006 | Every screen reads well on a phone. | All roles and public pages; colours, printed formats, rules and permissions stay | Coding assistant; owner checks | Owner checks, then releases | [Audit entry](audit-log.md#t-006---phone-layout-of-every-screen---2026-12-25) | Verified locally; not committed, not released |

No additional feature priority is assumed. P1-P4 are a proposed delivery sequence, not approved scope or promised dates. Existing audits and the restructure's pending work are not automatically new tickets.

The project-wide [gaps/backlog](risks-and-backlog.md) keeps uncertainty and candidates visible. Select items into this queue only with a concrete objective and acceptance evidence; keep unrelated work out of a feature task.

## Add a work item

Give it a stable ID, requested user outcome, precise scope/exclusions, proposed owner role, dependencies, observable acceptance evidence, status, and next action. Link its [change brief](change-template.md). Estimate only after the relevant path is understood; record an estimate range and confidence if useful. There is no delivery estimate for unspecified work.

Prioritize confirmed access/data failures and blocked user journeys before polish. Record unrelated findings with evidence and a next action; keep hypotheses labeled until checked. If a task is blocked, state the blocker and the smallest action that can resolve it.

- T-024: bachelor signup implemented locally; verify the signup and details journeys in a browser and on preview before release.

- T-025: Khoj compact list implemented locally; verify student and public layouts on desktop and phone.

- T-026: daily class attendance implemented locally; next verify authenticated teacher journeys on desktop and phone, then review historical roster limitations before release.

- T-027: school IEMIS displayed in Super Admin school list locally; verify the list on desktop and phone before release.

- T-028: school support overview and follow-up implemented locally; validate authenticated desktop/phone journeys and investigate school-level failed sign-in attribution and query scale before release.

- T-029: T-026 to T-028 finished. Next: phase 2 of docs/product/student-side-plan.md (Khoj research and the school's review).

- T-030: phase 2 part 1 of the student side done. Next: Khoj research topics (part 2).
- T-031: phase 2 of the student side done. Next: phase 3, My Profile and the visitor page.
- T-032: phase 3 of the student side done. Next: phase 4, who can see a profile.
- T-033: phase 5 of the student side done before phase 4, on the owner's word. Next: phase 4, who can see a profile.
- T-035: phases 4, 6, 7 and 8 of the student side done. Later: recommendations from organisers.
- T-036: My CV and the new certificate cards.
- T-037: five designs and four colours for My CV.
- T-038: the school can answer absence notes too, and a grade without a class teacher can send them.
- T-039: the attendance register has names on the left and the status on the right.
- T-040: a class teacher can fill in a forgotten attendance day, up to 7 days back.
- T-041: the Free Training list shows emails, for the owner's own mail to registered students.
- T-042: text messages between classmates: the class, groups and one to one. A school sees reports and can turn it off.
- T-043: students without a school follow each other, and write once both follow.
- T-044: students to follow are shown as a list.
- T-045: a piece of writing can be sent in Messages.
- T-046: Follow in the search results.
- T-047: three dots on top of Messages make a group.
- T-048: the number of likes is shown to every reader.
- T-049: an ID to share, and easier search.
