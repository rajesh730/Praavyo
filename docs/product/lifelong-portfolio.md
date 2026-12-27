# Lifelong mode, portfolio, recovery and certificate revocation

Built 2026-12-10 from `Praavyo_69_Questions_Best_Solutions.txt` (repo root).
The aim: what a student or teacher earns on Praavyo stays theirs for life, and
keeps growing after they leave a school.

## Lifelong mode

### Registration authority

**Changing:** the owner approved independent student accounts (up to Grade 10)
on 2026-12-22. Sign-up is built but switched off,
so the rules below still describe what people can do today. See
[independent student accounts](independent-student-accounts.md).

Praavyo keeps identity registration institution-controlled:

- Only an approved or subscribed school/institution may create a Student or
  Teacher account.
- Students, parents, teachers, organisers, and public visitors cannot create
  or attach an institutional identity themselves.
- A new school connects an existing person through the approved transfer,
  admission, or teacher-membership flow; it must not create a second identity.
- Parents may create a guardian account and redeem a school-issued invitation,
  but that does not register a student or teacher.
- Students may add portfolio evidence and may self-register for an event only
  when the school explicitly enables that event flow. Those actions do not
  create an account or change institutional ownership.

| Who | When | What they can open |
|---|---|---|
| Student | status `ALUMNI`, `GRADUATED` or `TRANSFERRED_OUT` | My Journey (incl. own writing and portfolio), My Result, Settings |
| Teacher | no ACTIVE `TeacherMembership` at a live school | My Journey (schools, certificates, portfolio, profile, password) |

- `token.lifelong` is set at sign-in and on each revalidation
  (`packages/auth/authOptions.js`). A teacher added back to a school, or a
  student made active again, leaves lifelong mode on the next check.
- Pages: `proxy.js` sends every other student/teacher page to the journey.
  Navigation: `LIFELONG_*_NAV_LINKS` in `components/navigation/appNavigation.js`.
- APIs fail closed: school-life APIs keep `buildStudentLookupForSession`
  (ACTIVE only). Own-record APIs use `buildOwnRecordsLookupForSession`.
  **A new own-record page for leavers must be added to both lists.**

## Portfolio (`PortfolioEntry`)

- Owners: students (incl. lifelong) and teachers. API `/api/portfolio`,
  `/api/portfolio/[id]`; UI `components/portfolio/MyPortfolio.js` on both
  journey pages.
- Trust label on every entry: **Issued** (school records, shown elsewhere),
  **Self-added** (default), **Verified**. Editing vouched-for content clears a
  verification (`portfolioContentChanged`). Removal marks `isDeleted`.
- Students and teachers can explicitly set their public profile to **PRIVATE**
  or **PUBLIC**. Public student profiles are no longer exposed implicitly.
- Entries support skills, video links, and up to six owned portfolio images.
  Private media remains protected by the media route even when a URL is known.
- `/portfolio/export` provides printable Portfolio/CV views plus JSON and ZIP
  exports. The ZIP contains structured JSON and safe evidence URLs; binary
  source-file bundling remains intentionally separate from the first release.

## Verification

- *Teacher* (students only): a teacher ACTIVE now at a school the student
  studied at (`verifiersForStudent`). Request rings the teacher
  (`notifyTeachers`); they answer at `/teacher/verifications`.
- *Organisation by email* (students and teachers): link
  `/portfolio/verify/<token>`, valid 14 days, works without an account. Only a
  SHA-256 hash of the token is stored.
- The student hears the answer in their bell and on their devices.

## Account recovery

- Students confirm a recovery email in Settings (6-digit code, 15 minutes,
  5 tries). Teachers use the email on their account.
- `/forgot-password` (students, teachers, schools, organisers) emails a new
  password, plus a link `/reset-password/<token>` to choose another. Its "Sign in"
  button (`/login/email#<key>`) signs in by itself for 24 hours, until the
  password is changed. Changing it
  is a suggestion, never forced. The old password works until the new one is
  used at sign-in (`packages/auth/emailedPassword.js`). Both last 24 hours; only
  hashes are stored in `PasswordResetToken` (TTL-cleaned). Never for a Super
  Admin. Without a confirmed recovery email, a student's registered email is
  used. The request
  always gives the same answer, so it cannot reveal who has an account.
- Links are built from `NEXTAUTH_URL` (`printableOrigin`), never from the
  request's Host header.

## Certificate revoke and reissue

- `POST /api/certificates/[id]/status` `{ action: "revoke" | "reissue", reason }`.
  Allowed: SUPER_ADMIN; event managers (`canManageEventRounds`); the school for
  its program certificates; training certificates Praavyo only.
- Revoke: `certificateRevokedAt` set, state `CERTIFICATE_REVOKED`, excluded by
  `getActiveCertificateFilter`. Reissue: new code `<code>-R<n>`.
- Every retired code is kept in `RetiredCertificateCode` (REVOKED / REPLACED),
  so `/verify` explains it instead of saying "not found".
- Event republish (`planRepublishedCertificates`): a changed placement gets a
  new code (the printed placement survives "Reopen for correction" in
  `issuedPlacement`), a removed winner is revoked, a revoked certificate stays
  revoked. Training "undo" retires its codes as REVOKED.

## Teacher portability

- Teacher portfolio entries can be verified or declined by an administrator at
  a school where the teacher has a membership, including a former school.
- Teachers can create named, expiring school-record share links, see active and
  expired links, and revoke them. The recipient must be a school administrator
  at the intended school; the shared view includes verified teacher evidence,
  school history, and active training certificates.
- Password changes and password-reset completion increment `authVersion` for
  student and teacher records. Existing sessions are rejected on revalidation.

## Talent discovery

- Students choose from a broad controlled taxonomy (sports, music, dance,
  theatre, visual art, writing, speaking, academics, technology, robotics,
  business, leadership, languages, media, culinary, environment, practical
  skills, gaming, wellbeing, and other talent).
- A student may opt in personally, or a school may approve the student after
  recording that the student agreed. Either state permits only anonymous
  discovery. Current-school opportunity requests pass through the school and
  then the student; graduates without a current school decide for themselves.
- Verified organisers search by category, talent, district, and grade band.
  They see counts and anonymous result cards, never names, phone numbers,
  addresses, exact birth dates, or private school records.
- A student accepting an opportunity is the identity-sharing boundary. Before
  acceptance the organiser cannot open `/students/<id>` or turn a search handle
  into a public profile. The student can decline or switch discovery off.
- External clubs use `/organizer/apply`. Organisation name, contact, phone,
  location, purpose, and talent interests are required; website and registration
  evidence are optional. A `SUPER_ADMIN` reviews the application and creates the
  verified organiser account before search access is granted.
