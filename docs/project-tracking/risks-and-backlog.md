# Open gaps and backlog

Baseline recorded 2026-12-21 during `T-002`. This register tracks known uncertainty and work candidates across the project. It is not a list of newly proven runtime vulnerabilities or an approved feature roadmap. No severity is inferred from a missing record.

| ID | Type / affected IDs | Current state and evidence | Proposed owner role / next action | Close when |
| --- | --- | --- | --- | --- |
| G-01 | Evidence gap; all role features | Current comprehensive authenticated browser/journey evidence is absent from this tracking baseline; prior architecture review excludes it. | Engineer/QA: select the affected journey with the next requested change; record allowed/denied and mobile/print cases as relevant. | Candidate/task-specific checks are evidenced; avoid claiming all journeys from one screen |
| G-02 | Release evidence; S-05/I-11 | Hosted CI run for the intended revision/runtime is unverified; workflow source exists. | Release owner: inspect actual CI results when preparing a candidate. | Named run/revision/runtime and result recorded |
| G-03 | Operations evidence; S-06/I-01/I-05 | Backup retention/settings and a restore drill are not evidenced here. | Operations owner: verify configuration and a separate-target restore under its own operational scope. | Dated database/media recovery evidence and retention recorded |
| G-04 | Documentation drift; F-04/F-15 | Older IEMIS/realtime domain notes contain pre-restructure path examples, including app-root `lib/iemisRegistry.js` and `lib/realtimeBus.js`; current paths are feature-grouped. | Engineer/docs: use current feature/inventory paths now; update the affected domain guide when touching its workflow. | Relevant guide's source/command pointers rechecked; behavioral prose remains evidence-based |
| G-05 | Release evidence; I-02/I-03 | Actual hosted root/env scopes/origins/domain/deployed revision have not been checked by tracking tasks. | Release owner: verify the concrete candidate/target through hosting access. | Non-sensitive deployment/configuration evidence recorded |
| G-06 | Business unknown; S-06/all paid services | Active plans, actual costs, renewal owners, pricing/adoption targets are unknown. | Project owner: supply actual invoice/usage/decision evidence as needed. | Known values and ownership recorded in accounting/requirements; no invented totals |
| G-07 | Coverage limit; F-01-F-29/S-01-S-05 | Source and test presence are indexed; per-feature acceptance completeness and coverage metrics have not been measured. | Engineer/QA: establish meaningful behavior evidence for the selected feature, then update its row. | Relevant acceptance evidence is recorded; test count alone does not close the gap |
| G-08 | Change coordination; whole worktree | A broad restructure and existing edits predate both tracking tasks and remain outside their ownership. | Project owner/engineer: preserve existing changes; review/commit/release only under a concrete request. | Owner-reviewed changes are identified and their own checks/release state recorded |

## Adding an item

Use a stable gap/issue ID, type (`confirmed defect`, `evidence gap`, `hypothesis`, `proposal`, or `operational dependency`), affected feature/shared/integration IDs, observed trigger, source/evidence/date, practical impact, owner role, next action, acceptance evidence, and status. Confirm a historical audit finding in current source before labeling it a current defect.

Confirmed access/data failures and blocked journeys take precedence over polish when scheduling. Do not turn all gaps into immediate implementation tasks; link selected work into [phases](phases.md) with a [change brief](change-template.md). New product functionality needs an explicit requirement. Record closed items with task/evidence links rather than silently deleting their history.


T-020: Decide how to handle existing private independent writing, since drafts and deliberately hidden posts share a status. No production data was changed. Verify and address the delay from cached public writing after hiding before relying on immediate removal. See [audit log](audit-log.md#t-020---independent-student-writing---2026-12-29).


T-021: Verify the student Wall feed and desktop sidebar toggle in an authenticated browser at desktop and mobile widths before release. Teacher and other dashboard layouts should remain unchanged.


T-022: Verify recovery-email code delivery and confirmation on a deployed version using an approved test student and email. Local tests use synthetic data and mocked delivery.


T-023: Verify ellipsis, Read more and opening the full writing on the student Wall at desktop and mobile widths with an approved synthetic account.

- T-024: verify bachelor-year signup, editing, and event eligibility on preview; existing school-grade event filters may not include bachelor levels.

- T-025: check Khoj compact rows, long content, menus and toolbar on phone and desktop in student and public journeys.


T-026 daily attendance: validate authenticated teacher journeys at phone and desktop sizes and deployed behavior. A day must be started on that Nepal day; saved roster snapshots do not automatically add later enrollments. Review historical entry and roster corrections before broad rollout.

- T-027: check Super Admin school IEMIS display on desktop and phone in an authenticated browser and after deployment.

- T-028: failed sign-ins have no school attribution; design and verify safe attribution before displaying school-specific counts. Validate support UI on phone and desktop, audit support-note retention and access, evaluate aggregate-query cost at scale, and check deployment before rollout.

- T-029: failed sign-ins still have no school; the school visit counts were not tried with many schools.
