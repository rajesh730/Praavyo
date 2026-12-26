# Environment settings

## One local source

The active local settings file is **`apps/pravyo/.env.local`**. Next.js loads it automatically. Operational scripts import [the shared loader](../../scripts/shared/load-environment.cjs), which resolves that same application directory independently of the shell's working directory.

Do not create a second root `.env.local`. Existing process variables take precedence. The loader follows Next.js environment precedence, including skipping `.env.local` when `NODE_ENV=test`.

The restructure preserved the application's settings exactly. The previous root settings were moved into ignored `docs/private/restructure-backup/previous-root-environment.txt` for local rollback reference. That file is never loaded by the application or scripts. Legacy `CAS_ORIGIN` and `PRAVYO_ORIGIN` entries had no active source consumers.

There is deliberately no committed `.env.example`; variable names are documented here. Never put real secrets in documentation, screenshots, terminal output, or commits.

## Configuration groups

| Purpose | Names | Notes |
| --- | --- | --- |
| Database | `MONGODB_URI` | Required for DB-backed requests and production prerendering. |
| Authentication | `NEXTAUTH_SECRET`, `NEXTAUTH_URL` | Stable server secret and the exact browser origin. |
| Site metadata and printed URLs | `NEXT_PUBLIC_SITE_URL` | Set explicitly for deployment. Public variables are embedded during a build. |
| Public contact | `NEXT_PUBLIC_SUPPORT_EMAIL` | Public support address. |
| SMTP mail | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | Optional; mail prefers SMTP when configured. |
| Alternative mail | `RESEND_API_KEY` | Used when SMTP is not configured. |
| Sender | `MAIL_FROM`, `MAIL_FROM_NAME` | Shared by mail transports. |
| Media storage | `R2_ENDPOINT`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PRIVATE_BUCKET`, `R2_PUBLIC_BUCKET` | Optional Cloudflare R2 configuration. |
| Distributed realtime and rate limiting | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Without these, existing per-instance fallbacks apply. |
| Web Push | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Server configuration. Preserve a deployed key pair when moving files. |
| Notice translation | `ANTHROPIC_API_KEY` | Optional translation service. |
| Google Search numbers | `GOOGLE_SEARCH_CLIENT_ID`, `GOOGLE_SEARCH_CLIENT_SECRET` | OAuth client; a new secret means connecting again. |
| Page speed | `PAGESPEED_API_KEY` | Optional; the Speed tab in Google Search. |
| First-admin bootstrap | `SUPER_ADMIN_BOOTSTRAP_TOKEN` | Privileged bootstrap; not a routine setup check. |
| Local admin seeding | `DEFAULT_ADMIN_EMAIL`, `DEFAULT_ADMIN_PASSWORD`, `DEFAULT_ADMIN_NAME` | Development initialization only by default. |
| Explicit seeding gates | `ALLOW_ADMIN_SEED_IN_PRODUCTION`, `ENABLE_DEMO_SEED` | Keep disabled for normal production operation. |

## Deployment and tests

Production and Preview values belong in the hosting project's environment settings. Local files are not deployed as the production configuration. The repository records the application root as `apps/pravyo` and Vercel region as `bom1`; verify the actual dashboard before deployment changes.

Use isolated databases for tests. [The isolated build runner](../../scripts/verification/build-isolated.mjs) supplies a fresh loopback MongoDB replica set, disables external integrations, and stops the database after completion. It does not connect to the school database.

Verification keeps only OS essentials from the inherited environment and masks configuration names from every application `.env*` file before Next.js loads them. Its database target must be a credential-free loopback URI supplied by the disposable database harness.

The runner sets `PRAVYO_ISOLATED_BUILD=1` only for its child process. Next.js writes that verification build to `.next-isolated`; ordinary development and production builds continue using `.next`. Do not deploy isolated verification output.

`npm run check:structure` detects duplicate local environment keys without printing their values. The environment-loader tests verify cwd independence, process-variable precedence, and test-mode behavior.
