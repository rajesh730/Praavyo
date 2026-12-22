> Historical record: paths, counts, plans, and verification claims below describe their original date. Start with the [current documentation index](../../README.md) for today's setup and architecture.

# Pravyo — project orientation

Written so a new session can get productive without reading the whole codebase.
If something here contradicts the code, the code wins — update this file.

## What it is

Pravyo is a school-life platform — think "LinkedIn for school life". Schools run
events and competitions, students build a verified portfolio (results,
certificates, published writing, magazine articles), and the public can browse
and verify any of it. Certificates carry a code plus a verification URL, so a
printed copy can be checked against the live site.

Live at **https://www.praavyo.com** — a new Vercel deployment and domain on
the same, existing production database. The old domain
`pravyo.infobytesnepal.com` is **not used at all** any more (owner,
2026-11-01). An even older domain spelled "pratyo" was retired and now returns
`DEPLOYMENT_NOT_FOUND`. There should be no "pratyo" anywhere in the repo.

The Continuous Assessment System (CAS) is part of this same app (domain code in
`packages/cas`, thin routes here). **Phase 1 = Grades 1–5** with a platform
default curriculum every approved school receives a local copy of; **Grades
6–10 are Phase 2** (different exam/assessment process, not built — do not
extend Grades 1–5 logic to them). Details: repo-root `memory.md`.

## Stack

- **Next.js 16** App Router, React 19, JavaScript (no TypeScript).
- **Tailwind CSS v4** via `@tailwindcss/postcss`; global tokens in `app/globals.css`.
- **MongoDB Atlas** through Mongoose 9 (`lib/db.js` holds the cached connection).
- **NextAuth v4**, credentials provider only, JWT sessions.
- **Email** via `lib/emailService.js`, which picks a transport at call time:
  SMTP (nodemailer — used for Zoho) when `SMTP_HOST`/`SMTP_USER`/`SMTP_PASSWORD`
  are set, else Resend when `RESEND_API_KEY` is set, else it warns and skips.
  Verify a transport with `npm run mail:test -- you@example.com`.
- **Upstash Redis** for rate limiting and the realtime bus. Optional; falls back
  to per-instance in-memory state.
- **Jest** for tests (`npm test`, 26 suites / 118 tests, runs serially).
- **k6** for load tests in `load-tests/`.

## Layout

| Path | What lives there |
| --- | --- |
| `app/` | Routes. `app/api/**/route.js` is the backend — ~125 route handlers. |
| `components/` | React components, grouped by feature (`certificates/`, `public/`, `student/`, `school/`, `events/`, `ui/`). |
| `lib/` | Business logic and helpers — the substantive layer, ~60 modules. |
| `models/` | 26 Mongoose schemas. |
| `scripts/` | One-off `.mjs` migrations and backfills, exposed as `npm run db:*`. |
| `docs/` | Design and audit notes. **Start with `ARCHITECTURE.md`** — it defines the layers, the dependency rule, and where new code goes. Then `REDESIGN.md`, `DEEP_AUDIT.md`, `WORK_INDICATORS.md`, `REALTIME_AND_NOTICES.md`, `ACADEMIC_YEAR_AND_PORTFOLIO.md`, `PARENT_APP.md`, `load-testing.md`. |
| `proxy.js` | **This is the Next.js middleware.** Next 16 renamed `middleware.js` to `proxy.js`. It does auth gating and role-based redirects. Do not delete it as a stray. |

## Roles and auth

Five operational roles on the `User` model: `SUPER_ADMIN`, `SCHOOL_ADMIN`,
`TEACHER`, `STUDENT`, and verified `ORGANIZER` accounts for talent discovery.
Students are a separate `Student` collection with their own login
surface (`/student/login`) — `User` and `Student` are distinct, which is the
single most common source of confusion when reading auth code.

A fifth role, `PARENT`, backs the Parent App. Guardians live in their own
`Parent` collection (not as `User` rows) because a guardian can have children at
several schools, so the `User.schoolName` shape does not fit. `/parent/login`
sends `loginScope: "parent"` so the credentials provider checks `Parent` first —
without it a teacher who is also a parent could never reach the Parent App.

Guardians authenticate with a **Parent ID alone** — no email, password or PIN.
A phone number and email address are both optional on `Parent`, and
`Parent.password` is optional too. The school prints a Parent Access Card
(QR + `PRV-P-XXXXXX`); the parent scans it or types the ID at `/parent/login`,
and that is the whole journey — there is no activation step.

**The Parent ID is therefore a credential, not just an identifier.** Treat it
like a password: never log it, never put it in a shared URL, never show it
outside school staff. A lost card is killed by issuing a new one, which rotates
the ID. The trade (dropping the second factor to remove the PIN-creation wall
for low-digital-confidence guardians) was made deliberately — the reasoning and
its cost are written out in `lib/parentCredentials.js` and `docs/PARENT_APP.md`.

Schools carry a lifecycle status: `PENDING` → `APPROVED` / `REJECTED`, plus
`SUBSCRIBED` / `UNSUBSCRIBED`. Access is granted for `APPROVED` and `SUBSCRIBED`
only; a suspended school lands on `/school/suspended`.

`proxy.js` redirects an authenticated user hitting `/` straight to their
role dashboard, which keeps the public homepage cacheable.

## Conventions worth matching

- API handlers return through `lib/apiResponse.js` (`successResponse`,
  `errorResponse`, `validationError`) — don't hand-roll `NextResponse.json`
  shapes in new routes.
- Any user-supplied string interpolated into a `new RegExp` must go through
  `escapeRegex` from `lib/pagination.js`. An unescaped `(` otherwise throws and
  500s the route.
- Pagination goes through `buildPagination` / `parsePagination` in the same module.
- Any model you `.populate()` must be imported by that route, even if unused —
  e.g. `import "@/models/Event";`. Mongoose only knows a ref once its file has
  been imported, and a cold Vercel lambda loads only its own route's graph. Dev
  hides this (one process loads every route), so it fails **only in production**
  with `MissingSchemaError: Schema hasn't been registered for model "X"`, which
  surfaces as an opaque "Server Components render" error.
- Grade values are messy in the data — "9", "Grade 9", "Class 9" all occur, so
  grade queries fan out across those variants deliberately.
- Dates support both AD and BS (Nepali) calendars; see `lib/nepaliDate.js` and
  `lib/academicYear.js`.
- Realtime updates flow through `lib/realtimeBus.js` over SSE at
  `/api/realtime/stream`, with in-memory fallback when Redis is absent.
- Every `/api/parent/**` handler MUST go through `lib/parentAccess.js`
  (`requireParentChild`). A `studentId` from the client is a claim, not a fact —
  never query `Student` by it directly, and always take the school from the
  resolved student rather than the request.
- School notices go out through `lib/notifications/service.js`, never by
  emailing from a route. One `Notice` fans out to in-app / email / offline
  channels. The SMS channel is a deliberately inert stub — do not add a paid
  SMS provider.
- Parent mobile alerts use the durable `UserNotification` inbox plus Web Push
  (`lib/parentNotifications.js` -> `lib/webPush.js` -> `public/sw.js`). Messages,
  notices, event publication/cancellation, consent actions, registrations, and
  published event results all use this shared path. Result publication is wired
  in `lib/achievementNotifications.js`; guardian delivery failures are contained
  and never roll back already-published results.
- Exact guardian targeting is preserved across both storage and delivery. School
  messages group the resolved recipients by child and pass `includeParentIds` to
  `notifyGuardians`; never fan a selected guardian's message notification out to
  every guardian linked to that child.
- Parent Web Push requests normal system notification sound (`silent: false`)
  and an Android vibration pattern in `public/sw.js`. The OS remains authoritative:
  silent mode, Focus/Do Not Disturb, per-app settings and browser support can
  suppress sound, and a PWA cannot guarantee or ship a custom Messenger-style
  ringtone. iPhone Web Push requires an installed Home Screen app and a
  user-initiated permission grant.
- Delivery reporting must stay honest: email is `QUEUED` (not `SENT`), and
  recording a paper hand-over must never set `openedAt`.
- Emails are fire-and-forget: call sites deliberately don't `await` them, and
  `deliver()` in `lib/emailService.js` never throws, so a mail outage can't fail
  a registration or an approval. Keep that contract when adding new mail.

## External organizer events and registration lifecycle

Organizer account passwords are managed separately from event workflows:
accounts start with `password@123`; organizers change it from
`/organizer/settings`; super admins reset only organizer accounts from Talent
Organizers. Both paths increment `User.authVersion` so existing sessions are
revoked. The default is intentionally predictable per owner instruction and
should be changed immediately after first sign-in.

External organizations use `/organizer/events` to submit platform events through
four clear steps: event details, audience, eligibility, and review. An event can
target all Nepal, a province, district, municipality, or selected schools. The
event starts `PENDING` and schools are not notified until a `SUPER_ADMIN`
approves it. Matching schools then receive an in-app invitation and Web Push;
school approval creates the normal event notice path for students, teachers and
parents, while organizer and school decisions are pushed back to the relevant
side.

Registration has one server-side source of truth in `lib/eventWorkflow.js`:

- `date` is the event date and is always required.
- `registrationDeadline` is optional; when present, registration closes at the
  end of that day.
- With no earlier deadline, registration automatically expires at the end of the
  event date.
- An organizer may close registration early through
  `PUT /api/events/[id]/registration` with `close`; only the owning organizer or
  `SUPER_ADMIN` may do this.
- Reopening is allowed only when the organizer closed it early and neither the
  deadline nor event date has passed.
- UI/API labels distinguish `Registration open`, `Registration closed`, and
  `Registration expired`; participation and parent-registration routes enforce
  the same rule even if the client is bypassed.
- Closing or reopening pushes the affected school administrators. The action is
  persisted before notification delivery is attempted.

The event lifecycle work was checked with synthetic music and AI/programming
organizer scenarios; no real external organization was contacted or modified.

## School signup and approval emails

Already wired, both in `lib/emailService.js`:

- `sendSchoolRegistrationReceivedEmail` — fired from `app/api/register/route.js`
  when a school submits registration ("waiting for review").
- `sendSchoolApprovalEmail` — fired from `app/api/schools/[id]/status/route.js`
  when a super admin flips the school to `APPROVED` or `SUBSCRIBED`. It only
  sends on the transition *into* access, so re-saving an already-approved school
  does not re-notify.

The templates and triggers are done; if approval mail isn't arriving, the problem
is transport configuration or DNS (SPF/DKIM), not application code.

Every email carries the logo via `logoBlock()` in `lib/emailService.js`. Two
constraints there are easy to break:

- The image must be an **absolute hosted URL** (`${SITE_URL}/pravyo-icon.png`).
  Gmail and Outlook strip `data:` URIs, so an inlined base64 logo renders broken.
- It sits on a **white band**, not the navy header. The mark is navy with white
  cut-outs, so on navy it nearly disappears — the same reason the PWA splash
  background in `app/manifest.js` is white.

Styles are inline and `width`/`height` are set as HTML attributes as well as CSS,
because several clients drop `<style>` blocks and Outlook ignores CSS dimensions.

## Sending mail from Zoho vs Resend

**Old-domain setup (historical).** The paragraph below describes DNS for the
retired `pravyo.infobytesnepal.com`. Since 2026-11-01 mail uses `@praavyo.com`,
so the equivalent must exist for `praavyo.com`: the domain verified in Resend
(SPF/DKIM records, DNS only in Cloudflare) before `MAIL_FROM` uses it, or
every send is rejected. Not yet confirmed as of 2026-11-01.

Resend sends; Zoho receives. Resend's SPF lives on `send.pravyo.infobytesnepal.com`
so it does **not** collide with the Zoho SPF (`v=spf1 include:zohomail.com ~all`)
on `pravyo.infobytesnepal.com` — never merge or delete that one. Zoho's free plan
cannot send via SMTP at all, which is why Resend does the sending. Cloudflare DNS
records for mail must be proxy status "DNS only"; the zone is the parent
`infobytesnepal.com`, so record names need the `.pravyo` suffix.

## Deployment

Vercel, region `bom1` (see `vercel.json`), project root `apps/pravyo`.
`.env.local` is **not** deployed — production env lives in the Vercel dashboard
(set every variable for Production AND Preview) and changes need a redeploy.
There are deliberately **no `.env.example` files** (the owner removed them);
document new variables in `.env.local` and here.

Required: `MONGODB_URI`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `NEXT_PUBLIC_SITE_URL`.
`NEXTAUTH_URL` and `NEXT_PUBLIC_SITE_URL` must both be the live origin with no
trailing slash. `MONGODB_URI` is needed at **build** time too: `/events` and
`/sitemap.xml` are prerendered and read the database, so a missing URI fails
`next build` with "Define MONGODB_URI before connecting".

Optional groups: Resend/SMTP mail; Upstash Redis; Web Push (`VAPID_PUBLIC_KEY`,
`VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` — the public key is read server-side only
and served by the API, so it needs no `NEXT_PUBLIC_` prefix; the old name
`NEXT_PUBLIC_VAPID_PUBLIC_KEY` is still accepted; keep the same pair or phones
must resubscribe); Cloudflare R2 (`R2_ENDPOINT` = `https://<account>.r2.cloudflarestorage.com`
with no path, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PRIVATE_BUCKET`,
`R2_PUBLIC_BUCKET`; token scope Object Read & Write on those two buckets, no IP
filter; both buckets stay private — media is served through `/api/media/r2/[id]`).
R2 verified working with the local credentials on 2026-11-01.
Notice translation (`ANTHROPIC_API_KEY`): the "Translate" button on every notice
(English ↔ Nepali) calls Claude from `lib/noticeTranslation.js` through
`POST /api/notices/translate`. Without the key the button answers "Translation
is not set up yet" and nothing else changes. Translations are cached per exact
text in `NoticeTranslation` (180-day TTL); only fresh ones count against a
reader's 60-per-hour allowance.

**Domain.** The owner confirmed on 2026-11-01 that the official site is
**`https://www.praavyo.com`** (with www). Vercel serves www for Production
and 308-redirects bare `praavyo.com` to it. `NEXTAUTH_URL` and
`NEXT_PUBLIC_SITE_URL` must be `https://www.praavyo.com`, because NextAuth
needs the exact browser origin. The old domain
`pravyo.infobytesnepal.com` is not used. Support/mail addresses are
`@praavyo.com`.

**Public contact address.** The official address is
**contact@praavyo.com** (formerly contact@pravyo.infobytesnepal.com). It comes from `NEXT_PUBLIC_SUPPORT_EMAIL`,
resolved once in `components/public/InfoPageShell.js` and rendered on `/contact`,
`/privacy` and `/terms`. Because it is a `NEXT_PUBLIC_*` variable it is baked into
the client bundle at build time, so changing it needs a rebuild, not just a
restart. Never let this fall back to a personal mailbox — it did until
2026-07-26, when a personal Gmail was live on all three public pages.

Two deployment gotchas that have bitten before:

1. **Secure-cookie mismatch.** In `app/api/auth/[...nextauth]/route.js`,
   `useSecureCookies` must match what NextAuth's reader computes
   (`NEXTAUTH_URL?.startsWith("https://") ?? !!process.env.VERCEL`). When it
   only checked `NEXTAUTH_URL`, Vercel wrote a non-`__Secure-` cookie while the
   reader expected `__Secure-`, so login silently reloaded forever. Already
   fixed — don't reintroduce it. Affected browsers need their cookies cleared.
2. **`NEXT_PUBLIC_SITE_URL` is baked into the client bundle** and feeds
   canonical/OG metadata, `robots.txt`, `sitemap.xml`, email links, and the
   verification host printed on certificates. If it is stale, printed
   certificates point at a dead domain. Verify after any domain change with
   `curl https://www.praavyo.com/robots.txt` — the `Sitemap:` line
   must show the current host. Everything printed (QR codes on parent and
   teacher cards, certificate verify links) goes through `printableOrigin()`
   in `lib/siteUrl.js`, which swaps redirecting hosts (old domain, bare
   praavyo.com) for www.praavyo.com; the
   scanners ignore the host, so old cards keep working.

Admin bootstrap is fail-closed: `POST /api/admin/bootstrap` returns 403 unless
`SUPER_ADMIN_BOOTSTRAP_TOKEN` is set. The auto-seed in `lib/seedSuperAdmin.js`
refuses to run in production unless explicitly overridden.

## Performance

The dominant cost is database latency, not application code — Atlas M0 with
~69ms RTT and ~2.4s cold connect. Functions run in `bom1`; the fix is moving
the cluster region closer, not micro-optimizing handlers. The Mongo connection
timeout was deliberately raised to survive M0 cold resume (commit `446a3ae`).

## Media upload lifecycle

School logos and student-writing images are compressed in the browser to WebP
before upload; the original file is never sent to R2. Replacing persisted media
must save the new reference before deleting the previous R2 object and marking
its `MediaAsset` record deleted.

MongoDB owns media metadata and references; R2 owns the bytes. Media responses
must not use immutable year-long caching because these objects are deletable. If
an R2 object is missing, the read route marks its `MediaAsset` deleted, clears
the corresponding profile/writing reference, returns 404, and lets the UI show
its fallback. Do not delete R2 objects manually except for recovery work; normal
deletion must go through the application so both stores remain consistent.

Never use an ambiguous close (`×`) icon to delete persisted institutional media.
A close icon may dismiss temporary UI or remove an unsaved attachment only.
Deleting a saved logo or other durable media requires a clearly labelled remove
action, explicit confirmation, and ownership validation on the server. The school
logo uploader intentionally supports replacement but does not expose instant
removal through its preview.

## Commands

```bash
npm run dev              # dev server
npm run build            # production build
npm test                 # jest, serial
npm run lint             # eslint
npm run db:ensure-indexes
npm run load:smoke       # k6, needs BASE_URL or defaults to prod
```

## Verification snapshot — 2026-12-11

- `npm test`: **147 suites passed, 1,159 tests passed**.
- `npm run build`: passed; `/api/events/[id]/registration` and the organizer
  event routes compile in the production route manifest.
- Targeted ESLint for the event lifecycle, organizer, school, parent and test
  files: passed.
- Full `npm run lint`: passed with zero errors and zero warnings after adding
  narrow, documented exceptions for intentional legacy client data-loading
  effects.
- Mobile browser check: unauthenticated `/organizer/events` redirects to the
  login role chooser and visibly offers `Club / organiser`. An authenticated
  organizer/school/student/parent click-through with real push-enabled devices
  still requires staging credentials and device permissions; it was not claimed
  as complete here.

Remaining release work is operational: authenticated role-by-role staging UAT,
real Android/iPhone Web Push verification, and confirmation of Vercel
production configuration (MongoDB, Redis, VAPID, mail, domain and indexes).

## Super Admin account lifecycle - 2026-12-12

- Super Admin can view and edit external organiser company details, including organisation type, contact, phone, location and website.
- Phone is required for organiser creation, approval, updates and login. Super Admin can reset the organiser password to `password@123`, activate/deactivate access and request deletion.
- Organiser deletion is blocked when linked events, notices, rounds, invitations, trainings or talent-discovery requests exist; deactivation preserves history.
- School management now displays phone and location, supports editing details, blocks activation without a school phone, and provides deactivate/reactivate plus guarded delete.
- School deletion is blocked when linked students, teachers, events, notices, settings, showcase/inquiry/API-key, participation or training records exist. No linked history is cascaded.
- Verification: `npm run lint` and `npm run build` passed. Real database deletion and authenticated browser/UAT were not executed.

## Organisation-owned opportunities and events - 2026-12-12

- External organisations apply through `/organizer/apply`; Super Admin reviews and approves them. Direct creation is no longer shown as the normal Super Admin workflow.
- Approved organisations publish their own talent opportunities and events, target all Nepal, a province, district, municipality, or selected schools, and manage registration status from their workspace.
- Published opportunities notify matching school admins, eligible students, and linked parents. Schools choose only permission-confirmed school talent; students confirm the final registration, and organisers see status without searching for anonymous children.
- Organisation events publish immediately, sync school invitations, and add student/parent audience notifications. Registration can be stopped manually and expires after the deadline or event date.
- Latest verification: full workspace lint passed; production build passed; `npm run test:pravyo` passed with 148 suites / 1,162 tests; root `npm test` passed with 95 CAS tests. Authenticated staging UAT with real push-enabled devices remains operational follow-up.

## Lean talent organiser model - 2026-12-12

- Organisers have only Events, Talent search, Opportunities, and Settings.
- Super Admin organiser management mirrors the school table with search, province/district filters, application approval, reset password, edit, deactivate/activate, and guarded delete. Direct account creation is not shown.
- Talent search is anonymous and privacy-safe. Organisers can request an introduction, but student identity stays hidden until the existing school/student approval flow permits it.
- Opportunities keep only the practical fields: title, talent/category, description, date, deadline, and audience. Notifications, school nomination, and student confirmation remain enforced by the server.

## Housekeeping

`NEXTAUTH_SECRET` and the Atlas URI in `.env.local` were exposed in a chat
transcript on 2026-06-29 and should be rotated if that hasn't happened yet.
