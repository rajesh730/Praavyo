# Integrations and service register

Indexed 2026-12-21 from repository configuration, the [environment guide](../setup/environment.md), and selected adapter imports/configuration names. No live provider account, credentials, health, price, or subscription was inspected. All live statuses below are **unverified**.

| ID | Service / purpose | Source entry | Configuration group / affected areas | Live evidence still needed |
| --- | --- | --- | --- | --- |
| I-01 | MongoDB persistence | `packages/db/connect.js`, app `lib/infrastructure/db.js` | `MONGODB_URI`; all database-backed features | Target/environment, connectivity, required indexes, backups/restore; routine tests use loopback disposable DB |
| I-02 | Hosting, domain, origins | App `vercel.json`, `next.config.mjs`; hosting project settings | `NEXTAUTH_URL`, `NEXT_PUBLIC_SITE_URL`; one app root, recorded `bom1` region | Actual root/build config, deployed revision, DNS/TLS/redirects; [deploy record](deploy.md) |
| I-03 | Authentication/session and recovery configuration | `packages/auth/`, app `lib/auth/` | Auth configuration names in environment guide; F-01 and every protected feature | Role sessions, URL/cookie/origin behavior, recovery and status transitions on approved test identities |
| I-04 | SMTP or Resend email | App `lib/infrastructure/emailService.js` | SMTP or Resend names and sender settings; approval/credentials, recovery, notices, portfolio verification | Active provider/sender and authorized-recipient delivery; never send a real message as an incidental check |
| I-05 | R2-compatible object storage | App `lib/media/r2Storage.js` | `R2_*`; S-02, writing, profiles, report artwork, uploads | Active private/public bucket setup, upload/read visibility, retention/recovery |
| I-06 | Redis-backed realtime and rate limiting | `packages/platform/realtimeBus.js`, `packages/auth/rateLimit.js`, app adapters | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`; F-01/F-15 and other consumers | Multi-instance delivery/limits and fallback behavior; per-instance fallback is not distributed evidence |
| I-07 | Standards-based Web Push | `packages/platform/webPush.js`, `packages/ui/devicePush.js`, app client/push helpers | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`; F-15, S-01 | Consent, subscribe/unsubscribe, signed-in device ownership, delivery and expired subscriptions |
| I-08 | Notice translation | App `lib/notices/noticeTranslation.js`; shared NoticeTranslation | `ANTHROPIC_API_KEY`; F-13 | Provider availability, permitted content, cache/language/error behavior; no API call made here |
| I-09 | External school websites consuming Praavyo | App `app/api/v1/website/`, `lib/public/websiteApiAuth.js` and website helpers | School-managed API key records, not a new env file; F-20/F-21/S-06 | Key scope/revocation, allowed public fields, pagination and consumer compatibility |
| I-10 | External font/map browser resources | App `app/globals.css`, `lib/location/googleMapEmbed.js` | Referenced font resources and permitted map embeds; S-01/S-03/F-20 | Relevant page rendering, language fallback, embed behavior and blocked-network behavior |
| I-11 | CI and local verification infrastructure | `.github/workflows/verify.yml`, `scripts/shared/local-mongo.mjs` | Node/npm/MongoDB test prerequisites; S-05 | Hosted run for the exact revision and runtime matrix; local result is separate evidence |

Paths beginning with `app/` or `lib/`, and app configuration filenames, are relative to `apps/pravyo/`. Exact environment variable names live in the owning environment guide; keep secret values out of every tracking file.

## Change procedure

For an adapter/configuration change, record the integration ID, feature IDs/consumers, target environment, fallback/error behavior, data sent/stored, relevant tests, and any external side effect in the task brief. Local checks should mock/disable external delivery or use the approved isolated harness. Verify actual hosting/provider state only when that task requires and authorizes it.

Record non-sensitive provider check results in [verification](verification.md) and release evidence in [deploy](deploy.md). Put confirmed actual costs/renewals in [accounting](accounting.md); source presence is not billing evidence. Required/optional service use depends on the affected workflow; do not enable every integration just to fill this register.
