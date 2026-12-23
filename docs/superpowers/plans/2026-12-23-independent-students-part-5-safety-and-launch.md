# Independent students, part 5: safety and launch

**Goal:** an independent student's profile becomes public only after a guardian agrees; Super Admin can see, help and block independent students; students hear about new events they can join.

**Spec:** [independent-student-accounts.md](../../product/independent-student-accounts.md), sections 5 and 6.

## Rules

- A guardian answers through an emailed one-time link (14 days, only its hash is stored). They give their name and tick that they are the parent or guardian. The same link later withdraws the approval.
- Approval only allows publishing. The student still turns the profile on.
- The guardian's address cannot be the student's own, and the student confirms their own email first. At most 5 requests a day.
- A "no" or a withdrawal makes the profile private and stands, even after a school connects the student. Asking again goes to the same address only.
- Once a school connects the student, the school vouches for them and they follow the rule every school student has today.
- A blocked student has status `BLOCKED`: no sign-in, no public page, no connect code. Nothing is deleted, and unblocking restores `INDEPENDENT`.
- A public page of an independent student never says a school, or Praavyo, verified them.
- A new open event alerts independent students of its grades, once for each student and event.
- Schools are told a number, never names.

## Tasks

- [x] 1. `ProfileApproval` model, service, student and guardian APIs, email, guardian page.
- [x] 2. Public page, share picture and portfolio pictures follow the approval.
- [x] 3. Student card on My Journey.
- [x] 4. `BLOCKED` status, Super Admin list, counts by typed school name, block and password link.
- [x] 5. Alert for a new open event (Praavyo's own, an organiser's on approval, and one opened later). Independent students get the bell and device alerts.
- [x] 6. Blank button on Home; privacy page covers students who join alone.
- [x] 7. Tests, real-database journey, docs.
