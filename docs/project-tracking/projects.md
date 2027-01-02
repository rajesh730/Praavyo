# All projects on one page

Last updated: 2027-01-02. Read this page first. It says what each project is, where it is kept, where it stands and what comes next. It is updated at the end of every task; details of each change are in the [audit log](audit-log.md).

**Status words:** *Live* = on www.praavyo.com. *Being made* = work is going on now. *Waiting* = needs an answer or a step from the owner. *Later* = agreed, not started.

## Working on now

| Project | Where it stands | Next step |
| --- | --- | --- |
| **3D lesson 1: A journey through your heart** | In Praavyo since 2026-12-27, with a new Nepali voice that Praavyo may use. Posted 2026-12-27: it is in Learn | A new topic from the owner |

## The projects

| # | Project | Folder | Status | Next step | Pushed to GitHub? |
| --- | --- | --- | --- | --- | --- |
| 1 | **Praavyo**, the website and app | `apps/pravyo`, `packages` | Live | See "Parts of Praavyo" below | Yes, after every finished update |
| 2 | **Praavyo Desk**, the daily posts, motivation and lessons | Words in `docs/praavyo-desk`; screens in `apps/pravyo` | Live. Three posts a day (7, 13 and 18), 24 hours in three cards on the Wall, then in Learn. Each rings students and schools | All 45 posts, 33 motivation and 4 lessons are in Learn since 2026-12-27; the Wall has posts in line until 2027-01-22. New things are made from 2026-12-28 on | Yes |
| 3 | **Desk Studio**, flat films and moving posters made by code | `desk-studio` | Working. 1 film, 3 lessons, 8 moving posters | The 24 older posters could move too, if the owner wants it | Yes |
| 4 | **3D lessons**, science in Nepali, drawn live by code | `lesson-3d` | Working. 1 lesson | The owner names the next topic | Yes, without drafts and recordings of VoiceStudio |
| 5 | **Learn like reels**: videos, motivation and posts mixed in one feed, swipe up, only a Share button, no tabs | `apps/pravyo` (`components/desk/DeskReels.js`) | Live | The owner tries it on a phone | Yes |
| 6 | **Video tools**, the owner's Blender studio | `video tools` | Looked at only | Use it when a lesson needs it | **Never** |
| 7 | **VoiceStudio**, the owner's voice program | Outside this folder, on the Desktop | Made the draft voice of the first 3D lesson | Only use it, never change it | **Never** |
| 8 | **Student side**: My Profile as a career page for life, My School, Khoj research, one-page public profile | `docs/product/student-side-plan.md` | All 8 phases are built: attendance, school review, Khoj research, career page, My School, who can see a profile, absence notes, likes and comments, events by who runs them, Report a mistake | The owner tries it; later, recommendations from organisers | Phase 5 |

## Rules for each project, so that nothing gets mixed up

- **3D lessons:** no video file is stored; the phone draws the film. Questions come only at the end. VoiceStudio's own voice is for drafts, because its licence is non-commercial; students hear Google's free Nepali voice, credited in `voice-credit.txt`, or later the owner's own recording.
- **Reels screen:** no likes, comments or reposts. Every lesson asks its questions only at the end. A shared link opens `/learn/<lesson>` without signing in.
- **Praavyo Desk:** always posts under its own name, motivates, and never pretends to be a student. Only what the owner marks as good is shown.
- **Desk Studio and 3D lessons** stay apart from the app: neither imports the other.
- **Emails, live data and hosting settings** are changed only after the owner says yes.

## Parts of Praavyo

| Part | Status | What is left |
| --- | --- | --- |
| Results: CAS (Grades 1 to 5) and Internal Exam | Live; phases 1 and 2 built | The owner adds the Grade 5 outcomes. Local subject waits for a yes |
| Student area: Wall first, Khoj, Writing; Learn like reels is under More; each screen has its own colour and one line (T-060) | Live | - |
| Attendance: teachers save it, parents are alerted, the school sees every class and a month report | Live from 2027-01-02 | Each school needs a class teacher for every grade; holidays other than Saturday are not known yet |
| School, teacher and parent areas | Live | Remaining steps of the [experience plan](../product/experience-plan.md) |
| Students without a school | Live | - |
| Connections: open profiles and following, like LinkedIn | Steps 1 to 3 of 4 built on 2027-01-02 for students without a school: [plan](../product/connections-plan.md), [what is missing](../product/follow-and-profile-list.md) | Open the 23 older profiles without a school on Tuesday 2027-01-05; later step 4 (schools, teachers, organisations) |
| Organisations and their public pages | Live | Promote and contact buttons, if wanted |
| Free UI/UX training: pop-up, countdown, `/free-training` (dates in `lib/freeTraining/training.js`) | Live from 2026-12-28. Registration opens Friday 2027-01-01 at 10:00, class Monday 2027-01-04 | Class hour and link from the owner; "It's open" and "one hour before" notices, each after a yes; attendance is ready (mark it on each class day); certificates |
| Praavyo Khoj: students save old words of Nepal (`lib/khoj`), controlled in Praavyo Desk > Khoj camp | Live from 2026-12-28, open until Praavyo stops it | Watch the first words; later a second camp, "My village 40 years ago" |
| Student points: one total from five activities (`lib/points/points.js`); 1 for a piece of writing or an old word, each with a congratulation; 100 points open the profile picture | Live from 2026-12-28 | The owner may change the points of each activity |
| The app: a pop-up offers it once a day to whoever does not have it; Updates counts the devices that do (`components/pwa/InstallPopup.js`) | Live from 2026-12-28 | Look at the count after a week |
| Star Students | Part 1 live | Parts 2 and 3 |
| School order by points | Live | - |
| Google Search screen and page checks | Live | Look once a week |
| Forgot password: a new one by email | Live for students, teachers, schools and organisers | The owner tries it with one account |
| Welcome emails | Live for new accounts | One school needs a corrected email address |
| Alerts on devices | Live | Each person must turn alerts on once |
| Fault Report | Live | Look at it now and then; paste "Copy report" in the chat |

## Waiting for the owner

1. Have a teacher check the facts and the Nepali of the lessons and posts in Learn. They are live since 2026-12-27.
2. Turn on alerts on one student phone and one school device, and test a post.
3. Do the same for the Maths and Moon lessons.
4. Get the correct email address of the school whose saved one does not work.
5. Send the contest message to the schools, after adding the last date.
6. Decide whether the public test training should be deleted.

## Later

| Idea | Note |
| --- | --- |
| 20-second 3D advert for Praavyo | Stopped by the owner on 2026-12-27; make it only when asked |
| Weekly writing challenge with certificates | Suggested, not answered |
| Teachers reply to parents; students must change the starting password | Liked by the owner, not planned yet |
| Smart attendance | Wanted, after everything else is fixed |
| Play Store app, paid sponsors, Share button on posters | Ideas only |

## How this page is kept

At the end of each task: change the status and next step here, move finished work out of "Working on now", change the date at the top, and add a record to the [audit log](audit-log.md). A new project gets its own row before its first file is made. No passwords, phone numbers or email addresses belong here, because this repository is public.

- T-024 independent bachelor signup: local implementation; browser and preview checks pending.

- T-025 Khoj compact list: implemented locally; visual and preview checks pending.
