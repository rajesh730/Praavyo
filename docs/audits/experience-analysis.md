# Praavyo experience analysis (Phase 1)

23 December 2026. This document lists problems only. The solutions, with before and after layouts, come in Phase 2. No code was changed.

**How it was checked:** by reading the code. Every page was listed; the main screens were read closely, and the exam, CAS and longer management screens were checked in outline. Nobody has looked at them signed in with real data yet, so how a screen *feels* should be confirmed on a phone.

**Type:** Place (in the wrong place), Format (shown the wrong way), Too much, Unclear, Dull, Bug.
**Level:** High (confuses many users, or shows something wrong), Medium (slows people down), Low (polish).

## 1. The main findings

1. **Nobody has one complete profile.** A person's details, photo, public page and password are spread over two to four screens. Only teachers have a "My Profile", and it holds half of theirs.
2. **People have no faces.** Students and parents have a place for a photo in the database, but no screen lets anyone add one. Teachers have no place for one. Everyone is shown as initials.
3. **Public or private is a dropdown.** It is an important choice, but it looks like any other form field on the student, teacher, school, portfolio, gallery, event and magazine screens.
4. **Achievements look like office records.** Certificates and wins are plain boxes with codes and dates, the same as any list. This is the part students should be proud of.
5. **Home screens report instead of guiding.** The school home shows long history lists. Super Admin has no home at all.
6. **Large screens do too many jobs.** The largest screens hold a list, a form, filters and actions together.
7. **The same action looks different in different places.** 33 files still use the browser's plain grey pop-up, although Praavyo has its own confirm box.

## 2. Problems across the whole app

| # | Problem | Where | Type | Level |
|---|---|---|---|---|
| A1 | Profile, public page, password and notifications are split differently for each user | All users | Place | High |
| A2 | No way to add a personal photo | Students, teachers, parents | Dull | High |
| A3 | Public or private shown as a dropdown | Student, teacher, school, portfolio, gallery, events, magazine | Format | High |
| A4 | Browser pop-ups for confirming, errors and copying links | 33 files, including organisers, transfers, curriculum, exams, programs and magazine | Format | Medium |
| A5 | Internal codes shown to people, such as `APPROVED` or `NEW` | Feedback (sender and Super Admin), organisers, guardians, settings, school home | Unclear | Medium |
| A6 | Two kinds of date picker. The browser's own one has no Nepali calendar | Portfolio, gallery, admission, transfer out, teacher details, tracking | Format | Medium |
| A7 | Two different screens for writing a notice | Event notices and school notices | Unclear | Medium |
| A8 | Empty screens only say "nothing yet", often without a next step | Most lists | Dull | Medium |
| A9 | Loading messages describe the system ("Loading notices, events, writing tasks…") | Most screens | Too much | Low |

## 3. Student

| # | Problem | Where | Type | Level |
|---|---|---|---|---|
| S1 | Headline, About me and public/private are inside My Journey | My Journey | Place | High |
| S2 | My Journey mixes a history, a settings form, talent and portfolio | My Journey | Place | High |
| S3 | A school student has no page with their own details; a small card on Home shows some of them | Home | Place | High |
| S4 | A student without a school finds their details in Settings instead | Settings | Place | High |
| S5 | Certificates and wins are plain boxes, and appear on both Home and My Journey | Home, My Journey | Dull | High |
| S6 | The writing form is always open above the student's own writing, so their work is hidden below it | Writing | Too much | High |
| S7 | A piece of writing is filtered by kind and again by status, five buttons with counts | Writing | Too much | Medium |
| S8 | Each event shows up to seven blocks: status, date, description, number joined, four steps, "Next" and up to four buttons | Events | Too much | Medium |
| S9 | Adding to the portfolio is one long form: eight fields for a simple award, eleven for a project | My Portfolio | Format | Medium |
| S10 | "Your public profile is live" on Home opens My Journey, not the public profile | Home | Unclear | Medium |
| S11 | Ten menu items, with Wall, Magazine and Writing as three separate ones | Menu | Too much | Medium |

**Without a school:** the dashboard is now the same, and locked items open Connect my school. S4 is the main difference left.

## 4. Teacher

| # | Problem | Where | Type | Level |
|---|---|---|---|---|
| T1 | My details and Change password appear twice | My Profile and My Journey | Place | High |
| T2 | The public profile and record sharing are in My Journey, not My Profile | My Journey | Place | High |
| T3 | There is no Settings, so password and notifications sit inside the profile | My Profile | Place | High |
| T4 | Three "me" menu items: My Journey, My Profile, Verifications | Menu | Too much | Medium |
| T5 | The task that matters most, "Open for mark entry", comes below number cards, the school card and trainings | Home | Unclear | Medium |
| T6 | The number of students and grades is shown twice | Home | Too much | Low |

## 5. Parent

This is the simplest area of the app. Its child page, with a photo space and four clear tabs, is a good pattern for My Profile.

| # | Problem | Where | Type | Level |
|---|---|---|---|---|
| P1 | The parent's own account is only a name and email at the bottom of Settings, with no edit | Settings | Place | High |
| P2 | The SMS switch can be turned on, but SMS does not work yet | Settings | Unclear | High |
| P3 | Permissions and Notifications are two separate cards for one topic | Settings | Place | Medium |
| P4 | Some words stay in English when Nepali is chosen | Settings | Unclear | Medium |
| P5 | Child, Journey and Events are on Home and again in More | Home | Too much | Low |

## 6. School

| # | Problem | Where | Type | Level |
|---|---|---|---|---|
| C1 | School identity is split: name, phone and address in Settings; logo, story and contact in Public Profile. The website is asked for in both | Settings, Public Profile | Place | High |
| C2 | Home shows full lists of students in and out, transfers and events for the whole year | Home | Too much | High |
| C3 | Transfers are listed twice on Home: under Students In / Out and again under Transfer History | Home | Too much | Medium |
| C4 | Home shows only eight grades, sorted 1, 10, 2, so larger schools are missing some | Home | Bug | High |
| C5 | Students page starts with five number cards. "Participation Ready" is only the share of active students | Students | Too much | Medium |
| C6 | 21 menu items | Menu | Too much | High |
| C7 | The Public Profile preview shows icons with no numbers and a decoration that looks like a chart. "Copy public link" appears twice | Public Profile | Format | Medium |
| C8 | Magazine and Programs each put lists, forms and publishing on one screen (21 and 41 buttons in the code) | Publishing, Events | Too much | High |
| C9 | Certificates has five filters and a search before the list | Certificates | Too much | Medium |
| C10 | The student being marked is chosen from a long dropdown, with colour dots to show progress | CAS Assessment | Format | Medium |
| C11 | Choosing themes for a result is a wide table that needs sideways scrolling | CAS Student Result | Format | Medium |
| C12 | School registration is one of the longest forms (17 fields), though it is split into steps | Register | Too much | Low |

The notice form ("write", then "who gets it") and the event form (steps, then a review) already work well.

## 7. Organiser

| # | Problem | Where | Type | Level |
|---|---|---|---|---|
| O1 | No profile page, private or public, although schools must decide whether to trust the organiser | Everywhere | Place | High |
| O2 | They can change only their logo. Contact, location and website can be changed only by Super Admin | Settings | Place | High |
| O3 | Talent results are plain "Student, grade" rows | Talent | Dull | Medium |
| O4 | Extra buttons on the page repeat the menu | Talent | Too much | Low |

## 8. Super Admin

| # | Problem | Where | Type | Level |
|---|---|---|---|---|
| D1 | No home screen. It opens on Approvals, which covers only part of the work | First screen | Unclear | High |
| D2 | Things waiting for a decision are in several places. Organiser applications are at the bottom of the organisers page | Approvals, Organisers, Independent Students | Place | High |
| D3 | The organisers table has eight columns, scrolls sideways and splits its buttons over two columns | Organisers | Format | High |
| D4 | The edit form opens away from the row being edited | Schools, Organisers | Unclear | Medium |
| D5 | Diagnostics, a technical screen, is in the normal menu | Menu | Place | Medium |
| D6 | Tracking has seven filters and three tables | Activity | Too much | Medium |

## 9. Public visitors

| # | Problem | Where | Type | Level |
|---|---|---|---|---|
| V1 | The category buttons on the phone home page do nothing | Home | Bug | High |
| V2 | A school's page is very long, with the admission and inquiry forms both open | School page | Too much | High |
| V3 | A school's own page advertises "Register school" to its visitors | School page | Place | Medium |
| V4 | A school with no social links still shows social icons that lead nowhere | School page | Bug | Medium |
| V5 | "View all achievements" opens the events list | School page | Bug | Medium |
| V6 | A student's page shows the school's logo where the student's face should be | Student page | Dull | High |
| V7 | A student's page opens with a general sentence about Praavyo. The student's own headline comes after it | Student page | Unclear | High |
| V8 | Zero counts and empty sections still show, so a new student's page looks empty | Student page | Dull | Medium |

## 10. The six questions

The recommendations below are for your decision in Phase 2.

### Q1. Where should public or private live?
- **Today:** students and teachers set it in My Journey, and schools in Public Profile. None is in Settings.
- **Found:** a student without a school needs a guardian's approval by email before going public. A student **in** a school can go public alone.
- **Recommend:** one switch in Manage profile, with a preview of what others will see. Settings only links to it.
- **You also decide:** should school students need a guardian's or the school's approval too? I recommend yes, because they are also children. **Decided on 23 December 2026: no.**

### Q2. Should My Journey join My Profile?
- **Today:** My Journey already holds most of what a profile needs: school history, achievements, writing and portfolio.
- **Recommend:** yes. My Profile gets tabs, and the journey is one of them. One menu item goes away and nothing is lost. Old My Journey links must keep working.

### Q3. Should students add a photo, with approval?
- **Today:** the parent app already shows a child's photo if there is one, but no screen lets anyone add one. The database also has a school setting to hide photos from parents, but nothing used it.
- **Recommend:** yes. The student sees the new photo at once; other people see it only after approval by the school, or by Praavyo for students without a school.
- **Cost to know:** this adds work for schools, so approval must be quick, with many photos on one screen. A school could also add the photos itself.

### Q4. Should official details stay with the school?
- **Today:** this is already the rule. The system refuses a school student's change and tells them to ask the school. Students without a school edit their own.
- **Recommend:** keep it. Show the details in My Profile with a small lock and "Ask your school to correct this".

### Q5. Simple private profile for parents and Super Admin?
- **Today:** a parent can see their name and email but not change them. The parent record has a place for a photo.
- **Recommend:** yes: name, photo and contact, with no public page. A parent's contact may also be used by the school and for sign-in, so changing it needs a confirmation step.

### Q6. Organisation page for schools and organisers?
- **Today:** a school has a public page, but edits it in two places. An organiser has none.
- **Recommend:** yes. A school gets one Manage school profile. An organiser gets a public page with logo, about, contact and events, shown only after Praavyo approves the organiser.

## 11. What already works and should stay

- The colours, style, phone tabs and side menu.
- The "Today" panel on the home screens.
- The parent app's child page.
- The step-by-step event and notice forms.
- The CAS colour status and the previous/next student buttons.
- The certificate celebration on the student's Home.
- Report cards, certificates, and the rules for marks, results and approvals.

## 12. Suggested order for the plan

1. **Profile for everyone:** A1 to A3, S1 to S5, T1 to T3, P1, C1, O1, O2, V6 and V7.
2. **Home screens and menus:** C2 to C6, D1, D2, T5, S11.
3. **Heavy screens:** S6 to S9, C8 to C11, D3, D6, V2.
4. **Same look everywhere:** A4 to A9 and the remaining small items.

The four bugs (C4, V1, V4, V5) are small and do not depend on the plan.
