# Independent students, part 4: connecting to a school

**Goal:** a school connects a student's own Praavyo account, using a one-time code the student gives it, so there is one account.

**Spec:** [independent-student-accounts.md](../../product/independent-student-accounts.md), section 4.

**Approach:** the code lives in its own short-lived collection. One service does both cases, each in a single database transaction, and writes a `StudentConnection` record of what changed.

## Rules

- A school learns nothing about an independent student without a valid code. Only wrong codes count towards the limit (20 an hour for each school).
- The code works once and for 7 days. Only its hash is stored. A new code replaces the old one.
- **Case 1, not in the school's list:** the same record becomes `ACTIVE` at the school. The school's registration checks apply unchanged.
- **Case 2, already in the list:** the school's record stays. The student's email, password, portfolio, event entries, certificates, pictures and alerts move into it. The other record becomes `MERGED`, and its Praavyo ID still signs in to the kept record.
- Events both records joined: both certificates stay, the student's own entry is left where it is, and Super Admin is told.
- Entries made alone keep `school: null`. The student is never entered twice, can still open the event, and can still leave it.
- Private portfolio pictures stay private to the student after connecting.

## Tasks

- [x] 1. Code: model, format helpers, student API and card.
- [x] 2. Registration checks shared by "Add student" and "Connect".
- [x] 3. Case 1 and Case 2 service, school API, log, alert, Super Admin activity.
- [x] 4. Sign-in and password recovery follow a merged Praavyo ID.
- [x] 5. Events: entries made before connecting.
- [x] 6. School screen: "Has a Praavyo code" in Add student.
- [x] 7. Two wording fixes: the public event organiser, and the staff "Next" line on the student's event page.
- [x] 8. Tests, real-database journey (including a forced failure), docs.
