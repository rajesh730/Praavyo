# Follow and profiles like LinkedIn: what is missing

Checked in the code on 2027-01-02. Ticked lines are built (steps 1 to 3, 2027-01-02, following only for students without a school). 1.2 is ready and waits for the owner's yes to the notice; until then 2.1 stays true for older students.

The goal (owner, 2027-01-02): profiles are open by default, students without a school follow each other easily, everyone sees how many followers a person has, search finds people by ID, and Follow is on the Wall.

## 1. Open profiles

- [x] **1.1 New profiles start closed.** Every new student is "Only me" until they press a button (`packages/db/models/Student.js`, `publicProfile.visibility`). Change: open by default.
- [ ] **1.2 Students who never chose are closed too.** Open them once, after telling them. Whoever chose "Only me" stays closed.
- [x] **1.3 The card "Your profile is ready" asks for permission.** Change: it says the profile is open, with a button to change that.
- [x] **1.4 The privacy page says profiles start private** (`app/privacy/page.js`, two places). It must change on the same day as 1.1.

## 2. Search

- [ ] **2.1 A closed profile is never found, even by its exact ID.** The search says "Nothing found". This is the main reason why searching by ID fails; 1.1 and 1.2 solve most of it.
- [x] **2.2 Only a whole ID works.** "kiran-4821" is found; "4821" or "kiran-48" is not.
- [x] **2.3 Some students have no ID yet.** It is made only when their profile is first opened. Change: make one for everybody, and at sign-up.
- [x] **2.4 "Nothing found" does not say why.** Change: for a correct ID of a closed profile, say that the profile is closed, without the name.
- [x] **2.5 The public search page does not know IDs**, and shows only students who have public writing (`app/search/page.js`).
- [ ] **2.6 Only students can use the search inside Praavyo.** Teachers, schools and organisations cannot look up a student by name or ID there.

## 3. Follow

- [x] **3.1 No numbers.** No profile shows followers or following. Change: "12 followers · 8 following" under the name.
- [x] **3.2 No list of followers.** A tap on the number should show the people, each with a Follow button.
- [x] **3.3 No Follow on the Wall.** Change: a Follow button beside the writer's name on each piece of writing, and on the page of the piece.
- [x] **3.4 The writer's name on the Wall does not open the profile.** It opens the writing. The name and picture should open the profile.
- [ ] **3.5 The name beside a comment does not open the profile.**
- [x] **3.6 Following changes nothing on the Wall.** Writing by people one follows should stand first, and a new piece could send an alert.
- [x] **3.7 Following works like a friend request.** The other person is asked to "Follow back" or say "Not now". Change: following counts at once, and following back is a free choice.
- [x] **3.8 "Not now" or "Stop following" can close the door for good.** The other person cannot follow again. Change: a separate Block for that.
- [x] **3.9 Only the same level can follow.** Grades 6-8, 9-12 and bachelor are kept apart, and below Grade 6 nobody can follow. Change: following across levels.
- [x] **3.10 One's own profile must be open before following.** 1.1 solves it for most.
- [x] **3.11 No Follow on the public profile page.** A visitor who is not signed in sees no way to follow. Change: a Follow button that leads to signing in.
- [ ] **3.12 (left out by the owner on 2027-01-02) Students in a school cannot follow at all**, and have no Follow button anywhere.
- [ ] **3.13 Schools, teachers and organisations cannot be followed.**

## 4. Small things LinkedIn has

- [ ] **4.1 "Students to follow" ends at 30**, with no "Show more" and no reason such as "Same grade".
- [ ] **4.2 No people in common** ("3 people you follow also follow Kiran").
- [ ] **4.3 No Share button on a profile for signed-in people**, only on the public page.

## Stays as it is, unless the owner says otherwise

- Messages only when both follow, and only on the same level. Open following must not open messages to strangers.
- Marks, phone number and address never stand on a profile.
- "Only me" stays possible.

## Decided on 2027-01-02

The owner said yes to open profiles and wants everyone to be able to follow anyone. The order of work and the rules are in the [plan](connections-plan.md).
