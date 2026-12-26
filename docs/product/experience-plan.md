# Praavyo experience plan (Phase 2)

23 December 2026. Solves the problems in the [experience analysis](../audits/experience-analysis.md); codes such as S1 refer to it. **Approved in full on 23 December 2026.** Step 1 is built; see section 9.

## 1. Rules for every screen

1. **One screen, one job.** The main action is easy to see.
2. **One home for each thing.** Nothing is edited in two places.
3. **Show, don't describe.** Use a photo, badge, timeline or switch before a sentence.
4. **Hide what is empty.** No zero counts. An empty screen has one short line and one button.
5. **Extra options stay closed until needed.**

**Not changing:** colours, style, report cards, certificates, and the rules for marks, results and permissions.

## 2. Your decisions

All eight were approved. Number 7 was changed later the same day.

| # | Decision | Approved |
|---|---|---|
| 1 | Where is the public/private switch? | Only in **Manage profile**. Settings links to it |
| 2 | Does My Journey join My Profile? | **Yes**, as a tab. Old links keep working |
| 3 | Can students add a photo? | **Yes**. The school approves it, and until then only the student sees it. Without a school it needs no approval (owner, 2026-12-26) |
| 4 | Do official details stay with the school? | **Yes**. The student sees them with a small lock |
| 5 | What do parents and Super Admin get? | A **private** profile: name, photo, contact |
| 6 | What do schools and organisers get? | A **public organisation page**, edited in one place |
| 7 | Must a school student get approval before going public? | **No** (changed by the owner on 23 December 2026). A student in a school goes public on their own. So does a student without a school: guardian approval was removed the same day, and organisers call the parent instead |
| 8 | Can menus be made shorter, as in section 4? | **Yes**. Nothing is removed; related screens become tabs |

## 3. My Profile

One layout for every person. Only the tabs differ.

**Before (student)**
```
Home          school card, certificates
My Journey    history, certificates, headline, About me,
              public/private, talent, portfolio
Settings      password (and details, if no school)
```

**After: My Profile**
```
+--------------------------------------------------+
|  (photo)   Sita Sharma            [Manage profile]|
|            Grade 8 - Green Villege                |
|            "I love science and debate"            |
|            [Private]                     [Share]  |
+--------------------------------------------------+
|  12 certificates    3 wins    8 writings          |
+--------------------------------------------------+
|  Journey | Achievements | Writing | Portfolio | About
+--------------------------------------------------+
```
- **Journey:** one timeline by year: schools, wins, certificates and published writing.
- **Achievements:** prizes only, as medal cards, newest first.
- **Certificates** (owner, 2026-12-23): its own page with every certificate, also for taking part, trainings and performances, with View and Download. The code shows only when a certificate is opened.
- **About:** About me and official details.
- **Share** shows only when the profile is public.

**After: Manage profile**
```
Photo            (photo)  [Change]     Waiting for approval
Headline         [______________________________]
About me         [______________________________]
Who can see it   ( Only me )  ( Everyone with the link )
                 [See what others see]
Official details Name, grade, roll, IEMIS   (lock)
                 Ask your school to correct these
                                            [Save]
```

| User | Tabs or parts | Different from above |
|---|---|---|
| Student with a school | Journey, Achievements, Writing, Portfolio, About | Official details locked |
| Student without a school | The same | Edits their own details; Connect my school |
| Student who left school | The same | Opens straight on My Profile |
| Teacher | Journey, Certificates, Portfolio, About | Edits name, email, phone; record sharing |
| Parent, Super Admin | Name, photo, contact | Private, no tabs. A new email must be confirmed |
| School | Logo, cover, story, contact, gallery | Public organisation page |
| Organiser | Logo, about, contact, events, trainings | Public only after Praavyo approves the organiser |

**Settings**, for everyone, holds only how the account works: password, recovery email, notifications, language and dates.

**Solves:** A1, A2, A3, S1 to S5, S10, T1 to T4, P1, C1, O1, O2, V6, V7.

## 4. Menus

Old addresses and notification links keep opening the right screen. Everyone can also open their profile by tapping their name or photo; parents and Super Admin reach it only this way.

| User | Now | After | What moves |
|---|---|---|---|
| Student | 10 | 9 | Journey into My Profile; Wall and Magazine become one item with two tabs |
| Teacher | 12 | 10 | Journey into My Profile; Verifications into Students; Wall and Magazine together; Settings is new |
| Parent | 8 | 7 | Journey becomes a tab of Child |
| School | 21 | 13 | See below |
| Organiser | 4 | 5 | Organisation profile is new |
| Super Admin | 12 | 11 | Home is new; Spotlight into Schools; Diagnostics into Settings |

**School menu after**
```
Every day     Home, Students, Exams, Notices, Inbox
People        Teachers, Parents & Guardians, Talent
Activities    Events, Certificates, Publishing Desk
School        School Profile, Settings
```
- **Students** has tabs: List, Transfers.
- **Inbox** has tabs: Parent messages, Inquiries, Feedback.
- **Events** has tabs: School, Praavyo (with trainings).
- **School Profile** includes Gallery.
- **Settings** includes Sections, Subjects and History.

**Solves:** S11, T4, C6, D5.

## 5. Home screens

Every Home has the same order: **quick buttons, what is waiting, then one highlight.**

**School, before and after**
```
BEFORE                          AFTER
Today panel                     Quick buttons
Programs                        Waiting for you
4 number cards                  Coming up (next 3 events)
Year analysis (long lists)      Students by grade (all, in order)
Grades (only 8)                 [See this year's report]
Recent activity
```
The year analysis moves to its own report page, with transfers listed once.

| User | Highlight on Home |
|---|---|
| Student | Newest certificate or result, then next event |
| Teacher | **Open for mark entry** moves to the top; students by grade shown once |
| Parent | Child card and latest updates; repeated buttons removed |
| Super Admin | New Home: everything waiting for a decision, in one list |

**Solves:** S3, T5, T6, P5, C2 to C4, D1, D2.

## 6. Heavy screens

**Writing, before and after**
```
BEFORE                          AFTER
Editor, always open             [Write something new]
Kind dropdown                   All | Drafts | Waiting | Published | Returned
5 status buttons with counts    (cover) My first poem      Published
List                            (cover) A day in Pokhara   Draft
```
The editor opens on its own page, so the student's work is seen first (S6).

| Problem | Solution |
|---|---|
| S7 Two filters on writing | One row of tabs. Kind is a small label on each piece |
| S8 Crowded event cards | Picture or date, title, one status, one button. The rest is inside the event |
| S9 Long portfolio form | First choose Award, Course, Project or Skill as picture buttons, then see only the fields it needs. **Add to my portfolio** offers two choices: a Praavyo certificate, which fills itself in and is verified, or their own entry with a photo of an outside certificate. "Other" is named by its owner |
| C5 Students page | Remove the five cards; one line: "148 students, 6 inactive". Search and list come first |
| C7 School profile preview | Shows the real public page; one Share button; no empty icons or decoration |
| C8 Magazine and Programs | List page, then a page for each one with steps: Details, Content, Publish |
| C9 Certificates filters | Search and year show; the rest are behind "Filters" |
| C10 Choosing a student in CAS | A side list with colour status and roll number; on phones it opens from the bottom |
| C11 Choosing themes for a result | A list by subject with ticks, no sideways scrolling |
| C12 School registration | Ask only what approval needs (IEMIS stays compulsory); the rest is filled in later in School Profile |
| D3, D4 Organisers | Cards or short rows; tapping one opens its details, with the edit form and actions there |
| D6 Activity | Search and date show; the rest are behind "Filters" |
| O3, O4 Talent results | Student cards with grade, school and talent; repeated buttons removed |
| P2, P3, P4 Parent settings | Remove SMS until it works; one Notifications card; full Nepali |

C10 and C11 change only how students and themes are chosen. Marks and results are calculated exactly as now.

## 7. Public pages

**A student's page, before and after**
```
BEFORE                          AFTER
School logo, name               Photo, name, grade, school
Sentence about Praavyo          Headline and About me
5 number boxes, even at 0       Only numbers above 0
Empty sections                  Best achievements first
Advert at the end               Small "Verified by Praavyo" line
```

**A school's page:** story, achievements and gallery first. "Apply for admission" and "Ask a question" are two buttons that open their forms. The "Register school" advert is removed.

**Solves:** V2, V3, V6 to V8. The bugs V1, V4 and V5 are fixed in step 1.

## 8. The same look everywhere

| Problem | Solution |
|---|---|
| A3 Privacy | One switch with a lock or globe, used on every screen that has the choice |
| A4 Browser pop-ups | Praavyo's own confirm box and short messages |
| A5 Internal codes | Plain words, such as "Approved" or "New" |
| A6 Dates | One date picker, with the Nepali calendar |
| A7 Notices | Event notices use the same two steps as school notices |
| A8 Empty screens | One short line and one button |
| A9 Loading | Simple grey shapes, no text |

## 9. Phase 3: building it

One step at a time. After each step I stop, you check it, and then I start the next.

**Progress:** steps 1 and 2 are built. On 23 December 2026 the Teacher Home, My Profile, Settings and menu, the School Home and menu, and the result on Parent Home were built too. The rest of the parent, school, organiser and Super Admin steps has not started.

| Step | What is built |
|---|---|
| 1 | The four bugs (C4, V1, V4, V5) and the shared parts: privacy switch, photo upload with approval, confirm box, profile layout |
| 2 | **Student:** My Profile, Home, Writing, Events, Portfolio, and the public student page |
| 3 | **Teacher:** My Profile, Settings, Home |
| 4 | **Parent:** own profile, Settings, Child with Journey |
| 5 | **School:** menu, Home, School Profile, Students, photo approval, public school page |
| 6 | **School, heavy screens:** Magazine, Programs, Certificates, CAS choices, registration |
| 7 | **Organiser:** profile and talent results |
| 8 | **Super Admin:** Home, Organisers, Activity |
| 9 | Last check of A4 to A9 on every screen |

A simple photo approval list for schools and Praavyo is part of step 1, so students' photos never wait with nobody to approve them.

## 10. Keeping live data safe

- New places are added for photos, photo approval and organiser details. **Nothing existing is deleted or renamed.**
- Photos stay private until approved, and appear publicly only if the profile is public.
- Hiding a photo or making a profile private works at once, without approval.
- Each step is tested before you see it. You decide when to release.
