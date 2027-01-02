# What exists and what is missing (1 January 2027)

Read from the code; not checked signed in on the live site. Made by docs/design/missing-parts/source/build.mjs, so change audit.mjs there, not this file. Designs: docs/design/missing-parts/DEMO.html. Nothing in the designs is built.

Works 34, half done 12, missing 18.

## Student

| Feature | How the information moves | Status | What is missing | Design |
|---|---|---|---|---|
| Sign in, forgot password | Student number and password. A new password comes by email. | Half done | The starting password is the same for everyone and nobody must change it. | own-password |
| Wall, like, comment, share | Student writes → school reads → Wall → reader likes → writer is alerted. | Works |  |  |
| My Writing, sent back to change | Student → school → back to the student, the same piece. | Works |  |  |
| Khoj: old words and research | Praavyo, school or organisation gives a topic → student adds research → school reads it. | Works |  |  |
| Learn with video, Magazine, Search | Praavyo and the school publish → student reads. | Works |  |  |
| My Profile, visitor page, My CV | Own work and certificates → profile → CV and PDF. | Works |  |  |
| Certificates, report a mistake | School, Praavyo or organiser gives it → profile → the giver answers a mistake. | Works |  |  |
| Events: join and leave | Student or school joins → rounds → result → certificate. | Works |  |  |
| Events: send work online | The place to save the work exists. | Half done | The student has no screen to send a video or drawing link. | event-work |
| Results and progress | School publishes → student and parent are alerted. | Works |  |  |
| Attendance and absence note | Student → parent says yes → teacher or school accepts → the day shows Leave. | Works |  |  |
| Write to my school | Student → school → the answer comes back. | Works |  |  |
| Homework | Nothing yet. | Missing |  | homework-student |
| Class timetable and holidays | Nothing yet. | Missing |  | timetable |
| Close my account | Only by writing to Praavyo. | Missing |  | close-account |

## Parent

| Feature | How the information moves | Status | What is missing | Design |
|---|---|---|---|---|
| Sign in with the Parent Card, add a child | School gives the card → parent signs in. | Works |  |  |
| Results, progress, notices, events | School publishes → parent is alerted, in Nepali. | Works |  |  |
| Messages with the school office | Parent ↔ school office. | Half done | The class teacher cannot see or answer them. | teacher-messages |
| Attendance and absence note | Teacher saves → parent can open the month. | Half done | No alert comes when the child is marked absent. | parent-absent |
| Change school | Parent asks → the new school decides. | Works |  |  |
| Homework | Nothing yet. | Missing |  | homework-parent |
| Fees and receipts | Nothing yet. | Missing |  | fees-parent |

## Teacher

| Feature | How the information moves | Status | What is missing | Design |
|---|---|---|---|---|
| Exams: marks and progress | Teacher gives marks → school publishes. | Works |  |  |
| Daily attendance | Teacher saves → student and parent can see it. | Works |  |  |
| Absence notes, writing, verifications | Student sends → class teacher answers. | Works |  |  |
| Events, notices, magazine, profile | School sends → teacher reads or helps. | Works |  |  |
| Home | Shows exams. | Half done | It does not show what is waiting: notes, writing, attendance. | teacher-home |
| Messages with parents | Nothing yet. | Missing |  | teacher-messages |
| Homework | Nothing yet. | Missing |  | homework-give |
| Ask for leave | Nothing yet. | Missing |  | leave-ask |

## School

| Feature | How the information moves | Status | What is missing | Design |
|---|---|---|---|---|
| Students, teachers, sections, subjects | School adds → they sign in. | Works |  |  |
| Move up a grade, undo, transfer | School decides → the student's record follows. | Works |  |  |
| Parents and Parent Cards | School adds a parent → card → parent signs in. | Half done | Adding many parents at once has no button. | parents-many |
| Exams, results, report cards | Marks → check → publish → alerts. | Works |  |  |
| Attendance in the Internal Exam | Typed by hand for each student. | Half done | It does not use the daily attendance. | exam-attendance |
| Daily attendance for the whole school | Teachers save it every day. | Half done | The school has no screen to see it, and no monthly report. | school-attendance |
| Notices | School → students, parents, teachers → their devices. | Works |  |  |
| Inbox: messages, absences, inquiries, feedback | Parent or student → school → answer. | Works |  |  |
| Events, trainings, certificates | School makes → students join → result → certificate. | Works |  |  |
| Wall, magazine, research, school page, website kit | School publishes → everyone reads. | Works |  |  |
| Admission | Family sends an inquiry → school reads it. | Half done | An accepted child must be typed again as a new student. | admission |
| Timetable | Nothing yet. | Missing |  | timetable-make |
| Holidays and school days | Nothing yet. Only Saturday is known. | Missing |  | holidays |
| Fees and receipts | Nothing yet. | Missing |  | fees |
| Income and spending | Nothing yet. | Missing |  | accounts |
| ID card, admit card, character and transfer papers | Nothing yet. | Missing |  | papers |
| Teachers' leave | Nothing yet. | Missing |  | leave-school |
| Salary | Nothing yet. | Missing |  | salary |
| Library | Nothing yet. | Missing |  | library |
| Bus, hostel, store | Nothing yet. Best built only when a school asks. | Missing |  |  |

## Organisation

| Feature | How the information moves | Status | What is missing | Design |
|---|---|---|---|---|
| Join Praavyo, profile, own password | Organisation asks → Praavyo says yes. | Works |  |  |
| Events, trainings, research topics | Organisation → Praavyo checks → school accepts → student. | Works |  |  |
| Find talent, invite | Organisation → school → student says yes. | Works |  |  |
| Results and certificates | Organisation gives → student's profile. | Works |  |  |
| See work sent for a round | The place to save it exists. | Half done | No work can arrive, because students cannot send it. | event-work-read |
| Recommend a student | Only teachers can. | Missing |  | recommend |

## Praavyo

| Feature | How the information moves | Status | What is missing | Design |
|---|---|---|---|---|
| Approvals, schools, organisations, support | They ask → Praavyo decides → they are told. | Works |  |  |
| Activity, Updates, Fault Report, Google Search | Collected by itself → Praavyo reads. | Works |  |  |
| Praavyo Desk, Khoj, themes, students without a school | Praavyo writes or checks → everyone sees. | Works |  |  |
| Free training: seats and emails | Student takes a seat → Praavyo sees the list. | Works |  |  |
| Free training: attendance and certificate | The page promises a certificate. | Half done | There is no attendance list and no certificate for it. | training |

## Visitor

| Feature | How the information moves | Status | What is missing | Design |
|---|---|---|---|---|
| Home, schools, events, certificates check | Schools publish → visitor reads. | Works |  |  |
| Register a school, join as a student or organisation | Form → Praavyo or the school decides. | Works |  |  |
| Help | The Contact page gives an email address. | Half done | No page answers the common questions. | help |
