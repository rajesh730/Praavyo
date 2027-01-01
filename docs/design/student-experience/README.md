# The student side of Praavyo: design

Open **DEMO.html** with a double click for a short walk in laptop or phone size. **DEMO-KHOJ-RESEARCH.html** shows research inside Khoj. **DEMO-MY-SCHOOL.html** shows My School, the absence note and the organisation's view. **DEMO-LIKE-COMMENT-SHARE.html** shows likes, comments and sharing. **START-HERE.html** has everything. It shows all 102 screens with short notes. Click a picture to open the screen; its buttons work, so you can walk through it like the app.

This is a design for review (1 January 2027). Nothing here is built or connected to real data. Sita and everyone else are invented.

| Folder | What is inside |
| --- | --- |
| `pictures/phone`, `pictures/computer` | Every screen as a picture |
| `pages` | The same screens, clickable |
| `source` | What makes them. `node docs/design/student-experience/source/build.mjs pictures` makes everything again |

## The idea

- **My Profile is the student's career page**, for life. **My School** is the school's management side.
- It opens with where the student is going (I want to become, I am looking for), then best work, roles, education, certificates, projects, skills with proof, recommendations and writing. Khoj is not on it.
- From LinkedIn it takes the strong first look, best work, roles, skills, recommendations, a CV and the three-part laptop screen. It leaves out messages from strangers, followers and like numbers that everyone compares, because these are children. LinkedIn itself starts at 16.
- A certificate is saved once and appears in My School, My Profile and, if public, the visitor's page.
- On a laptop, students get a navy bar on top instead of the side menu. Other roles keep the side menu.

## Earlier owner decisions that the design keeps

One choice for the whole profile (now three answers: Everyone on Praavyo, The whole internet, Only me); the picture opens at 100 points; the Wall is the first screen; Khoj is in the phone bar; no "fail"; no marks in public; Khoj asks only for the word and its meaning.

## What differs from the app today

1. Certificates of a school's own event do not reach the public page by themselves today. Only Praavyo's events do; others must be added to the portfolio by hand.
2. My Profile is under More on a phone today, and is a set of boxes that each open a page.
3. There is no My School screen, no preview as a visitor and no Report a mistake.
4. A student who has left school cannot correct their own name today.
5. If one part of My Profile fails to load today, all boxes are missing.
6. The public page calls itself "Verified Student Portfolio", although some things on it are not verified.

## New things that would have to be made

My direction, best work, recommendations by teachers and organisers, proof under each skill, next steps, events chosen for a direction, a cover picture, the number of visits, and the laptop top bar. The kinds "leadership", "volunteering", "internship" and "job" and a CV already exist.

## Like, comment, share and an open profile (asked by the owner, 1 January 2027)

- **Open by default, inside Praavyo.** The whole internet is a second step with a parent's yes: Nepal's Online Child Protection Procedure is reported to ask for a guardian's consent before a child's photos and details are published. Check the official text before building. Existing students are asked once, never switched silently.
- **Like:** signed-in people only; names for readers, the number only for the writer; no points.
- **Comment:** ready sentences for all at once; own words from Grade 6, shown after the writer's yes; report hides at once. Students and teachers only.
- **Share:** on the Wall, by link or by WhatsApp and Viber; school writing opens only after signing in.

## My School tabs, absence note, organisations (asked by the owner, 1 January 2027)

- **Tabs:** Today, Notices, Results, Attendance, Events. Homework, timetable and fees get a place only when they are built.
- **Absence note:** the student sends it, the parent says yes, the class teacher accepts; the day then shows Leave, not Absent. A parent can send it alone. Without a parent account it goes to the class teacher, who calls home.
- **Needs first:** daily attendance (started, not live) knows only Present and Absent, so Leave is new.
- **Organisations:** approved ones are part of "Everyone on Praavyo". They read a profile and invite through the school; no like, comment or message.
- **Clash to settle:** Talent Discovery promises today that no name is shown before the student says yes. With an open profile the name is visible; the promise would hold only for "Only me". Existing students must be asked first.

## Research inside Khoj (asked by the owner, 1 January 2027)

- **Topics** come from the school (chosen grades, optional last day), Praavyo, an organisation (after Praavyo's check) or a student. Every card shows the giver: logo, name and one plain word.
- **In depth:** the situation, the causes, ideas for what to find out, and links or files to read.
- **Contribution:** "Add my research" opens the normal Writing screen with the topic on top. All pieces stand under the topic; each keeps its writer's name, and nobody changes another person's part.
- **A student's own research** becomes a topic others can add to, if it is public.
- **Private or public** is the student's choice. Public: the school reads it first, as with all writing today; a student without a school shares it at once.
- **New rule to settle:** public research by a school student is read by students of other schools too. Today school writing stays in the school.
- One cover picture: taken, chosen, or one from the topic.
- My Writing has three groups: others can read, my school is reading, only I can read.
- Khoj itself stays off the profile; a public piece shows there as the student's work.
- Facts: World Bank page of 17 June 2025 (read). The full report was not read.

Photos (Wikimedia Commons): air, Krishna k. sahh, CC0, made brighter; water, MiraclePotato, CC BY-SA 4.0; sparrows, Dasrath Shrestha Beejukchhen, CC BY-SA 4.0; Bagmati, Sundar1, CC BY-SA 3.0. For the design only; the real app needs its own photos or a visible credit.

## Decided (the owner asked Claude to decide, 1 January 2027)

1. Phone bar: Wall, Khoj, My School, My Profile. Writing starts from the Wall; Notices are in My School and the bell.
2. Khoj stays in the menu but leaves the profile (the owner's wish).
3. Magazine is inside More, not beside the Wall (the owner's wish).
4. Every valid school certificate shows on a public profile by itself.

Waiting: the owner looks at the demo. Nothing is built before that.
