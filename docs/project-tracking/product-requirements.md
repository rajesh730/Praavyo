# Product requirements

Baseline recorded 2026-12-21 from [product scope](../product/scope.md) and the [project map](../architecture/project-map.md), expanded during T-002. This is the working requirements summary for the whole project. [Project status](project-status.md) and the [feature map](feature-map.md) provide stable IDs and source/test traceability. Source presence is not end-to-end acceptance or launch certification.

## Purpose and users

Praavyo brings school life, student identity and portfolios, communication, events, and assessment into one multi-school application. Schools manage institutional records and workflows; teachers work within their assignments; students and linked guardians access the information appropriate to them. Public visitors and organisers have separate publication and opportunity surfaces. Platform administrators manage platform-level work.

## Existing scope

| Area | Required product boundary |
| --- | --- |
| School onboarding and records | Preserve approval/setup, institutional identity creation, students, teachers, and guardian links/access cards. |
| Identity and academic history | Keep IEMIS identity, academic-year progression, promotion, transfer, and historical enrollment consistent. |
| School life and communication | Preserve events, performance programs, certificates, notices, and messaging with their intended audiences. |
| Student voice and long-term work | Preserve writing, magazines, journeys, portfolios, verification, and public/private visibility. |
| Public presence and opportunities | Preserve public school/people profiles, website integration, training, and organiser workflows. |
| CAS | Existing Grades 1-5 assessment, assignment, reporting, and publication rules. |
| Internal exams | Existing Grades 1-10 workflows, with their own grading, editing, and publishing rules. |

## Requirement-to-feature traceability

| Product responsibility | Feature/shared IDs | Acceptance boundary |
| --- | --- | --- |
| Institutional identity and school operation | F-01-F-08 | Correct approval/registration, school/assignment/child scope, academic structure, and current/historical records |
| Events, recognition, communication | F-09-F-16 | Owned/audience-correct event/program participation, results/certificates, notices/messages, durable delivery and seen state |
| Student expression and lifelong record | F-17-F-19 | Author/editor ownership, publication, provenance, public/private portfolio and source-derived journey |
| Public presence and opportunities | F-20-F-24 | Explicit public projection, school inquiry routing, organiser approval/discovery, training registration |
| Assessment and family learning access | F-25-F-27 | Distinct CAS/internal-exam rules, assigned writes, saved publication snapshots and permitted readers/print |
| Platform governance and public information | F-28-F-29 | Privileged administration/diagnostics/audit and appropriate feedback/FAQ/policy visibility |
| Consistency and reliable operation | S-01-S-06, I-01-I-11 | Usable role/mobile/print flows, source boundaries, isolated checks, service/recovery/release/cost evidence |

Every feature task must name its actor/journey and these IDs, then apply R-01 through R-06 where relevant. The [actor/access map](data-and-access.md) records role and data boundaries; the [verification ledger](verification.md) records results. Role route availability does not itself establish permission to a record.

Attendance, fee collection, payroll, a full LMS, and a separate CAS deployment are not added by this tracking task. Future additions require an explicit requirement and a justified school workflow. The [cost ledger](accounting.md) tracks project operations; it does not create school accounting functionality.

## Requirements that apply to every change

| ID | Requirement | Acceptance evidence |
| --- | --- | --- |
| R-01 | A user sees and changes only records authorized for their role, school, assignment, ownership, and child relationship. | Positive and denied access cases for the affected endpoint/journey. |
| R-02 | Existing historical enrollment, provenance, and published snapshots retain their meaning. | Focused regression evidence for affected current/historical readers and publication behavior. |
| R-03 | A requested feature change preserves unrelated journeys and shared contracts. | Recorded scope, consumer review for shared edits, and final task-diff review. |
| R-04 | A screen makes the main action, saving/result state, validation, and recovery understandable. | Browser review of the affected normal, empty, error, loading, and permission states as relevant. |
| R-05 | Affected mobile, keyboard, language, and print use remains usable. | Appropriate viewport/input/language/print checks, as selected in [design](design.md). |
| R-06 | Verification is reproducible and isolated from school data and real outbound operations. | Exact checks and environment recorded in the task; local evidence distinguished from live evidence. |

## Adding or changing a requirement

Use the [change brief](change-template.md) to record the problem, actor/journey, feature IDs, expected behavior, exclusions, measurable acceptance criteria, dependencies, and affected data/access rules. Put the delivery item in [phases](phases.md); keep unselected proposals in [backlog](risks-and-backlog.md). Record consequential tradeoffs in [decisions](decisions.md). A new feature needs a new stable register row and source/test ownership; an existing feature's old evidence must be rechecked if its contract changes.

Do not treat historical proposals as accepted scope. Confirm observed behavior in the relevant code and tests; record any difference between intended and implemented behavior before changing it.

Business measures such as school adoption, pricing, retention, service targets, and launch dates remain unspecified in this baseline. Add them when the owner supplies a decision or measured data; do not invent targets to fill this document.

Independent signup supports school levels through Grade 12 and bachelor years 1–4; bachelor year is required. Existing signup governance remains in force (T-024).
