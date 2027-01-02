# Praavyo: Software Requirements Specification (SRS)

Version 1.2, 2 January 2027. Product: [www.praavyo.com](https://www.praavyo.com)

This document says what Praavyo must do, for whom, and under which rules. It was written from the code and project records of this date.

## 1. Introduction

### 1.1 Purpose

Praavyo is one website and phone app for schools in Nepal. It brings together school records, exam results, notices, events, student writing and a student profile that lasts for life.

### 1.2 Problems it solves

| Problem | What Praavyo does |
| --- | --- |
| Results, notices and student records are kept in separate papers and apps | Keeps them in one place, with the right view for each person |
| Parents hear about results and notices late | Alerts them on their phone, in Nepali by default |
| A student's writing, prizes and certificates are lost after leaving school | Keeps them in one profile for life, with certificates anyone can check |
| Students whose school is not on Praavyo are left out | Lets them join alone; their school can connect to the same account later |

### 1.3 How to read the requirements

Each requirement has a number, such as ST-03, so that people can refer to it.

| Status | Meaning |
| --- | --- |
| **Working** | In the app today |
| **Partly** | Some of it is in the app; the text says what is missing |
| **Planned** | Not built. No date is promised |

### 1.4 Words used

| Word | Meaning |
| --- | --- |
| IEMIS | The number the Government of Nepal gives to each school and student |
| CAS | Continuous Assessment System: assessment by learning outcomes, used up to Grade 5 |
| Internal Exam | The school's own exam with marks, separate from CAS |
| TH / INT | Theory marks and internal marks in an Internal Exam |
| NG | Not graded |
| GPA | Grade point average, always a number |
| BS | Bikram Sambat, the Nepali calendar |
| Wall | The page where a school's or Praavyo's writing and news appear |
| Khoj | Praavyo's research area, where students collect old words and local knowledge |

## 2. Overall description

### 2.1 Users

| User | Who they are | What they mainly do |
| --- | --- | --- |
| Visitor | Anyone, without an account | Reads public pages and checks certificates |
| Student in a school | Added by a school | Sees results, writes, joins events, builds a profile |
| Student without a school | Joined alone, up to bachelor level | Writes, joins events, follows others, builds a profile |
| Former student or teacher | Left or finished school | Keeps and opens their own records |
| Parent or guardian | Linked to a child by the school | Reads results and notices, writes to the school |
| Teacher | Works at one or more schools | Gives marks, takes attendance, reviews writing |
| School | The school's own account | Runs everything for that school |
| Organisation | Approved by Praavyo | Runs events, trainings and research topics |
| Praavyo team | Runs the platform | Approves, supports and watches over the platform |

### 2.2 Where it runs

- In a modern web browser on a phone, tablet or computer. It can be installed on a phone like an app.
- It needs an internet connection.
- There is no Play Store or App Store version.

### 2.3 What it depends on

Database (MongoDB), website hosting (Vercel), picture and file storage (Cloudflare R2), an email service, and the browsers' own alert services. Notice translation uses Claude, an AI service.

## 3. What the software must do

### 3.1 Accounts and sign-in

| No. | Requirement | Status |
| --- | --- | --- |
| AC-01 | A school can ask to join. It can work only after the Praavyo team approves it. | Working |
| AC-02 | Each school and each school student has one IEMIS number. No two may share a number. | Working |
| AC-03 | A school student signs in with the IEMIS number and a password. | Working |
| AC-04 | A parent signs in with the Parent Card given by the school, or makes an account and links the child with a code from the school. | Working |
| AC-05 | A student can join without a school, with name, email, grade and password. The Praavyo team can turn this on or off. | Working |
| AC-06 | A school can later connect to that same account with a code. No second account is made. | Working |
| AC-07 | Students, teachers, schools and organisations who forget their password can get a new one by email. | Working |
| AC-08 | Repeated wrong passwords are slowed down and then refused for a time. | Working |
| AC-09 | Every user can close their own account from Settings. | Planned (today they write to Praavyo) |

### 3.2 Student

| No. | Requirement | Status |
| --- | --- | --- |
| ST-01 | Sees their own published results and progress. | Working |
| ST-02 | Writes, sends the writing to the school, and changes it if it is sent back. | Working |
| ST-03 | Without a school, publishes writing directly. The Praavyo team reads public writing. | Working |
| ST-04 | Reads, likes, comments on and shares writing on the Wall. | Working |
| ST-05 | Has one profile with writing, certificates and achievements, and can make a CV as a PDF. | Working |
| ST-06 | Joins and leaves events, and receives certificates. | Working |
| ST-07 | Sends work online for an event round, such as a video link. | Partly (no screen for the student yet) |
| ST-08 | Sends an absence note; a parent agrees, then the school or class teacher accepts. | Working |
| ST-09 | Writes to the school and receives an answer. | Working |
| ST-10 | Learns from short lessons and daily posts by Praavyo. | Working |
| ST-11 | Adds old words and research in Khoj. | Working |
| ST-12 | Earns points from real activity. A profile picture can be added at 100 points. | Working |
| ST-13 | Sees homework, the class timetable and holidays. | Planned |

### 3.3 Profiles, following and messages

| No. | Requirement | Status |
| --- | --- | --- |
| PR-01 | The student chooses who sees the profile: only me, people signed in to Praavyo, or the whole internet. | Working |
| PR-02 | A new profile starts open to people signed in to Praavyo, and the student is told. | Working |
| PR-03 | A school student under 18 needs a parent's yes before the profile opens to the whole internet. | Working |
| PR-04 | A student can be found by name or by profile ID, also by part of the ID, if the profile is open. | Working |
| PR-05 | A student without a school can follow another at once, without waiting for a yes. | Working |
| PR-06 | One place, Connections, shows new followers, followers, following and search. | Working, students without a school |
| PR-07 | Profiles show the number of followers and following. | Working, students without a school |
| PR-08 | A student can remove, block or report a follower. | Working |
| PR-09 | Messages are for Grade 6 and above, and contain text only. | Working |
| PR-10 | School students can write in a class chat, in groups and to others of the same grade. The school can turn this off and sees only reported messages. | Working |
| PR-10a | Every open student profile has a Message button for other students. If the two may not write to each other, it says why. | Working |
| PR-11 | Students without a school can write to each other only when both follow each other and are in the same level: Grades 6-8, 9-12 or college. | Working |
| PR-12 | Students can follow teachers, schools and organisations. | Planned |

### 3.4 Parent or guardian

| No. | Requirement | Status |
| --- | --- | --- |
| PA-01 | Sees only the children the school has linked to them. | Working |
| PA-02 | Reads results, progress, notices and events, in Nepali by default or in English. | Working |
| PA-03 | Sends messages to the school office and gets answers. | Working |
| PA-04 | Writes with the class teacher. | Planned |
| PA-05 | Sees daily attendance, agrees to absence notes, and gets an alert on the day the child is marked absent. | Working |
| PA-06 | Asks for a transfer; the new school decides. | Working |
| PA-07 | Sees homework, fees and receipts. | Planned |

### 3.5 Teacher

| No. | Requirement | Status |
| --- | --- | --- |
| TE-01 | Can work at more than one school with one account. | Working |
| TE-02 | Gives marks only in the grades and subjects the school has assigned. | Working |
| TE-03 | The class teacher takes daily attendance and answers absence notes. | Working |
| TE-04 | The class teacher reviews the writing of their own class. | Working |
| TE-05 | Helps run the events the school assigns to them. | Working |
| TE-06 | Gives homework and asks for leave. | Planned |

### 3.6 School

| No. | Requirement | Status |
| --- | --- | --- |
| SC-01 | Manages its students, teachers, parents, grades, sections and subjects. | Working |
| SC-02 | Moves students to the next grade, and can undo it for 30 days. | Working |
| SC-03 | Transfers students in and out; their history stays with them. | Working |
| SC-04 | Runs exams, checks marks, publishes results and prints report cards. | Working |
| SC-05 | Sends notices to chosen students, parents and teachers. | Working |
| SC-06 | Translates a notice between English and Nepali. | Working |
| SC-07 | Has one inbox for messages, absence notes, inquiries and feedback. | Working |
| SC-08 | Runs events and gives certificates. | Working |
| SC-09 | Publishes writing, a magazine and a public school page. | Working |
| SC-10 | Can show its Praavyo content on its own website through an API kit. | Working |
| SC-11 | Receives admission inquiries. | Partly (an accepted child is typed in again) |
| SC-12 | Sees attendance for the whole school, with a monthly report. | Working |
| SC-13 | Makes timetables, holidays, ID cards, admit cards and school papers. | Planned |
| SC-14 | Manages fees, receipts, income, spending and salaries. | Planned |
| SC-15 | Manages teachers' leave and the library. | Planned |

### 3.7 Organisation

| No. | Requirement | Status |
| --- | --- | --- |
| OR-01 | Asks to join; the Praavyo team decides. | Working |
| OR-02 | Offers events, trainings and research topics. Each one needs approval by Praavyo before schools see it. | Working |
| OR-03 | Runs rounds, gives results and issues certificates. | Working |
| OR-04 | Finds student talent and sends invitations, which the student can accept or refuse. | Working |
| OR-05 | Has a public page with its logo. | Working |

### 3.8 Praavyo team

| No. | Requirement | Status |
| --- | --- | --- |
| AD-01 | Approves schools, organisations and their offers. | Working |
| AD-02 | Runs platform events, trainings, notices and daily posts. Marks who came to the free training. | Working |
| AD-03 | Manages the shared library of CAS themes that schools start from. | Working |
| AD-04 | Sees activity, sign-ins and usage numbers. | Working |
| AD-05 | Sees failed emails and errors in one report. | Working |

### 3.9 Visitor

| No. | Requirement | Status |
| --- | --- | --- |
| VI-01 | Reads public schools, events, trainings, writing, winners and open profiles. | Working |
| VI-02 | Checks whether a certificate is real by its code. A cancelled certificate is shown as cancelled. | Working |
| VI-03 | Sends an inquiry to a school. | Working |
| VI-04 | Finds answers to common questions on a Help page. | Planned |

### 3.10 Alerts

| No. | Requirement | Status |
| --- | --- | --- |
| AL-01 | Every alert is kept in the app, and is also sent to devices where the person turned alerts on. | Working |
| AL-02 | An alert goes only to the people it concerns. | Working |

## 4. Rules for exams and results

CAS and the Internal Exam are two separate things. Each has its own marks, report card and publishing.

| No. | Rule |
| --- | --- |
| EX-01 | CAS is used up to Grade 5 and not above. |
| EX-02 | In CAS, each learning outcome is marked out of 4. The subject percentage is all marks obtained divided by all full marks. |
| EX-03 | GPA = sum of (credit hours x grade point) divided by sum of credit hours. |
| EX-04 | The words "pass" and "fail" are never used. |
| EX-05 | A student who did not attempt an exam gets NG. An empty mark means "not entered yet" and is never turned into NG or zero. |
| EX-06 | If one counted subject is NG, the GPA is shown as "-". |
| EX-07 | A CAS result is published for a whole grade at once, never for some students only. |
| EX-08 | Published results are locked. To change them, the school unpublishes, edits and publishes again. |
| EX-09 | One exception: the school may correct one student's card, with a reason. The card then shows "Corrected" and the date. |
| EX-10 | In the Internal Exam, the school sets theory and internal marks and its own list of extra activities. |
| EX-11 | Students and parents see marks only after the result is published. |

Grades given for a percentage:

| Percentage | Grade | Grade point |
| --- | --- | --- |
| 90 and above | A+ | 4.0 |
| 80 to below 90 | A | 3.6 |
| 70 to below 80 | B+ | 3.2 |
| 60 to below 70 | B | 2.8 |
| 50 to below 60 | C+ | 2.4 |
| 40 to below 50 | C | 2.0 |
| 35 to below 40 | D | 1.6 |
| Below 35 | NG | None |

## 5. Information the software keeps

| Information | Main rule |
| --- | --- |
| Schools, students, teachers, parents | A school sees its own records, not another school's |
| Link between parent and child | Only this link gives a parent access; knowing a child's number does not |
| Grade and school history | Kept when a student moves up, transfers or leaves |
| Marks and report cards | A published card keeps the result as it was published |
| Writing, events, certificates | Stay linked to the student, and to the school where they happened |
| Notices, messages, alerts | Seen only by the people they were sent to |
| Pictures and files | Never deleted only because someone opened a page |

## 6. Quality requirements

| No. | Requirement |
| --- | --- |
| QU-01 | **Phone first.** Every screen works at a width of 360 pixels, without scrolling sideways. |
| QU-02 | **Simple.** Each screen has one clear main action and shows nothing twice. |
| QU-03 | **Language.** English and Nepali. Parents start in Nepali, others in English. |
| QU-04 | **Dates.** Nepali (BS) dates are supported, written in the chosen language. |
| QU-05 | **Access.** The server checks every request for role, school and ownership. Hiding a button is not enough. |
| QU-06 | **Passwords.** Passwords are never stored in readable form. |
| QU-07 | **Children's privacy.** Marks, phone numbers and addresses are never shown on a student's open profile. One exception: an approved organisation can ask to see the parent's number of a student without a school, but only after that student has chosen who sees the profile. |
| QU-08 | **Correct records.** A change to one part must not change old results, certificates or history. |
| QU-09 | **Tested.** Each change passes the automatic tests before release. Tests never use real school data. |
| QU-10 | **Printing.** Report cards and certificates print cleanly in their fixed format. |
| QU-11 | **Speed.** Pages open very fast. Target: the website starts to answer within 1 second, and the main part of a page shows within 2.5 seconds on an ordinary phone with a 4G connection. |
| QU-12 | **Always available.** Praavyo is open day and night, every day. Target: 99.9% of each month, which allows about 43 minutes of stops in total. Updates do not close the website. |

QU-11 and QU-12 are targets, not promises to a school or partner:

- **Speed today:** on 2 January 2027, seven public pages were opened three times each from one computer. All were fully received within 0.7 seconds. Pages after sign-in, and the time on a phone, have not been measured.
- **Availability today:** nothing measures it yet. A service that checks the website every few minutes and warns the Praavyo team is still needed.
- **Number of users at one time:** not decided yet.

## 7. Limits

**Not part of Praavyo today:** online payment, video classes, bus, hostel and store management.

**Praavyo does not:**

- replace the government's IEMIS system or send data to it
- let strangers write freely to children
- pretend that a post by Praavyo was written by a student

## 8. When a requirement is complete

A requirement is complete when:

1. The right user can do it from start to finish on a phone.
2. A user without permission is refused.
3. Old records and published results are unchanged.
4. The automatic tests pass, and the change is live and checked.

## 9. Keeping this document correct

When a feature is added or changed, update its row and status here. Change a rule in section 4 only with the owner's decision.

More detail for developers: [system architecture](../architecture/system-architecture.md), [feature map](../project-tracking/feature-map.md), [data and access](../project-tracking/data-and-access.md) and [Connections plan](connections-plan.md).
