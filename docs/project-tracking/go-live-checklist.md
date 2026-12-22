# Go-live checklist

Baseline created 2026-12-21. **Status: unverified.** This is the template for the next identified release, not a claim that the product is offline or has never launched. No candidate, target, or launch date was supplied for this documentation task.

Release ID: not assigned. Candidate revision: unknown. Target environment: unspecified. Release owner: unassigned.

## How to use this checklist

Copy a dated candidate record when preparing a release. Check an item only after recording who checked it, the date, environment/revision, and evidence. A blank box means unverified. Record `not applicable` with a reason when appropriate; a passing local command alone cannot satisfy a hosting or browser gate. Later code/config/data changes can invalidate earlier evidence.

## Candidate and automated checks

- [ ] Candidate revision, requested outcomes, changed paths, owner, and unresolved issues are recorded; pre-existing work is accounted for.
- [ ] Affected feature/shared/integration IDs are recorded against [project status](project-status.md); [backlog gaps](risks-and-backlog.md) and invalidated evidence are reviewed for this candidate. Source presence is not accepted as feature completion.
- [ ] Root `npm run check` passes; test skips and warnings are reviewed and relevant integration suites actually ran against disposable local MongoDB.
- [ ] `npm run build:isolated` passes for the candidate; verification output is not used as deployment output.
- [ ] Hosted CI results for the intended revision/runtime are inspected, rather than inferred from a workflow file or an earlier local run.

## User journeys and access

- [ ] Affected public and authenticated role journeys work on the selected test/preview environment using approved test data.
- [ ] Login/logout/recovery and role navigation work for the affected actors; recovery delivery is checked only with authorized recipients.
- [ ] Affected server endpoints reject wrong-role, wrong-school, wrong-owner/assignment, and unlinked-child access as applicable.
- [ ] Historical enrollment, transfers, portfolios/provenance, and published report visibility/snapshots are checked where the candidate can affect them.
- [ ] Shared UI/API/helper changes have representative consumer regression evidence; affected phone/desktop, keyboard, language, and print behavior is checked with current [visual evidence](screenshot.md).

## Services and recovery

- [ ] Actual hosting root/build settings, deployment environment, origin/auth URLs, domain/TLS, and deployed configuration names are verified without exposing secrets.
- [ ] Required database, storage, email, realtime/rate-limiting, and push services are verified for the release scope; unused optional services are explicitly marked not applicable.
- [ ] No accidental admin/demo seeding is enabled. Required indexes/migrations have a separately reviewed, authorized plan and recovery path.
- [ ] Backup retention and a recent restore drill into a separate target are evidenced, including relevant database and media recovery. See [backups](../operations/backups.md).
- [ ] Previous healthy deployment, code/data compatibility, rollback trigger, operator, and recovery steps are recorded in [deploy.md](deploy.md) or the linked release record.

## Release and observation

- [ ] The owner has authorized this deployment and any separate operational writes or real outbound tests needed.
- [ ] Deployment ID, deployed revision, environment, date, and operator are recorded.
- [ ] Post-release smoke checks and error/service monitoring observations are recorded, with a support/recovery owner and rollback decision if needed.

## Evidence record

For each completed gate, record: `gate / result / candidate revision / environment / date / checker / evidence / remaining limitation`. Link the record from the [audit log](audit-log.md). Keep private screenshots, service details, and credentials out of tracked records.

Tracking tasks do not check off release gates: documentation/structural inventory/tooling evidence does not establish product launch readiness. Record only candidate-specific acceptance and operational results.
