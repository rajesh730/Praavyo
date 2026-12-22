# Deployment working record

Baseline indexed 2026-12-21. This task does not deploy. Use [environment settings](../setup/environment.md), [commands](../setup/commands.md), [maintenance](../operations/maintenance.md), and [backups](../operations/backups.md) for their detailed procedures.

## Repository configuration versus live evidence

| Item | Repository record | Live verification |
| --- | --- | --- |
| Application | One Next.js app, hosting root recorded as `apps/pravyo` | Not checked by this task |
| Hosting region | `bom1` in [vercel.json](../../apps/pravyo/vercel.json) | Hosting dashboard not checked |
| Public origin | `https://www.praavyo.com` in existing project documentation | DNS, TLS, redirects, and deployed revision not checked |
| Environment | Local source: `apps/pravyo/.env.local`; hosted values belong in hosting environment settings | Preview/Production settings not checked; never copy values into this record |
| CI | [verify.yml](../../.github/workflows/verify.yml) defines checks and isolated builds; it does not deploy | Hosted run not checked by this task |

Do not infer current hosting settings from repository configuration. Do not deploy `.next-isolated` output: it is verification output built with disposable local data and integrations disabled.

## Prepare an authorized release

1. Identify the exact candidate revision, requested outcome, release owner, target environment, affected feature/shared/integration IDs, and known pre-existing work. Use [project status](project-status.md), [integrations](integrations.md), and [verification](verification.md) to identify evidence gaps. Open the [release checklist](go-live-checklist.md); complete pre-deployment gates before deploying, then record deployment and observation afterward.
2. From the root, use `npm ci` when installation is needed, then `npm run check` and `npm run build:isolated`. Confirm a local `mongod` prerequisite; never substitute the school DB to make verification pass.
3. Record test counts/skips only from that run. Exercise affected role journeys on an approved test/preview environment, including denied access and relevant shared consumers.
4. Verify actual hosting root/install/build settings, environment names/scopes, origin/auth URL alignment, and required services through the appropriate hosting access. Record outcomes without secret values.
5. Check whether the release changes schemas, indexes, stored data, or client compatibility. Any operational data change needs its own reviewed scope, recovery evidence, and authorization; it is not part of a normal app deploy.
6. Identify the previous healthy deployment and a compatible rollback path. Complete the concrete reviewable release record before a deployment approval step, if one is required.
7. Deploy only within the owner's authorization. Capture the deployment identifier/revision and post-release checks; update the gate and audit records.

## Release record template

```text
Release ID / task:
Date and operator:
Candidate revision / environment:
Affected journeys and requirements:
Local checks and evidence:
Preview/browser evidence:
Hosted CI run:
Hosting configuration verified (names/status only):
Required migrations/index changes and separate approval, if any:
Backup/restore evidence:
Known limitations / deferred issues:
Previous healthy deployment / rollback compatibility:
Deployment authorization:
Deployment ID / URL / deployed revision:
Post-release smoke checks and monitoring observation:
Rollback trigger, decision, and result if used:
```

## Recovery boundary

A hosting rollback changes application code; it does not undo database writes, migrations, sent messages, or media changes. Check compatibility before rollback. Restore data only under a separately scoped recovery operation; use a separate restore target for drills as described in the backup guide.

Neither tracking task deploys. T-001 changes documentation; T-002 adds documentation/inventory verification tooling. New source-path inventory checks are included in root `npm run check`; they establish index freshness, not live correctness.
