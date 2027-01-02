# Follow and profiles like LinkedIn: what is missing

Checked in the code on 2027-01-02. Nothing on this list is built yet. Tick a line when it is live.

The goal (owner, 2027-01-02): profiles are open by default, students without a school follow each other easily, everyone sees how many followers a person has, search finds people by ID, and Follow is on the Wall.

## 1. Open profiles

- [ ] **1.1 New profiles start closed.** Every new student is "Only me" until they press a button (`packages/db/models/Student.js`, `publicProfile.visibility`). Change: open by default.
- [ ] **1.2 Students who never chose are closed too.** Open them once, after telling them. Whoever chose "Only me" stays closed.
- [ ] **1.3 The card "Your profile is ready" asks for permission.** Change: it says the profile is open, with a button to change that.
- [ ] **1.4 The privacy page says profiles start private** (`app/privacy/page.js`, two places). It must change on the same day as 1.1.

## 2. Search

- [ ] **2.1 A closed profile is never found, even by its exact ID.** The search says "Nothing found". This is the main reason why searching by ID fails; 1.1 and 1.2 solve most of it.
- [ ] **2.2 Only a whole ID works.** "kiran-4821" is found; "4821" or "kiran-48" is not.
- [ ] **2.3 Some students have no ID yet.** It is made only when their profile is first opened. Change: make one for everybody, and at sign-up.
- [ ] **2.4 "Nothing found" does not say why.** Change: for a correct ID of a closed profile, say that the profile is closed, without the name.
- [ ] **2.5 The public search page does not know IDs**, and shows only students who have public writing (`app/search/page.js`).
- [ ] **2.6 Only students can use the search inside Praavyo.** Teachers, schools and organisations cannot look up a student by name or ID there.

## 3. Follow

- [ ] **3.1 No numbers.** No profile shows followers or following. Change: "12 followers · 8 following" under the name.
- [ ] **3.2 No list of followers.** A tap on the number should show the people, each with a Follow button.
- [ ] **3.3 No Follow on the Wall.** Change: a Follow button beside the writer's name on each piece of writing, and on the page of the piece.
- [ ] **3.4 The writer's name on the Wall does not open the profile.** It opens the writing. The name and picture should open the profile.
- [ ] **3.5 The name beside a comment does not open the profile.**
- [ ] **3.6 Following changes nothing on the Wall.** Writing by people one follows should stand first, and a new piece could send an alert.
- [ ] **3.7 Following works like a friend request.** The other person is asked to "Follow back" or say "Not now". Change: following counts at once, and following back is a free choice.
- [ ] **3.8 "Not now" or "Stop following" can close the door for good.** The other person cannot follow again. Change: a separate Block for that.
- [ ] **3.9 Only the same level can follow.** Grades 6-8, 9-12 and bachelor are kept apart, and below Grade 6 nobody can follow. Change: following across levels.
- [ ] **3.10 One's own profile must be open before following.** 1.1 solves it for most.
- [ ] **3.11 No Follow on the public profile page.** A visitor who is not signed in sees no way to follow. Change: a Follow button that leads to signing in.
- [ ] **3.12 Students in a school cannot follow at all**, and have no Follow button anywhere.
- [ ] **3.13 Schools, teachers and organisations cannot be followed.**

## 4. Small things LinkedIn has

- [ ] **4.1 "Students to follow" ends at 30**, with no "Show more" and no reason such as "Same grade".
- [ ] **4.2 No people in common** ("3 people you follow also follow Kiran").
- [ ] **4.3 No Share button on a profile for signed-in people**, only on the public page.

## Stays as it is, unless the owner says otherwise

- Messages only when both follow, and only on the same level. Open following must not open messages to strangers.
- Marks, phone number and address never stand on a profile.
- "Only me" stays possible.

## The owner decides first

1. **How open is "public" by default?** Suggested: everyone signed in to Praavyo, for all students. The whole internet and Google stays the student's own choice, and for students in a school it needs a parent's yes, as today. Most of these students are children, and a page on Google is hard to take back.
2. **Who can follow?** Suggested: students without a school first (3.1 to 3.11), then students in a school (3.12), then schools and organisations (3.13).

## Suggested order

1. Open profiles and search: 1.1 to 1.4, 2.1 to 2.4
2. Numbers, lists and simple following: 3.1, 3.2, 3.7 to 3.10
3. Follow on the Wall: 3.3 to 3.6
4. The rest
