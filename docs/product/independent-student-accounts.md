# Independent student accounts: design

Status: **APPROVED by the owner on 2026-12-22.** All five parts are built and
tested locally (2026-12-23); nothing is released yet. The owner decides when to
open sign-up, after the launch checklist below. Sign-up is switched off (Super Admin →
Settings → "Let students join without a school").

## What we are building

Any student up to bachelor level can create a Praavyo account alone, without a
school. They join events, earn certificates and build a portfolio. If their
school later uses Praavyo, it connects to that same account.

**The rule behind every decision: one student, one account, for life.**

Why: students get value from Praavyo before their school joins, and groups of
students from one school give Praavyo a reason to approach that school.

## Decisions

Decided by the owner:

- Up to bachelor level; bachelor students choose their 1st, 2nd, 3rd, or 4th year (2026-12-30).
- Sign-up collects first name, last name, email, grade and password. Phone and
  school name are optional.
- No parent details or parent approval at sign-up. The owner confirmed on
  2026-12-22 that under-18 students can sign up alone for learning purposes.
- Independent students take part directly with Praavyo and with third-party
  organisers.
- A school connects to an existing account with a PIN or code, sets the
  username it wants, and corrects wrong details.
- **One for all:** students with and without a school share the same sign-in
  page, home page, settings and account type.
- They are called **independent students**, never "fake" or "unenrolled".

Approved with the plan:

- The student alone decides if the profile is public; no school or guardian
  approval. People contact the parent by phone (owner, 2026-12-23).

Every other detail below is a proposal and can be changed.

## Approaches considered

| Approach | Result |
|---|---|
| **A. The same `Student` record, with no school yet** | **Chosen.** One real account. Event entries and certificates must learn to work without a school. |
| B. Put everyone in a hidden "Praavyo" school | Rejected. Less work, but students would look enrolled somewhere they are not, and school counts would be wrong. |
| C. A separate account type, copied across later | Rejected. It breaks the one-account rule. |

## How it works

### 1. Sign-up and sign-in

- New public page, `/student/register`, linked from student sign-in. It first
  asks: "Did your school already give you a login?" to avoid duplicates.
- Grade includes school levels through Grade 12 and bachelor with a required year (1st–4th). School can be picked from Praavyo schools
  or typed. Either way it shows as **Added by student**.
- The student chooses their own password. The shared starting password is never
  used here.
- They sign in with their email or their Praavyo ID (`platformStudentId`).
- An email can belong to one account only. A 6-digit emailed code confirms it
  before the first event entry; it then also works for password recovery.
- Sign-up attempts are rate limited, as school and parent registration are.

### 2. What an independent student can open

| Open | Closed until a school connects |
|---|---|
| Home, open events, writing (private or public), notices from Praavyo and event organisers, certificates, portfolio, CV export, journey, settings | Results, report cards, school notices, school wall, magazine, transfer |

New student status: `INDEPENDENT`. School features look for `ACTIVE`, so they
stay closed by default. Each page and API we open is opened on purpose.

Every student has the same Home and layout (2026-12-23). Without a school, the
screens that need one are hidden, not locked: Result, Wall & Magazine,
Feedback and Talent Discovery. They cannot write for a magazine. Everything
appears once a school connects; **Connect my school** is on Home and in Settings.

**Found by talent (owner, 2026-12-23).** The student picks **My talents** in
Portfolio. Approved organisers find them by talent and grade only while the
profile is public. The portfolio has no setting of its own: a public profile
shows it, a private one hides it. The
organiser opens the profile or taps **Contact parent**. They have no district,
so a search by place leaves them out. Connecting to a school ends this: the
school's Talent Discovery rules then apply, switched off at first.

**Writing (owner, 2026-12-29).** An independent student posts directly with one **Post** action; no school review is required. Posted writing is readable on public writing surfaces even if the student profile is private. A public profile can also show the writing; posting does not publish the profile. The student can hide, show, edit, or delete the writing in My Writing. It is never on a school wall. Super Admin can remove public writing and the student is told. Existing private drafts remain private until a separate, reviewed data operation; the stored status does not distinguish drafts from deliberately hidden pieces. Public pages are cached, so visibility changes may not be reflected immediately everywhere.

At the start of each school year the student is asked to update their grade.
After Grade 12 they keep the account and portfolio.

### 3. Events and certificates

- Praavyo or an organiser ticks **Open to independent students** on an event.
  It is off by default. Super Admin approval of organiser events stays.
- First version: individual events only. Team events and trainings are
  registered by schools today, so they come later.
- Grade limits and the total participant limit apply. The per-school limit does
  not.
- Organisers see name, grade, "Independent student" and the parent's phone of
  students in their event. They do not see the student's own email or phone.
- The student confirms their email, and their grade for the running school
  year, before joining. A parent's phone is optional. A student the organiser removed cannot rejoin.
- They see only their own entry and result, never other students' names. Other
  students see "Independent student" instead of their name.
- Notices of an event they entered, and a cancellation, stay in **Notices** with
  the sender's name and ring their device. Super Admin can also send a platform
  notice to schools, students without a school, or both.
- Certificates print without a school name and verify by code as usual.
- Public result pages show "Independent student" instead of the name.

### 4. Connecting to a school

The student taps **Connect my school** and gets a one-time code, valid for 7
days. Giving the code to the school is the student's agreement. The school
enters it and checks the name and grade before confirming.

**Case 1: the school has not added this student.** The school adds roll number,
registration number and IEMIS, and corrects any details. The same record becomes
`ACTIVE` at that school. Nothing is copied.

**Case 2: the school already added this student.** There are two records:

- The school's record stays, because results and report cards point to it.
- Portfolio, writing, event entries, submissions, certificates and notifications move
  into it. Private portfolio pictures stay visible to the student only.
- The student keeps their own email and password. IEMIS sign-in works too.
- The independent record is marked `MERGED` and points to the kept record. It is
  never deleted.
- If both records joined the same event, both certificates stay and the clash
  goes to Super Admin rather than being guessed.
- Everything happens together or not at all. `StudentConnection` logs what
  moved, so support can reverse a wrong merge by hand; there is no undo button.
- A record can be connected to one account only, so a second account can never
  take over its login. The old Praavyo ID still signs in after a merge.
- An event joined alone keeps its entry with no school after connecting. The
  student is never entered twice and can still open or leave it.

After connecting:

- The school controls official details: name, grade, section, roll number,
  IEMIS and username.
- The student controls their portfolio. The school cannot edit or delete it.
- Issued certificates do not change by themselves. A wrong name uses the
  existing certificate reissue.
- If the student later leaves, existing transfer and lifelong rules apply.

### 5. Public profile and contact

- Private by default. The student makes it public alone; the guardian approval
  first built here was removed (owner, 2026-12-23).
- A parent's phone is optional everywhere (owner, 2026-12-27): many parents do
  not know Praavyo or cannot read. Email stays compulsory.
- Praavyo's team looks after these students instead. Public writing appears at
  once; every Super Admin device rings, and the piece stays "To read" until it
  is opened, again after a change. Super Admin can delete it or block the
  student. An organiser who finds no number writes to info@praavyo.com.
- **Contact parent** on the public page shows that number to signed-in, approved
  organisers and Super Admin only (50 a day each). It is never printed on the
  open page. After a school connects, people contact the school instead.
- The page of an independent student never says a school or Praavyo verified
  them, and never shows the school name they typed.
- Nepal's Privacy Act appears to require guardian consent before publishing an
  under-18's private information. The number is typed by the student, so nobody
  has confirmed it. The owner should check this with a lawyer.
- Because sign-up is for learning, student details are used only for learning,
  events, certificates and the portfolio. They are never sold or used for ads.

### 6. Super Admin

- A list of independent students (`/admin/independent-students`): block with a
  reason, unblock, email a new password. A blocked student (`BLOCKED`) cannot
  sign in, be connected or be seen in public; nothing is deleted.
- One page per student: details, photos, public writing, events, certificates,
  the portfolio of a public profile, and recent activity. What the student
  keeps private is not sent.
- Two tabs: Students, and Schools to approach (counts by typed school name). Schools are
  told a number, never student names.
- One switch to open or close independent sign-up.

## What changes in the code

| Area | Change |
|---|---|
| `packages/db/studentStatus.js` | Add `INDEPENDENT`, `MERGED` and `BLOCKED` |
| `packages/db/models/Student.js` | School and roll number required only for school students; add typed school, grade year and merge pointer |
| `packages/auth/authOptions.js`, `apps/pravyo/proxy.js` | Praavyo ID sign-in; allowed pages |
| `ParticipationRequest`, `RoundParticipant`, `RoundSubmission`, `Achievement` | Allow no school |
| `Event`, event join route, results, certificates | The new event option and no-school display |
| Student registration and Students screens | Enter a connect code |
| New | Sign-up page and API, connect-code model, merge service, admin list |
| `docs/product/lifelong-portfolio.md` | Update "Registration authority", which says students cannot create accounts |

About 130 places in the code read a student's school. Each must be checked for a
student who has none. This is the largest risk in the work.

No existing student needs changing. From reading the models, the current unique
indexes also fit this design; test that on a copy before release, because the
database is live.

## Build order

1. **Foundation:** statuses, optional school, check every place that reads it.
2. **Account:** sign-up, sign-in, home, portfolio, email confirmation.
3. **Events:** the event option, joining, results, certificates.
4. **Connect:** the code, Case 1, then Case 2.
5. **Safety and launch:** public profile, admin list and counts.

Sign-up stays switched off for the public until all five are finished and
tested.

## Must be proven by tests

- An independent student cannot open any school's data.
- A school cannot find or edit an independent student without a valid code.
- Used, expired and wrong codes fail, and guessing is limited.
- A failed merge changes nothing. A successful merge loses nothing.
- Certificate codes still verify after connecting.
- Existing school students sign in and work exactly as before.

## Launch checklist

- [ ] Released to the live site, with sign-up still off.
- [ ] A real email arrives from the live site: confirmation code, password link. Local tests used a stand-in mail server.
- [ ] A phone alert and a portfolio picture work on the live site.
- [ ] The owner has read the new words on `/privacy`.
- [ ] 2 or 3 events are open to independent students.
- [ ] One full try with a test student, then switch sign-up on.

## Launch and success

Have 2 or 3 open events ready on launch day: without them, students have little
reason to return. Promote first to Grades 8 to 10, who are more likely to have
their own email. Start with about 100 students and measure:

- sign-ups that are completed;
- students who join an event within 30 days;
- students who come back after their first certificate;
- schools with 10 or more independent students, and how many of them join.

Set targets after the first 100. There is no reliable evidence for them yet.

## Not in this version

Grade 11 and above, team events, trainings, Google sign-in,
phone sign-in, payments, and a separate app or student database.

## Following and messages (T-043, 2027-01-01)

- From Grade 6, two independent students can write to each other once both follow. Text only, one to one, no groups.
- Three levels never mix: Grades 6-8, Grades 9-12, bachelor.
- Both profiles must be open on Praavyo. Connecting to a school ends these chats.
- Reports come to Praavyo on `/admin/independent-students`, where messages can also be stopped or turned off.
