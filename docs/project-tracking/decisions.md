# Durable decisions

Recorded 2026-12-21. Existing system decisions below are summarized from current repository guides; this task does not claim to have made those earlier architecture decisions. Add a dated decision when it will help a later contributor understand a non-obvious constraint.

| ID | Decision / status | Reason and consequence | Source |
| --- | --- | --- | --- |
| D-001 | Existing: one app with internal workspace features | CAS and internal exams share app identity and persistence. Do not recreate a second app/deployment during feature work. | [System architecture](../architecture/system-architecture.md) |
| D-002 | Existing: pure core, shared server platform, exported package boundaries | Keep browser code safe and prevent dependency cycles; use owning packages rather than app-route imports. | [System architecture](../architecture/system-architecture.md) |
| D-003 | Existing: one local environment source and isolated verification | Root operations load the app environment; verification uses disposable loopback MongoDB with integrations disabled. | [Environment](../setup/environment.md) |
| D-004 | Existing: preserve module mode and app DB initialization | NextAuth interop, model registration, and app initialization can break even if an import looks interchangeable. | [Architecture](../architecture/system-architecture.md), [maintenance](../operations/maintenance.md) |
| D-005 | Adopted by T-001: one tracking folder that links to owning guides | The user requested reusable project context and fewer incidental changes. Keep current handoff/task evidence here without duplicating complete setup or domain documentation. | [Tracking start](README.md), [rules](rules.md) |
| D-006 | Adopted by T-001: scope brief and evidence-based completion | Identify intended files and shared impact before editing; review the task delta and report only checks actually performed. Ordinary authorized work does not acquire a new approval step. | [Change template](change-template.md), [audit log](audit-log.md) |
| D-007 | Adopted by T-002: stable project IDs plus generated path inventory | Track all feature/shared/service responsibilities manually with source/test ownership; generate exact file paths and check structural freshness through root commands/CI. Path generation never infers progress or reads private/configuration values. | [Project status](project-status.md), [inventory](repository-inventory.md), [integrations](integrations.md) |
| D-008 | Adopted by T-002: evidence and open gaps remain distinct from source presence | A file/test exists, a check passes, a browser journey works, and a service is live are separate facts. Retain old evidence; recheck only affected contracts instead of resetting or re-auditing everything. | [Verification](verification.md), [gaps/backlog](risks-and-backlog.md), [data/access](data-and-access.md) |

## 2026-12-22: Organisation offers pass one approval gate

Status: adopted (owner request).

- An organisation submits an event, a training, an opportunity or a request to meet a student. It is saved as waiting (`PENDING`, or `PENDING_ADMIN` for a request) and only the Super Admin is told.
- The Super Admin approves or rejects in Approvals. Rejecting needs a reason; the organisation corrects the offer and sends it again. Code: `lib/talent/organizerReviews.js`.
- Approval tells the matching schools only. Students, guardians and teachers hear about it when their school takes part or registers them.
- The organisation runs its own trainings with the same desk as Praavyo (`lib/trainings/trainingDesk.js`) and issues certificates that carry its logo and the school's. Its trainings are not on the public site.
- After approval an organisation can change dates and limits of an event, and only the deadline of a training.
- New fields are additive. Offers that were already published stay published.

## 2026-12-23: NG and GPA in both exams

Status: adopted (owner request).

- CAS (Grades 1-5) and the internal exam (every grade) are two separate things that share the grade bands and the rules below. There is no pass or fail.
- NG means below 35%, or "Didn't attempt" chosen by the school or the subject teacher. A blank only means "not entered yet" and is never turned into NG, zero or any other mark.
- NG has no grade point. The GPA is "-" until every counted subject has one. This replaces the internal exam's NG = 0.0 of 2026-11-19.
- A GPA is a number; a letter belongs to one subject.
- A counted subject needs credit hours before publishing, or "Not counted in GPA". When a grade has none at all, the internal exam counts every subject equally.
- Families see marks and progress only of exams whose card is published.
- Cards published earlier keep their stored marks and GPA.
- Code: `packages/core/casGrading.js` (`calculateGpa`, `subjectsWithoutCreditHours`), `internalExamResult.js`, and `packages/cas/lib/assessment/casResultSheet.js`.

## 2026-12-23: Publishing, correcting and announcing results

Status: adopted (owner request). For every school, and for CAS and the internal exam alike.

- A grade's cards go out together or not at all. The school publishes from the Publish results page of the exam, never a chosen few students.
- Published marks are locked, with one exception: the school corrects ONE student's card, with a reason. This narrows the earlier rule that every change needs Unpublish. The other cards stay out, and the old marks stay in the history.
- A correction changes marks, never what the exam covered: the printed full marks, credit hours and outcomes stay. Attendance, activities, and a card that joins several exams still need Unpublish.
- Each family hears of a result once. The same result published again rings nobody; a changed or corrected one tells only that family. An alert never carries a mark, a grade or the reason, because it shows on a lock screen.
- Marks are saved and published in transactions that hold the same rows, so the database must be a replica set.
- Code: `packages/cas/lib/report/` (`publishStatus.js`, `resultAlerts.js`, `cardCorrections.js`), `packages/cas/lib/internal-exam/internalCorrection.js`, `apps/pravyo/lib/exams/marksReminder.js`.

## Decision entry template

```text
ID / date / task:
Status: proposed | adopted | superseded
Problem and relevant constraints:
Decision and who made it:
Alternatives considered and practical tradeoff:
Affected contracts/features and migration needs:
Evidence / owning guide:
Condition for revisiting / supersedes:
```

Do not silently overwrite a consequential decision. Mark it superseded, link the replacement, and update the affected current guide. Routine local implementation choices do not need a decision record unless they establish a lasting constraint.
